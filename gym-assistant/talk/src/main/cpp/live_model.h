// A spoken conversation with one model that hears and speaks itself (LFM3-Audio through llama.cpp).
// Not thread-safe, except `stop`.
#pragma once

#include <atomic>
#include <functional>
#include <memory>
#include <string>
#include <vector>

class LiveModel {
public:
    /** Samples in: mono, 16 kHz. Samples out: mono, 24 kHz. */
    static constexpr int IN_RATE = 16000;
    static constexpr int OUT_RATE = 24000;

    struct Listener {
        std::function<void(const std::string&)> text;
        std::function<void(const float*, size_t)> sound;
    };

    /** Null if a file is not what is expected; `why` says what went wrong. */
    static std::unique_ptr<LiveModel> open(const std::string& model, const std::string& ears, int threads, std::string& why);
    ~LiveModel();

    /** Forgets everything and starts with these instructions. */
    bool begin(const std::string& instructions);
    /** Takes in what the person is saying while they say it. */
    bool hear(const float* samples, size_t count);
    /** Says something for the person in writing, as part of their turn. */
    bool read(const std::string& text);
    /** Ends the person's turn and answers it. False on an error, true also when stopped. */
    bool answer(const Listener& to, int most_steps);
    /** What was said in these samples, in writing. The conversation is not touched. */
    std::string write_down(const std::vector<float>& samples, const std::string& language);
    /** Reads a text aloud in a conversation of its own. */
    bool speak(const std::string& text, const std::string& how, const Listener& to);

    /** Ends `answer`, `write_down` and `speak` at their next step. From any thread. */
    void stop() { stopped = true; }
    void go_on() { stopped = false; }
    /** How full the memory of the conversation is, 0 to 1. */
    float fullness() const;

private:
    struct Parts;
    bool close_ears();
    explicit LiveModel(std::unique_ptr<Parts> parts);
    std::unique_ptr<Parts> p;
    std::atomic<bool> stopped{false};
};
