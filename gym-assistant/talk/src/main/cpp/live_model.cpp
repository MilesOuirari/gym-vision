#include "live_model.h"

#include <algorithm>
#include <cmath>

#include "llama.h"
#include "mtmd-helper.h"
#include "mtmd.h"

namespace {
constexpr int CONTEXT = 6144;
constexpr int BATCH = 512;
/** The conversation, and beside it whatever is done on the side. */
constexpr llama_seq_id TALK = 0;
constexpr llama_seq_id ASIDE = 1;

using Batch = std::unique_ptr<llama_batch_ext, decltype(&llama_batch_ext_free)>;

/** Text that comes from outside must not be able to end a turn or open one. */
std::string plain(std::string s) {
    for (size_t i; (i = s.find("<|")) != std::string::npos;) s.erase(i, 2);
    return s;
}
}

struct LiveModel::Parts {
    llama_model* model = nullptr;
    llama_context* context = nullptr;
    const llama_vocab* vocab = nullptr;
    mtmd::context_ptr senses;
    mtmd_helper::gen_audio voice;
    mtmd::audio_stream_ptr hearing;
    llama_pos past = 0;
    bool turn_open = false;
    std::string before_turn;

    ~Parts() {
        hearing.reset();
        voice.ctx.reset();
        senses.reset();
        if (context) llama_free(context);
        if (model) llama_model_free(model);
    }

    std::vector<llama_token> tokens(const std::string& text) const {
        std::vector<llama_token> out(text.size() + 8);
        const int n = llama_tokenize(vocab, text.data(), (int32_t) text.size(), out.data(), (int32_t) out.size(), false, true);
        out.resize(std::max(0, n));
        return out;
    }

    std::string piece(llama_token t) const {
        if (llama_vocab_is_control(vocab, t)) return "";
        char buffer[128];
        const int n = llama_token_to_piece(vocab, t, buffer, sizeof(buffer), 0, false);
        return n > 0 ? std::string(buffer, n) : "";
    }

    /** Takes in written tokens or rows of heard sound, whichever is given. */
    bool take(llama_seq_id seq, llama_pos& at, const llama_token* written, const float* heard, int count) {
        const size_t width = llama_model_n_embd_inp(model);
        if (at + count >= CONTEXT) return false;
        Batch batch(llama_batch_ext_init(context), llama_batch_ext_free);
        for (int from = 0; from < count; from += BATCH) {
            const int n = std::min(BATCH, count - from);
            llama_batch_ext_clear(batch.get());
            for (int i = 0; i < n; i++) {
                const int32_t k = heard
                    ? llama_batch_ext_add_embd(batch.get(), seq, {heard + (from + i) * width, 1, width})
                    : llama_batch_ext_add_token(batch.get(), seq, written[from + i]);
                const llama_pos pos = at + i;
                if (k < 0 || !llama_batch_ext_set_pos(batch.get(), k, &pos)) return false;
            }
            if (llama_process(context, LLAMA_PROCESS_TYPE_DECODE, batch.get()) != 0) return false;
            at += n;
        }
        return true;
    }

    bool write(llama_seq_id seq, llama_pos& at, const std::string& text) {
        const auto t = tokens(text);
        return t.empty() || take(seq, at, t.data(), nullptr, (int) t.size());
    }

    /** Takes in what the ears have ready. */
    bool rows(mtmd_audio_stream* stream, llama_seq_id seq, llama_pos& at) {
        for (;;) {
            const int n = mtmd_audio_stream_step(stream, LLAMA_TOKEN_NULL);
            if (n == -2) return false;
            if (n <= 0) return true;
            if (!take(seq, at, nullptr, mtmd_audio_stream_get_output_embd(stream), n)) return false;
        }
    }

    llama_token likeliest(const std::vector<llama_logit_bias>& bias) const {
        const int size = llama_vocab_n_tokens(vocab);
        float* logits = llama_get_logits_ith(context, -1);
        for (const auto& b : bias) logits[b.token] += b.bias;
        return (llama_token) (std::max_element(logits, logits + size) - logits);
    }

    /** One answer, or one text read aloud: text and frames of sound until the model ends it. */
    bool run(llama_seq_id seq, llama_pos past_, const std::string& prompt, mtmd_helper_gen_audio_out_mode mode,
             const Listener& to, int most_steps, const std::atomic<bool>& stopped) {
        mtmd_helper::gen_audio::inp in;
        in.set_prompt(prompt);
        in.data.seq_id = seq;
        in.data.n_past = past_;
        in.data.stream = true;
        in.data.out_mode = mode;
        in.data.out_type = MTMD_HELPER_GEN_AUDIO_OUTTYPE_PCM;
        if (voice.set_input(in.get()) != 0) return false;
        const auto bias = voice.logit_bias();
        int left;
        while ((left = voice.step_prompt(BATCH)) > 0) {}
        if (left < 0) return false;

        const int width = llama_model_n_embd(model);
        const float* h = llama_get_embeddings_ith(context, -1);
        if (!h) return false;
        std::vector<float> state(h, h + width);
        const auto sound = [&] {
            int32_t rate = 0;
            const char* data = nullptr;
            size_t bytes = 0;
            if (voice.get_output(&rate, &data, &bytes) == 0 && bytes > 0 && to.sound) to.sound((const float*) data, bytes / sizeof(float));
        };
        for (int step = 0; step < most_steps && !stopped; step++) {
            if (llama_memory_seq_pos_max(llama_get_memory(context), seq) + 2 >= CONTEXT) break;
            const llama_token next = voice.next_is_text() ? likeliest(bias) : LLAMA_TOKEN_NULL;
            const float* after = nullptr;
            bool end = false;
            if (voice.step_gen(next, state.data(), &after, &end) != 0) return false;
            if (end) break;
            if (next != LLAMA_TOKEN_NULL && to.text) {
                const std::string s = piece(next);
                if (!s.empty()) to.text(s);
            }
            if (after) state.assign(after, after + width);
            sound();
        }
        if (!stopped) { voice.flush(); sound(); }
        return true;
    }
};

LiveModel::LiveModel(std::unique_ptr<Parts> parts) : p(std::move(parts)) {}
LiveModel::~LiveModel() = default;

std::unique_ptr<LiveModel> LiveModel::open(const std::string& model, const std::string& ears, int threads, std::string& why) {
    const auto log = [](ggml_log_level level, const char* text, void*) { if (level == GGML_LOG_LEVEL_ERROR) fputs(text, stderr); };
    llama_log_set(log, nullptr);
    mtmd_helper_log_set(log, nullptr);
    llama_backend_init();
    auto parts = std::make_unique<Parts>();

    llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = 0;
    parts->model = llama_model_load_from_file(model.c_str(), mp);
    if (!parts->model) { why = "model"; return nullptr; }
    parts->vocab = llama_model_get_vocab(parts->model);

    llama_context_params cp = llama_context_default_params();
    cp.n_ctx = CONTEXT;
    cp.n_batch = BATCH;
    cp.n_ubatch = BATCH;
    cp.n_seq_max = 2;
    cp.kv_unified = true;
    cp.n_threads = threads;
    cp.n_threads_batch = threads;
    cp.embeddings = true;
    cp.pooling_type = LLAMA_POOLING_TYPE_NONE;
    parts->context = llama_init_from_model(parts->model, cp);
    if (!parts->context) { why = "memory"; return nullptr; }

    mtmd_context_params ep = mtmd_context_params_default();
    ep.use_gpu = false;
    ep.n_threads = threads;
    ep.print_timings = false;
    ep.warmup = false;
    parts->senses.reset(mtmd_init_from_file(ears.c_str(), parts->model, ep));
    if (!parts->senses) { why = "ears"; return nullptr; }
    const auto info = mtmd_gen_audio_get_info(parts->senses.get());
    if (info.type != MTMD_GEN_AUDIO_TYPE_LFM3A || info.sample_rate != OUT_RATE
        || mtmd_get_audio_sample_rate(parts->senses.get()) != IN_RATE || !mtmd_support_audio_stream(parts->senses.get())) {
        why = "kind";
        return nullptr;
    }
    parts->voice.init(parts->context, parts->senses.get());
    if (!parts->voice.valid()) { why = "voice"; return nullptr; }
    return std::unique_ptr<LiveModel>(new LiveModel(std::move(parts)));
}

bool LiveModel::begin(const std::string& instructions) {
    p->hearing.reset();
    llama_memory_clear(llama_get_memory(p->context), true);
    p->past = 0;
    p->turn_open = false;
    p->before_turn = "";
    return p->write(TALK, p->past, "<|startoftext|><|im_start|>system\n" + plain(instructions) + "<|im_end|>\n");
}

namespace {
bool open_turn(bool& is_open, std::string& before, const std::function<bool(const std::string&)>& write) {
    if (is_open) return true;
    if (!write(before + "<|im_start|>user\n")) return false;
    before.clear();
    is_open = true;
    return true;
}
}

bool LiveModel::hear(const float* samples, size_t count) {
    const auto write = [&](const std::string& s) { return p->write(TALK, p->past, s); };
    if (!open_turn(p->turn_open, p->before_turn, write)) return false;
    if (!p->hearing) {
        p->hearing.reset(mtmd_audio_stream_init(p->senses.get(), mtmd_audio_stream_params_default()));
        if (!p->hearing) return false;
    }
    return mtmd_audio_stream_push(p->hearing.get(), samples, count) == 0 && p->rows(p->hearing.get(), TALK, p->past);
}

bool LiveModel::close_ears() {
    if (!p->hearing) return p->turn_open;
    mtmd_audio_stream_flush(p->hearing.get(), true);
    const bool heard = p->rows(p->hearing.get(), TALK, p->past);
    p->hearing.reset();
    return heard;
}

bool LiveModel::read(const std::string& text) {
    if (p->hearing && !close_ears()) return false;
    const auto write = [&](const std::string& s) { return p->write(TALK, p->past, s); };
    return open_turn(p->turn_open, p->before_turn, write) && write(plain(text));
}

bool LiveModel::answer(const Listener& to, int most_steps) {
    if (!close_ears()) return false;
    const bool done = p->run(TALK, p->past, "<|im_end|>\n<|im_start|>assistant\n", MTMD_HELPER_GEN_AUDIO_OUT_MIXED, to, most_steps, stopped);
    p->past = llama_memory_seq_pos_max(llama_get_memory(p->context), TALK) + 1;
    p->turn_open = false;
    p->before_turn = "<|im_end|>\n";
    return done;
}

std::string LiveModel::write_down(const std::vector<float>& samples, const std::string& language) {
    auto* memory = llama_get_memory(p->context);
    llama_memory_seq_rm(memory, ASIDE, -1, -1);
    llama_pos at = 0;
    std::string out;
    mtmd::audio_stream_ptr stream(mtmd_audio_stream_init(p->senses.get(), mtmd_audio_stream_params_default()));
    if (stream && p->write(ASIDE, at, "<|startoftext|><|im_start|>system\nPerform ASR in " + plain(language) + ".<|im_end|>\n<|im_start|>user\n")
        && mtmd_audio_stream_push(stream.get(), samples.data(), samples.size()) == 0 && !stopped) {
        mtmd_audio_stream_flush(stream.get(), true);
        // Longer than anybody speaks: about ten tokens for each second heard.
        const int most = 32 + (int) (samples.size() / (IN_RATE / 10));
        if (p->rows(stream.get(), ASIDE, at))
            p->run(ASIDE, at, "<|im_end|>\n<|im_start|>assistant\n", MTMD_HELPER_GEN_AUDIO_OUT_TEXT, {[&](const std::string& s) { out += s; }, nullptr}, most, stopped);
    }
    llama_memory_seq_rm(memory, ASIDE, -1, -1);
    return stopped ? "" : out;
}

bool LiveModel::speak(const std::string& text, const std::string& how, const Listener& to) {
    auto* memory = llama_get_memory(p->context);
    llama_memory_seq_rm(memory, ASIDE, -1, -1);
    const bool done = p->run(ASIDE, 0, "<|startoftext|><|im_start|>system\nPerform TTS in " + plain(how) + " voice.<|im_end|>\n<|im_start|>user\n" + plain(text)
        + "<|im_end|>\n<|im_start|>assistant\n<|audio_start|>", MTMD_HELPER_GEN_AUDIO_OUT_AUTO, to, 1500, stopped);
    llama_memory_seq_rm(memory, ASIDE, -1, -1);
    return done;
}

float LiveModel::fullness() const { return (float) p->past / CONTEXT; }
