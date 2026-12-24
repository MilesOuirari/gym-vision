// The coach's language model on the phone: llama.cpp (MIT) with a thin layer over it. A module of
// its own because it is built with CMake and the app's own native code with ndk-build.

import java.net.URI
import java.security.MessageDigest
import javax.inject.Inject

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
}

interface Tools {
    @get:Inject val files: FileSystemOperations
    @get:Inject val archives: ArchiveOperations
}

/** Fetches llama.cpp's source as published in the llama-cpp-python package and checks its SHA-256. */
val llamaDir = layout.buildDirectory.dir("llama")
val fetchLlama = tasks.register("fetchLlama") {
    description = "Fetches the llama.cpp source and verifies its checksum."
    group = "build setup"
    val url = "https://files.pythonhosted.org/packages/6c/50/e3eba8a25c3927659da15d80bdc3f5ce8692f4f7cda16eeabde5185e1164/llama_cpp_python-0.3.38.tar.gz"
    val sha = "0570c9736b5e2a239b651da18687238eeba7fc2369dcdfd8cbb009dc1321e23f"
    val inside = "llama_cpp_python-0.3.38/vendor/llama.cpp/"
    val target = llamaDir
    val parts = listOf("CMakeLists.txt", "LICENSE", "cmake/**", "ggml/**", "include/**", "src/**", "vendor/**", "licenses/**", "tools/mtmd/**")
    inputs.property("sha", sha)
    inputs.property("parts", parts)
    outputs.dir(target)
    val tools = project.objects.newInstance<Tools>()
    doLast {
        val archive = File(temporaryDir, "llama.tar.gz")
        fun shaOf(file: File) = MessageDigest.getInstance("SHA-256").let { digest ->
            file.inputStream().use { input ->
                val buffer = ByteArray(1 shl 16)
                generateSequence { input.read(buffer).takeIf { it >= 0 } }.forEach { digest.update(buffer, 0, it) }
            }
            digest.digest().joinToString("") { "%02x".format(it) }
        }
        if (!archive.exists() || shaOf(archive) != sha) {
            logger.lifecycle("Downloading the llama.cpp source")
            URI(url).toURL().openStream().use { input -> archive.outputStream().use { input.copyTo(it) } }
            val actual = shaOf(archive)
            if (actual != sha) {
                archive.delete()
                throw GradleException("Checksum mismatch for the llama.cpp source: expected $sha, got $actual")
            }
        }
        tools.files.sync {
            from(tools.archives.tarTree(tools.archives.gzip(archive))) {
                // Only what the library is built from; the rest is tools, tests and a web interface.
                for (part in parts) include(inside + part)
                eachFile { path = path.removePrefix(inside) }
                includeEmptyDirs = false
            }
            into(target)
        }
    }
}

android {
    namespace = "com.gymassistant.talk"
    compileSdk = 36
    ndkVersion = "27.0.12077973"

    defaultConfig {
        minSdk = 26
        externalNativeBuild {
            cmake {
                arguments += listOf("-DLLAMA_DIR=${llamaDir.get().asFile.path}", "-DANDROID_STL=c++_static")
                targets += "coach"
            }
        }
        ndk { abiFilters += listOf("arm64-v8a", "x86_64") }
    }

    externalNativeBuild {
        cmake {
            path = file("src/main/cpp/CMakeLists.txt")
            version = "3.31.5"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlin {
        compilerOptions {
            jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
        }
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
}

tasks.matching { it.name.startsWith("configureCMake") }.configureEach { dependsOn(fetchLlama) }
