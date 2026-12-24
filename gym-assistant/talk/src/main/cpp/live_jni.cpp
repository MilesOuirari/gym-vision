#include <jni.h>

#include <string>
#include <vector>

#include "live_model.h"

namespace {
LiveModel* of(jlong handle) { return reinterpret_cast<LiveModel*>(handle); }

std::string bytes(JNIEnv* env, jbyteArray array) {
    std::string out(env->GetArrayLength(array), '\0');
    env->GetByteArrayRegion(array, 0, (jsize) out.size(), reinterpret_cast<jbyte*>(out.data()));
    return out;
}

jbyteArray bytes(JNIEnv* env, const std::string& s) {
    jbyteArray out = env->NewByteArray((jsize) s.size());
    if (out) env->SetByteArrayRegion(out, 0, (jsize) s.size(), reinterpret_cast<const jbyte*>(s.data()));
    return out;
}

std::vector<float> floats(JNIEnv* env, jfloatArray array) {
    std::vector<float> out(env->GetArrayLength(array));
    env->GetFloatArrayRegion(array, 0, (jsize) out.size(), out.data());
    return out;
}

/** Hands text and sound to a LiveVoice.Listener; ends the answer when that throws. */
LiveModel::Listener listener(JNIEnv* env, jobject to, LiveModel* model) {
    jclass type = env->GetObjectClass(to);
    const jmethodID text = env->GetMethodID(type, "onText", "([B)V");
    const jmethodID sound = env->GetMethodID(type, "onSound", "([F)V");
    env->DeleteLocalRef(type);
    return {
        [=](const std::string& s) {
            if (env->ExceptionCheck()) return;
            if (jbyteArray b = bytes(env, s)) { env->CallVoidMethod(to, text, b); env->DeleteLocalRef(b); }
            if (env->ExceptionCheck()) model->stop();
        },
        [=](const float* s, size_t n) {
            if (env->ExceptionCheck()) return;
            if (jfloatArray f = env->NewFloatArray((jsize) n)) {
                env->SetFloatArrayRegion(f, 0, (jsize) n, s);
                env->CallVoidMethod(to, sound, f);
                env->DeleteLocalRef(f);
            }
            if (env->ExceptionCheck()) model->stop();
        },
    };
}

// Nothing thrown in C++ may leave through JNI.
template <class R, class F> R safely(R otherwise, F what) {
    try { return what(); } catch (...) { return otherwise; }
}
}

#define LIVE(type, name) extern "C" JNIEXPORT type JNICALL Java_com_gymassistant_talk_LiveVoice_##name

LIVE(jlong, open)(JNIEnv* env, jclass, jbyteArray model, jbyteArray ears, jint threads) {
    return safely((jlong) 0, [&] {
        std::string why;
        return reinterpret_cast<jlong>(LiveModel::open(bytes(env, model), bytes(env, ears), threads, why).release());
    });
}

LIVE(jboolean, begin)(JNIEnv* env, jclass, jlong h, jbyteArray instructions) {
    return safely(false, [&] { return of(h)->begin(bytes(env, instructions)); });
}

LIVE(jboolean, hear)(JNIEnv* env, jclass, jlong h, jfloatArray samples) {
    return safely(false, [&] { const auto s = floats(env, samples); return of(h)->hear(s.data(), s.size()); });
}

LIVE(jboolean, read)(JNIEnv* env, jclass, jlong h, jbyteArray text) {
    return safely(false, [&] { return of(h)->read(bytes(env, text)); });
}

LIVE(jboolean, answer)(JNIEnv* env, jclass, jlong h, jobject to, jint steps) {
    return safely(false, [&] { return of(h)->answer(listener(env, to, of(h)), steps); });
}

LIVE(jboolean, speak)(JNIEnv* env, jclass, jlong h, jbyteArray text, jbyteArray how, jobject to) {
    return safely(false, [&] { return of(h)->speak(bytes(env, text), bytes(env, how), listener(env, to, of(h))); });
}

LIVE(jbyteArray, writeDown)(JNIEnv* env, jclass, jlong h, jfloatArray samples, jbyteArray language) {
    return safely((jbyteArray) nullptr, [&] { return bytes(env, of(h)->write_down(floats(env, samples), bytes(env, language))); });
}

LIVE(jfloat, fullness)(JNIEnv*, jclass, jlong h) { return of(h)->fullness(); }
LIVE(void, stop)(JNIEnv*, jclass, jlong h) { of(h)->stop(); }
LIVE(void, goOn)(JNIEnv*, jclass, jlong h) { of(h)->go_on(); }
LIVE(void, close)(JNIEnv*, jclass, jlong h) { delete of(h); }
