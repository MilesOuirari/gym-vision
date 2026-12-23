#include <jni.h>
#include <unistd.h>

#include <algorithm>
#include <string>
#include <thread>

#include "coach_model.h"

namespace {
// The descriptor stays the caller's, so a copy of it is opened.
FILE* at(int fd, jlong offset) {
    const int own = dup(fd);
    if (own < 0) return nullptr;
    FILE* file = fdopen(own, "rb");
    if (!file) { close(own); return nullptr; }
    if (fseeko(file, offset, SEEK_SET) != 0) { fclose(file); return nullptr; }
    return file;
}

std::string bytes(JNIEnv* env, jbyteArray array) {
    std::string out(env->GetArrayLength(array), '\0');
    env->GetByteArrayRegion(array, 0, (jsize) out.size(), reinterpret_cast<jbyte*>(out.data()));
    return out;
}
}

extern "C" JNIEXPORT jlong JNICALL
Java_com_gymassistant_talk_LanguageModel_open(JNIEnv* env, jclass, jint base, jlong baseAt, jint adapter, jlong adapterAt, jbyteArray grammar, jint threads) {
    FILE* b = at(base, baseAt);
    FILE* a = at(adapter, adapterAt);
    std::unique_ptr<CoachModel> model;
    if (a && b) {
        try { model = CoachModel::open(b, a, bytes(env, grammar), threads); } catch (...) { model = nullptr; }
    }
    if (a) fclose(a);
    if (b) fclose(b);
    return reinterpret_cast<jlong>(model.release());
}

// "<sureness> <actions>", or null when the model gave no answer.
extern "C" JNIEXPORT jstring JNICALL
Java_com_gymassistant_talk_LanguageModel_ask(JNIEnv* env, jclass, jlong handle, jbyteArray prompt) {
    Answer answer;
    try { answer = reinterpret_cast<CoachModel*>(handle)->ask(bytes(env, prompt)); } catch (...) { return nullptr; }
    if (answer.actions.empty()) return nullptr;
    return env->NewStringUTF((std::to_string(answer.sureness) + " " + answer.actions).c_str());
}

extern "C" JNIEXPORT void JNICALL
Java_com_gymassistant_talk_LanguageModel_close(JNIEnv*, jclass, jlong handle) {
    delete reinterpret_cast<CoachModel*>(handle);
}
