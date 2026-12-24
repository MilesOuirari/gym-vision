#include "thinker_model.h"

#include <algorithm>
#include <cmath>
#include <cinttypes>
#include <cstdio>
#include <sys/mman.h>

#include "llama.h"

namespace {
/** Both sets of instructions, and room for a question with its facts and the answer. */
constexpr int CONTEXT = 6144;
constexpr int BATCH = 256;
/** The longest a question with its facts may be. */
constexpr int MOST_INPUT = 1800;

/** How many bytes at the end belong to a letter that is not complete yet. */
size_t unfinished(const std::string& s) {
    for (size_t back = 1; back <= 3 && back <= s.size(); back++) {
        const auto c = (unsigned char) s[s.size() - back];
        if ((c & 0xC0) == 0x80) continue;
        const size_t whole = c >= 0xF0 ? 4 : c >= 0xE0 ? 3 : c >= 0xC0 ? 2 : 1;
        return whole > back ? back : 0;
    }
    return 0;
}

/**
 * Lets go of the pages of the file that opening has read in. Most weights have been copied into a
 * faster order by then; what is still used from the file comes back by itself, page by page.
 */
void let_go_of(const std::string& path) {
    FILE* maps = fopen("/proc/self/maps", "r");
    if (!maps) return;
    // Android lists the folder of an app under another name than the app knows it by.
    const std::string file = "/" + path.substr(path.find_last_of('/') + 1);
    char line[4608];
    while (fgets(line, sizeof line, maps)) {
        uintptr_t from = 0, to = 0;
        char rights[5] = "";
        // Read-only and from this file: nothing can be lost.
        if (sscanf(line, "%" SCNxPTR "-%" SCNxPTR " %4s", &from, &to, rights) != 3 || rights[1] == 'w') continue;
        std::string name(line);
        while (!name.empty() && name.back() == '\n') name.pop_back();
        if (name.size() > file.size() && name.compare(name.size() - file.size(), file.size(), file) == 0) madvise(reinterpret_cast<void*>(from), to - from, MADV_DONTNEED);
    }
    fclose(maps);
}
}

struct ThinkerModel::Parts {
    llama_model* model = nullptr;
    llama_context* context = nullptr;
    const llama_vocab* vocab = nullptr;
    llama_token turn = -1, end = -1;
    /** What each slot has learnt. */
    std::vector<llama_token> known[SLOTS];

    ~Parts() {
        if (context) llama_free(context);
        if (model) llama_model_free(model);
    }

    // Words from outside are never read as control tokens.
    void add(std::vector<llama_token>& to, const std::string& text) const {
        std::vector<llama_token> out(text.size() + 8);
        const int n = llama_tokenize(vocab, text.data(), (int32_t) text.size(), out.data(), (int32_t) out.size(), false, false);
        if (n > 0) to.insert(to.end(), out.begin(), out.begin() + n);
    }
    void add_turn(std::vector<llama_token>& to, const char* who, const std::string& text) const {
        to.push_back(turn);
        add(to, std::string(who) + "\n" + text);
        to.push_back(end);
        add(to, "\n");
    }
    llama_token special(const char* text) const {
        llama_token out[4];
        return llama_tokenize(vocab, text, (int32_t) std::char_traits<char>::length(text), out, 4, false, true) == 1 ? out[0] : -1;
    }

    /** Reads tokens into a slot; only the last one gets an opinion on what comes next. */
    bool read(int slot, const llama_token* tokens, int count, int at, const std::atomic<bool>& stopped, const std::function<void(float)>& progress) {
        llama_batch batch = llama_batch_init(BATCH, 0, 1);
        bool ok = true;
        for (int i = 0; ok && i < count;) {
            const int n = std::min(BATCH, count - i);
            batch.n_tokens = n;
            for (int k = 0; k < n; k++) {
                batch.token[k] = tokens[i + k];
                batch.pos[k] = at + i + k;
                batch.n_seq_id[k] = 1;
                batch.seq_id[k][0] = slot;
                batch.logits[k] = i + k == count - 1;
            }
            ok = !stopped && llama_decode(context, batch) == 0;
            i += n;
            if (ok && progress) progress((float) i / (float) count);
        }
        llama_batch_free(batch);
        return ok;
    }
};

ThinkerModel::ThinkerModel(std::unique_ptr<Parts> parts) : p(std::move(parts)) {
    llama_set_abort_callback(p->context, [](void* flag) { return static_cast<std::atomic<bool>*>(flag)->load(); }, &stopped);
}
ThinkerModel::~ThinkerModel() = default;

std::unique_ptr<ThinkerModel> ThinkerModel::open(const std::string& path, int threads, int reading_threads, std::string& why) {
    llama_log_set([](ggml_log_level level, const char* text, void*) { if (level == GGML_LOG_LEVEL_ERROR) fputs(text, stderr); }, nullptr);
    llama_backend_init();
    auto parts = std::make_unique<Parts>();

    llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = 0;
    parts->model = llama_model_load_from_file(path.c_str(), mp);
    if (!parts->model) { why = "model"; return nullptr; }
    parts->vocab = llama_model_get_vocab(parts->model);
    parts->turn = parts->special("<|turn>");
    parts->end = parts->special("<turn|>");
    if (parts->turn < 0 || parts->end < 0) { why = "another model"; return nullptr; }

    llama_context_params cp = llama_context_default_params();
    cp.n_ctx = CONTEXT;
    cp.n_batch = BATCH;
    cp.n_ubatch = BATCH;
    cp.n_seq_max = SLOTS;
    cp.kv_unified = true;
    // A question is taken out again after it is answered; with the short window that is not possible.
    cp.swa_full = true;
    cp.n_threads = threads;
    cp.n_threads_batch = reading_threads;
    parts->context = llama_init_from_model(parts->model, cp);
    if (!parts->context) { why = "memory"; return nullptr; }
    let_go_of(path);
    return std::unique_ptr<ThinkerModel>(new ThinkerModel(std::move(parts)));
}

bool ThinkerModel::learn(int slot, const std::vector<std::string>& turns, const std::string& keep, const std::function<void(float)>& progress) {
    if (slot < 0 || slot >= SLOTS || turns.empty()) return false;
    std::vector<llama_token> all;
    if (llama_vocab_get_add_bos(p->vocab)) all.push_back(llama_vocab_bos(p->vocab));
    p->add_turn(all, "system", turns[0]);
    for (size_t i = 1; i < turns.size(); i++) p->add_turn(all, i % 2 ? "user" : "model", turns[i]);
    if (all == p->known[slot]) { if (progress) progress(1); return true; }

    llama_memory_t memory = llama_get_memory(p->context);
    p->known[slot].clear();
    llama_memory_seq_rm(memory, slot, -1, -1);
    if ((int) all.size() > CONTEXT - MOST_INPUT) return false;

    if (!keep.empty()) {
        if (FILE* f = fopen(keep.c_str(), "rb")) {
            fclose(f);
            std::vector<llama_token> had(CONTEXT);
            size_t n = 0;
            if (llama_state_seq_load_file(p->context, keep.c_str(), slot, had.data(), had.size(), &n) > 0) {
                had.resize(n);
                if (had == all) { p->known[slot] = std::move(all); if (progress) progress(1); return true; }
            }
            llama_memory_seq_rm(memory, slot, -1, -1);
        }
    }
    if (!p->read(slot, all.data(), (int) all.size(), 0, stopped, progress)) { llama_memory_seq_rm(memory, slot, -1, -1); return false; }
    if (!keep.empty()) {
        // Under another name first, so that an app that is ended meanwhile leaves no half file.
        const std::string half = keep + ".part";
        if (llama_state_seq_save_file(p->context, half.c_str(), slot, all.data(), all.size()) == 0 || rename(half.c_str(), keep.c_str()) != 0) remove(half.c_str());
    }
    p->known[slot] = std::move(all);
    return true;
}

std::string ThinkerModel::answer(int slot, const std::string& text, const std::string& grammar, int most, const std::function<void(const std::string&)>& on_text) {
    if (slot < 0 || slot >= SLOTS || p->known[slot].empty()) return "";
    llama_memory_t memory = llama_get_memory(p->context);
    const int start = (int) p->known[slot].size();
    std::vector<llama_token> tokens;
    p->add_turn(tokens, "user", text);
    tokens.push_back(p->turn);
    p->add(tokens, "model\n");
    if ((int) tokens.size() > MOST_INPUT) return "";

    std::unique_ptr<llama_sampler, decltype(&llama_sampler_free)> rules(nullptr, llama_sampler_free);
    if (!grammar.empty()) {
        rules.reset(llama_sampler_init_grammar(p->vocab, grammar.c_str(), "root"));
        if (!rules) return "";
    }

    std::string said;
    size_t shown = 0;
    bool finished = false;
    if (p->read(slot, tokens.data(), (int) tokens.size(), start, stopped, nullptr)) {
        int at = start + (int) tokens.size();
        const int size = llama_vocab_n_tokens(p->vocab);
        std::vector<llama_token_data> candidates(rules ? size : 0);
        for (int i = 0; i < most && !stopped; i++) {
            const float* logits = llama_get_logits_ith(p->context, -1);
            llama_token best = -1;
            if (!rules) {
                best = (llama_token) (std::max_element(logits, logits + size) - logits);
            } else {
                // The grammar is slow over the whole vocabulary, so the likeliest words are tried first.
                for (int t = 0; t < size; t++) candidates[t] = {t, logits[t], 0.0f};
                const auto likelier = [](const llama_token_data& a, const llama_token_data& b) { return a.logit > b.logit; };
                size_t from = 0;
                for (size_t few : {(size_t) 1, (size_t) 63, candidates.size() - 64}) {
                    const auto begin = candidates.begin() + from;
                    std::partial_sort(begin, begin + std::min<size_t>(few, 64), candidates.end(), likelier);
                    llama_token_data_array some = {&*begin, few, -1, false};
                    llama_sampler_apply(rules.get(), &some);
                    const auto likeliest = std::min_element(some.data, some.data + some.size, likelier);
                    if (!std::isinf(likeliest->logit)) { best = likeliest->id; break; }
                    from += few;
                }
                if (best < 0) break;
            }
            if (llama_vocab_is_eog(p->vocab, best) || best == p->end) { finished = true; break; }
            if (rules) llama_sampler_accept(rules.get(), best);
            char piece[128];
            const int length = llama_token_to_piece(p->vocab, best, piece, sizeof(piece), 0, false);
            if (length > 0) said.append(piece, length);
            const size_t whole = said.size() - unfinished(said);
            if (on_text && whole > shown) { on_text(said.substr(shown, whole - shown)); shown = whole; }
            if (!p->read(slot, &best, 1, at++, stopped, nullptr)) break;
        }
    }
    // Only the instructions stay.
    if (!llama_memory_seq_rm(memory, slot, start, -1)) { llama_memory_seq_rm(memory, slot, -1, -1); p->known[slot].clear(); }
    if (stopped || (!finished && rules)) return "";
    said.resize(said.size() - unfinished(said));
    return said;
}
