// The bigger language model (Gemma 4 E2B through llama.cpp): it reads a question against fixed
// instructions it has learnt once, held to a grammar, or puts given facts into words.
// Not thread-safe, except `stop`.
#pragma once

#include <atomic>
#include <functional>
#include <memory>
#include <string>
#include <vector>

class ThinkerModel {
public:
    /** How many sets of instructions can be known at the same time. */
    static constexpr int SLOTS = 2;

    /** Null if the file is not what is expected; `why` says what went wrong. */
    static std::unique_ptr<ThinkerModel> open(const std::string& model, int threads, int reading_threads, std::string& why);
    ~ThinkerModel();

    /**
     * Reads instructions and examples: what the system says, then by turns the person and the model.
     * With `keep`, the result is kept in that file and read from there the next time, which is much
     * faster; a file that belongs to other instructions is ignored and written anew.
     */
    bool learn(int slot, const std::vector<std::string>& turns, const std::string& keep, const std::function<void(float)>& progress);

    /** Answers one text after the instructions of `slot`, which stay as they are. "" when stopped or on an error. */
    std::string answer(int slot, const std::string& text, const std::string& grammar, int most, const std::function<void(const std::string&)>& on_text);

    /** Ends `learn` and `answer` as soon as possible. From any thread. */
    void stop() { stopped = true; }
    void go_on() { stopped = false; }

private:
    struct Parts;
    explicit ThinkerModel(std::unique_ptr<Parts> parts);
    std::unique_ptr<Parts> p;
    std::atomic<bool> stopped{false};
};
