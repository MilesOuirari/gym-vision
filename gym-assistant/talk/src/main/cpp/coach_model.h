// Runs the coach's language model: a sentence goes in, a short list of actions comes out.
// The same code runs on the phone (coach_jni.cpp) and in the accuracy test (coach_eval.cpp).
#pragma once

#include <cstdio>
#include <memory>
#include <string>

struct Answer {
    std::string actions;      // for example "pain knee; swap other"; empty if the model failed
    float sureness = 0;       // probability the model gave this answer, 0..1
};

class CoachModel {
public:
    // The files are read from their current position, so they can lie inside an APK. Returns null on failure.
    static std::unique_ptr<CoachModel> open(FILE* base, FILE* adapter, const std::string& grammar, int threads);
    ~CoachModel();

    Answer ask(const std::string& prompt);

private:
    struct Parts;
    explicit CoachModel(std::unique_ptr<Parts> parts);
    std::unique_ptr<Parts> p;
};
