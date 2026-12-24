// The native library of :talk once more, as libcoach8.so, for processors that multiply small matrices
// (i8mm: Snapdragon 8 Gen 1 and later). They read text about twice as fast with it; other phones would
// crash on it, so talk's NativeCoach.kt looks at the processor before it chooses.

plugins {
    id("com.android.library")
}

android {
    namespace = "com.gymassistant.talk8"
    compileSdk = 36
    ndkVersion = "27.0.12077973"

    defaultConfig {
        minSdk = 26
        externalNativeBuild {
            cmake {
                arguments += listOf(
                    "-DLLAMA_DIR=${project(":talk").layout.buildDirectory.dir("llama").get().asFile.path}",
                    "-DANDROID_STL=c++_static", "-DCOACH_NAME=coach8", "-DCOACH_EXTRA=+i8mm",
                )
                targets += "coach8"
            }
        }
        ndk { abiFilters += "arm64-v8a" }
    }

    externalNativeBuild {
        cmake {
            path = file("../talk/src/main/cpp/CMakeLists.txt")
            version = "3.31.5"
        }
    }
}

tasks.matching { it.name.startsWith("configureCMake") }.configureEach { dependsOn(":talk:fetchLlama") }
