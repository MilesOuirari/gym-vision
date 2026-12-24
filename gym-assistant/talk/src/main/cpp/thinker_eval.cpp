// Command line for trying the bigger model on a computer:
//   thinker_eval model.gguf jobs.txt [threads] [folder for what has been learnt]
// jobs.txt holds records, each a letter, a slot, and texts as "<bytes>\n<text>\n":
//   L <slot> <count>  then the turns         learn
//   A <slot> <most>   then grammar, text     answer
// For every record a line "<milliseconds> <milliseconds to the first piece> <answer>" comes out.
#include <chrono>
#include <fstream>
#include <iostream>

#include "thinker_model.h"

static std::string text(std::istream& in) {
    size_t n = 0;
    in >> n;
    in.get();
    std::string s(n, '\0');
    in.read(s.data(), (std::streamsize) n);
    in.get();
    return s;
}

int main(int argc, char** argv) {
    if (argc < 3) return 2;
    using Clock = std::chrono::steady_clock;
    const auto since = [](Clock::time_point t) { return (int) std::chrono::duration<double, std::milli>(Clock::now() - t).count(); };
    const int threads = argc > 3 ? atoi(argv[3]) : 4;
    std::string why;
    auto t = Clock::now();
    auto model = ThinkerModel::open(argv[1], threads, threads, why);
    if (!model) { std::cerr << "Could not be opened: " << why << "\n"; return 1; }
    std::cout << since(t) << " 0 open" << std::endl;
    std::ifstream in(argv[2], std::ios::binary);
    for (char what; in >> what;) {
        int slot = 0, n = 0;
        in >> slot >> n;
        in.get();
        t = Clock::now();
        if (what == 'L') {
            std::vector<std::string> turns;
            for (int i = 0; i < n; i++) turns.push_back(text(in));
            const bool ok = model->learn(slot, turns, argc > 4 ? std::string(argv[4]) + "/slot" + std::to_string(slot) : "", nullptr);
            std::cout << since(t) << " 0 " << (ok ? "learnt" : "NOT LEARNT") << std::endl;
        } else {
            const std::string grammar = text(in);
            const std::string question = text(in);
            int first = 0;
            std::string said = model->answer(slot, question, grammar, n, [&](const std::string&) { if (!first) first = since(t); });
            for (char& c : said) if (c == '\n') c = ' ';
            std::cout << since(t) << ' ' << first << ' ' << said << std::endl;
        }
    }
}
