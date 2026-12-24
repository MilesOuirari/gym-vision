// The live voice on a computer, for tests: speaks each line of a file as a person would, lets the
// model hear it bit by bit, and keeps what it answers as text and as sound.
#include <chrono>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>

#include "live_model.h"
#include "mtmd-helper.h"

using Clock = std::chrono::steady_clock;
static double since(Clock::time_point t) { return std::chrono::duration<double>(Clock::now() - t).count(); }

static void wav(const std::string& path, const std::vector<float>& s, int rate) {
    std::ofstream f(path, std::ios::binary);
    const auto u32 = [&](uint32_t v) { f.write((const char*) &v, 4); };
    const auto u16 = [&](uint16_t v) { f.write((const char*) &v, 2); };
    f << "RIFF"; u32(36 + s.size() * 2); f << "WAVEfmt "; u32(16); u16(1); u16(1); u32(rate); u32(rate * 2); u16(2); u16(16); f << "data"; u32(s.size() * 2);
    for (float x : s) { const int16_t v = (int16_t) (std::max(-1.f, std::min(1.f, x)) * 32767); f.write((const char*) &v, 2); }
}

int main(int argc, char** argv) {
    if (argc < 8) { fprintf(stderr, "live_eval model ears threads instructions.txt lines.txt \"American English using a male\" out-folder [language]\n"); return 2; }
    const std::string out = argv[7], language = argc > 8 ? argv[8] : "English";
    std::string why;
    auto t = Clock::now();
    auto live = LiveModel::open(argv[1], argv[2], atoi(argv[3]), why);
    if (!live) { fprintf(stderr, "cannot open: %s\n", why.c_str()); return 1; }
    printf("open %.1f s\n", since(t));
    std::ifstream file(argv[4]);
    const std::string instructions((std::istreambuf_iterator<char>(file)), {});
    t = Clock::now();
    if (!live->begin(instructions)) return 1;
    printf("instructions %.2f s\n", since(t));

    std::ifstream lines(argv[5]);
    std::string line;
    for (int n = 0; std::getline(lines, line); n++) {
        std::vector<float> asked, question, reply;
        // "what is said | what the app knows about it"
        const size_t bar = line.find(" | ");
        const std::string note = bar == std::string::npos ? "" : line.substr(bar + 3);
        line = line.substr(0, bar);
        live->speak(line, argv[6], {nullptr, [&](const float* s, size_t c) { asked.insert(asked.end(), s, s + c); }});
        mtmd_helper::resampler_ptr rate(mtmd_helper_resampler_init(LiveModel::OUT_RATE, LiveModel::IN_RATE));
        asked.insert(asked.end(), LiveModel::OUT_RATE * 6 / 10, 0.f);  // the pause that ends a turn
        const float* r = nullptr;
        const int64_t c = mtmd_helper_resampler_process(rate.get(), asked.data(), asked.size(), &r);
        question.assign(r, r + c);
        wav(out + "/" + std::to_string(n) + "-asked.wav", question, LiveModel::IN_RATE);

        t = Clock::now();
        for (size_t i = 0; i < question.size(); i += 1600) if (!live->hear(&question[i], std::min<size_t>(1600, question.size() - i))) { fprintf(stderr, "hear failed\n"); return 1; }
        if (!note.empty() && !live->read(note)) return 1;
        const double heard = since(t);
        std::string text;
        double first = -1;
        t = Clock::now();
        const LiveModel::Listener to{[&](const std::string& s) { text += s; }, [&](const float* s, size_t c2) { if (first < 0) first = since(t); reply.insert(reply.end(), s, s + c2); }};
        if (!live->answer(to, 1200)) { fprintf(stderr, "answer failed\n"); return 1; }
        const double took = since(t);
        wav(out + "/" + std::to_string(n) + "-answered.wav", reply, LiveModel::OUT_RATE);
        t = Clock::now();
        const std::string down = live->write_down(question, language);
        const double wrote = since(t);
        // Whether the voice can be understood: its own answer, heard again.
        mtmd_helper::resampler_ptr back(mtmd_helper_resampler_init(LiveModel::OUT_RATE, LiveModel::IN_RATE));
        const int64_t b = mtmd_helper_resampler_process(back.get(), reply.data(), reply.size(), &r);
        const std::string spoken = live->write_down(std::vector<float>(r, r + b), language);
        printf("\nSAID   %s\nHEARD  %s\nANSWER %s\nSPOKEN %s\n  hearing %.2f of %.1f s | first sound %.2f s | %.1f s of speech in %.1f s | written down in %.2f s | memory %.0f%%\n", line.c_str(), down.c_str(), text.c_str(), spoken.c_str(),
            heard, question.size() / 16000.0, first, reply.size() / 24000.0, took, wrote, live->fullness() * 100);
        fflush(stdout);
    }
}
