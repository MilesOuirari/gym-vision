// Thread-to-core pinning for the per-core compute test.
//
// Android exposes no Java API for CPU affinity, so this is the one piece of native code in the
// app. Every function acts on the calling thread only.

#define _GNU_SOURCE
#include <errno.h>
#include <jni.h>
#include <sched.h>
#include <string.h>
#include <unistd.h>

#define MAX_CPUS 64

// Pins the calling thread to the CPUs set in `mask` (bit n = CPU n).
// Returns 0 on success or the errno value on failure.
JNIEXPORT jint JNICALL
Java_com_gymassistant_soc_CpuAffinity_nativeSetAffinity(JNIEnv *env, jclass clazz, jlong mask) {
    (void) env;
    (void) clazz;
    cpu_set_t set;
    CPU_ZERO(&set);
    for (int cpu = 0; cpu < MAX_CPUS; cpu++) {
        if (((uint64_t) mask >> cpu) & 1u) CPU_SET(cpu, &set);
    }
    if (sched_setaffinity(0, sizeof(set), &set) != 0) return errno;
    return 0;
}

// Returns the calling thread's affinity mask, or 0 if it cannot be read.
JNIEXPORT jlong JNICALL
Java_com_gymassistant_soc_CpuAffinity_nativeGetAffinity(JNIEnv *env, jclass clazz) {
    (void) env;
    (void) clazz;
    cpu_set_t set;
    CPU_ZERO(&set);
    if (sched_getaffinity(0, sizeof(set), &set) != 0) return 0;
    uint64_t mask = 0;
    for (int cpu = 0; cpu < MAX_CPUS; cpu++) {
        if (CPU_ISSET(cpu, &set)) mask |= (uint64_t) 1 << cpu;
    }
    return (jlong) mask;
}

// Returns the CPU the calling thread is running on right now, or -1.
JNIEXPORT jint JNICALL
Java_com_gymassistant_soc_CpuAffinity_nativeCurrentCpu(JNIEnv *env, jclass clazz) {
    (void) env;
    (void) clazz;
    return sched_getcpu();
}
