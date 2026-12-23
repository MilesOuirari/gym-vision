// Command line for the accuracy test: coach_eval base.gguf adapter.gguf grammar.gbnf < prompts
// Every line of the input is a prompt without its line end; every line of the output is
// "<sureness> <milliseconds> <actions>". A model may lie inside another file, as it does in the
// APK: app.apk@117487772.
#include <chrono>
#include <fstream>
#include <iostream>
#include <iterator>

#include "coach_model.h"

static FILE* at(std::string path) {
    const size_t mark = path.rfind('@');
    const long offset = mark == std::string::npos ? 0 : atol(path.c_str() + mark + 1);
    FILE* file = fopen(path.substr(0, mark).c_str(), "rb");
    if (file) fseek(file, offset, SEEK_SET);
    return file;
}

int main(int argc, char** argv) {
    if (argc < 4) return 2;
    std::ifstream g(argv[3]);
    const std::string grammar((std::istreambuf_iterator<char>(g)), {});
    FILE* base = at(argv[1]);
    FILE* adapter = std::string(argv[2]) == "-" ? nullptr : at(argv[2]);
    if (!base) return 2;
    auto model = CoachModel::open(base, adapter, grammar, argc > 4 ? atoi(argv[4]) : 4);
    if (!model) { std::cerr << "The model could not be opened\n"; return 1; }
    for (std::string line; std::getline(std::cin, line);) {
        const auto start = std::chrono::steady_clock::now();
        const Answer a = model->ask(line + "\n");
        const std::chrono::duration<double, std::milli> took = std::chrono::steady_clock::now() - start;
        std::cout << a.sureness << ' ' << took.count() << ' ' << a.actions << std::endl;
    }
}
