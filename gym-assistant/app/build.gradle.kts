plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

apply(from = "models.gradle.kts")
apply(from = "web.gradle.kts")

android {
    namespace = "com.gymassistant"
    compileSdk = 36
    ndkVersion = "27.0.12077973"

    defaultConfig {
        applicationId = "com.gymassistant"
        minSdk = 26
        targetSdk = 36
        versionCode = 15
        versionName = "2.11"

        ndk {
            // arm64-v8a is the Snapdragon target. x86_64 only exists so the app can be
            // smoke-tested on an emulator (CPU path only; no Qualcomm libraries there).
            abiFilters += listOf("arm64-v8a", "x86_64")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // Sideloadable showcase build: signed with the debug key.
            signingConfig = signingConfigs.getByName("debug")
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

    externalNativeBuild {
        ndkBuild {
            path = file("src/main/jni/Android.mk")
        }
    }

    androidResources {
        // Models are memory-mapped straight out of the APK.
        noCompress += listOf("tflite", "gguf")
    }

    packaging {
        jniLibs {
            // The Hexagon "skel" libraries are loaded by the DSP from a real directory on disk,
            // so native libraries must be extracted at install time.
            useLegacyPackaging = true
            // Only the HTP (NPU) backend of the Qualcomm runtime is used. The GPU path goes
            // through the LiteRT GPU delegate, and the legacy DSP backend is not needed.
            excludes += listOf(
                "lib/*/libQnnGpu.so",
                "lib/*/libQnnDsp.so",
                "lib/*/libQnnDspV66Skel.so",
                "lib/*/libQnnDspV66Stub.so",
            )
            // -PonlyHexagon=79 builds for phones with that NPU alone (79: Snapdragon 8 Elite), 37 MB smaller.
            providers.gradleProperty("onlyHexagon").orNull?.let { wanted ->
                val others = listOf("68", "69", "73", "75", "79", "81", "85") - wanted
                require(others.size == 6) { "onlyHexagon: there are no NPU libraries for V$wanted" }
                excludes += "lib/x86_64/**"
                excludes += others.flatMap { listOf("lib/*/libQnnHtpV${it}Skel.so", "lib/*/libQnnHtpV${it}Stub.so") }
            }
        }
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
        // The screen tests build real layouts, so they need the app's resources.
        unitTests.isIncludeAndroidResources = true
    }

    lint {
        abortOnError = false
    }
}

dependencies {
    // The coach's language model.
    implementation(project(":talk"))
    implementation(project(":talk8"))

    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.constraintlayout:constraintlayout:2.2.1")
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.9.4")
    implementation("com.google.android.material:material:1.13.0")

    val cameraX = "1.5.3"
    implementation("androidx.camera:camera-core:$cameraX")
    implementation("androidx.camera:camera-camera2:$cameraX")
    implementation("androidx.camera:camera-lifecycle:$cameraX")
    implementation("androidx.camera:camera-view:$cameraX")

    // Measures plates (Google Play Services for AR). Optional: the app also runs on phones without it.
    implementation("com.google.ar:core:1.58.0")

    // Serves the bundled web interface from the APK's assets over a secure origin.
    implementation("androidx.webkit:webkit:1.14.0")

    // LiteRT (TensorFlow Lite) interpreter: Kryo CPU through XNNPACK.
    implementation("com.google.ai.edge.litert:litert:1.4.2")
    // Adreno GPU through the OpenCL / OpenGL delegate.
    implementation("com.google.ai.edge.litert:litert-gpu:1.4.2")
    implementation("com.google.ai.edge.litert:litert-gpu-api:1.4.2")
    // Hexagon NPU through Qualcomm AI Engine Direct (QNN).
    val qnn = "2.53.0"
    implementation("com.qualcomm.qti:qnn-runtime:$qnn")
    implementation("com.qualcomm.qti:qnn-litert-delegate:$qnn")

    testImplementation("junit:junit:4.13.2")
    // Builds and draws the app's screens on the build machine, without a device.
    testImplementation("org.robolectric:robolectric:4.16")
    testImplementation("androidx.test:core:1.7.0")
}
