#include "coach_model.h"

#include <algorithm>
#include <cmath>
#include <vector>

#include "llama.h"

namespace {
constexpr int CONTEXT = 256;
constexpr int MOST_OUTPUT = 40;
}

struct CoachModel::Parts {
    llama_model* model = nullptr;
    llama_adapter_lora* adapter = nullptr;
    llama_context* context = nullptr;
    llama_sampler* grammar = nullptr;

    ~Parts() {
        if (grammar) llama_sampler_free(grammar);
        if (context) llama_free(context);
        if (model) llama_model_free(model);  // frees the adapter with it
    }
};

CoachModel::CoachModel(std::unique_ptr<Parts> parts) : p(std::move(parts)) {}
CoachModel::~CoachModel() = default;

std::unique_ptr<CoachModel> CoachModel::open(FILE* base, FILE* adapter, const std::string& grammar, int threads) {
    llama_log_set([](ggml_log_level level, const char* text, void*) { if (level == GGML_LOG_LEVEL_ERROR) fputs(text, stderr); }, nullptr);
    llama_backend_init();
    auto parts = std::make_unique<Parts>();

    llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = 0;
    // Inside an APK the weights rarely lie at an address the CPU can use in place.
    mp.load_mode = LLAMA_LOAD_MODE_NONE;
    parts->model = llama_model_load_from_file_ptr(base, mp);
    if (!parts->model) return nullptr;

    if (adapter) {
        parts->adapter = llama_adapter_lora_init_from_file_ptr(parts->model, adapter);
        if (!parts->adapter) return nullptr;
    }

    llama_context_params cp = llama_context_default_params();
    cp.n_ctx = CONTEXT;
    cp.n_batch = CONTEXT;
    cp.n_ubatch = CONTEXT;
    cp.n_threads = threads;
    cp.n_threads_batch = threads;
    parts->context = llama_init_from_model(parts->model, cp);
    if (!parts->context) return nullptr;

    if (parts->adapter) {
        float scale = 1.0f;
        if (llama_set_adapters_lora(parts->context, &parts->adapter, 1, &scale) != 0) return nullptr;
    }
    if (!grammar.empty()) {
        parts->grammar = llama_sampler_init_grammar(llama_model_get_vocab(parts->model), grammar.c_str(), "root");
        if (!parts->grammar) return nullptr;
    }
    return std::unique_ptr<CoachModel>(new CoachModel(std::move(parts)));
}

Answer CoachModel::ask(const std::string& prompt) {
    const llama_vocab* vocab = llama_model_get_vocab(p->model);
    const int size = llama_vocab_n_tokens(vocab);

    std::vector<llama_token> tokens(prompt.size() + 8);
    // Special tokens are not parsed: what a person says must never be read as a control token.
    const int n = llama_tokenize(vocab, prompt.data(), (int32_t) prompt.size(), tokens.data(), (int32_t) tokens.size(), false, false);
    if (n <= 0 || n > CONTEXT - MOST_OUTPUT) return {};
    tokens.resize(n);

    llama_memory_clear(llama_get_memory(p->context), true);
    if (p->grammar) llama_sampler_reset(p->grammar);

    Answer answer;
    double log_probability = 0;
    llama_batch batch = llama_batch_get_one(tokens.data(), n);
    std::vector<llama_token_data> candidates(size);
    for (int i = 0; i < MOST_OUTPUT; i++) {
        if (llama_decode(p->context, batch) != 0) return {};
        const float* logits = llama_get_logits_ith(p->context, -1);
        const float top = *std::max_element(logits, logits + size);
        double sum = 0;
        for (int t = 0; t < size; t++) {
            sum += std::exp((double) (logits[t] - top));
            candidates[t] = {t, logits[t], 0.0f};
        }

        // The grammar is slow over the whole vocabulary, so the likeliest words are tried first.
        llama_token best = -1;
        if (!p->grammar) {
            best = (llama_token) (std::max_element(logits, logits + size) - logits);
        } else {
            const auto likelier = [](const llama_token_data& a, const llama_token_data& b) { return a.logit > b.logit; };
            size_t from = 0;
            for (size_t few : {(size_t) 1, (size_t) 63, candidates.size() - 64}) {
                const auto begin = candidates.begin() + from;
                std::partial_sort(begin, begin + std::min<size_t>(few, 64), candidates.end(), likelier);
                llama_token_data_array some = {&*begin, few, -1, false};
                llama_sampler_apply(p->grammar, &some);
                const auto likeliest = std::min_element(some.data, some.data + some.size, likelier);
                if (!std::isinf(likeliest->logit)) { best = likeliest->id; break; }
                from += few;
            }
            if (best < 0) return {};
        }
        log_probability += (double) (logits[best] - top) - std::log(sum);
        if (llama_vocab_is_eog(vocab, best)) {
            answer.sureness = (float) std::exp(log_probability);
            return answer;
        }
        if (p->grammar) llama_sampler_accept(p->grammar, best);

        char piece[64];
        const int length = llama_token_to_piece(vocab, best, piece, sizeof(piece), 0, false);
        if (length < 0) return {};
        answer.actions.append(piece, length);
        tokens[0] = best;
        batch = llama_batch_get_one(tokens.data(), 1);
    }
    return {};  // never finished
}
