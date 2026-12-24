#include <jni.h>

#include <string>
#include <vector>

#include "thinker_model.h"

namespace {
ThinkerModel* of(jlong handle) { return reinterpret_cast<ThinkerModel*>(handle); }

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

jmethodID method(JNIEnv* env, jobject of, const char* name, const char* takes) {
    jclass type = env->GetObjectClass(of);
    const jmethodID id = env->GetMethodID(type, name, takes);
    env->DeleteLocalRef(type);
    return id;
}

// Nothing thrown in C++ may leave through JNI.
template <class R, class F> R safely(R otherwise, F what) {
    try { return what(); } catch (...) { return otherwise; }
}
}

#define THINKER(type, name) extern "C" JNIEXPORT type JNICALL Java_com_gymassistant_talk_Thinker_##name

THINKER(jlong, open)(JNIEnv* env, jclass, jbyteArray model, jint threads, jint reading) {
    return safely((jlong) 0, [&] {
        std::string why;
        return reinterpret_cast<jlong>(ThinkerModel::open(bytes(env, model), threads, reading, why).release());
    });
}

THINKER(jboolean, learn)(JNIEnv* env, jclass, jlong h, jint slot, jobjectArray turns, jbyteArray keep, jobject progress) {
    return safely(false, [&] {
        std::vector<std::string> all;
        for (jsize i = 0; i < env->GetArrayLength(turns); i++) {
            const auto one = static_cast<jbyteArray>(env->GetObjectArrayElement(turns, i));
            all.push_back(bytes(env, one));
            env->DeleteLocalRef(one);
        }
        const jmethodID part = method(env, progress, "onPart", "(F)V");
        return of(h)->learn(slot, all, bytes(env, keep), [&](float p) {
            if (!env->ExceptionCheck()) env->CallVoidMethod(progress, part, (jfloat) p);
            if (env->ExceptionCheck()) of(h)->stop();
        });
    });
}

THINKER(jbyteArray, answer)(JNIEnv* env, jclass, jlong h, jint slot, jbyteArray text, jbyteArray grammar, jint most, jobject to) {
    return safely((jbyteArray) nullptr, [&]() -> jbyteArray {
        const jmethodID on_text = method(env, to, "onText", "([B)V");
        const std::string said = of(h)->answer(slot, bytes(env, text), bytes(env, grammar), most, [&](const std::string& piece) {
            if (env->ExceptionCheck()) return;
            if (jbyteArray b = bytes(env, piece)) { env->CallVoidMethod(to, on_text, b); env->DeleteLocalRef(b); }
            if (env->ExceptionCheck()) of(h)->stop();
        });
        return env->ExceptionCheck() ? nullptr : bytes(env, said);
    });
}

THINKER(void, stop)(JNIEnv*, jclass, jlong h) { of(h)->stop(); }
THINKER(void, goOn)(JNIEnv*, jclass, jlong h) { of(h)->go_on(); }
THINKER(void, close)(JNIEnv*, jclass, jlong h) { delete of(h); }
