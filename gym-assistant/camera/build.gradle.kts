// The model behind "What machine is this?" and the meal photos, as a package of its own for when one
// APK would be too large to send. It holds no code; the app finds it when both are signed with the same key.
plugins {
    id("com.android.application")
}

android {
    namespace = "com.gymassistant.camera"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.gymassistant.camera"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release { signingConfig = signingConfigs.getByName("debug") }
    }

    androidResources { noCompress += "tflite" }
    lint { abortOnError = false }
}

tasks.matching { it.name == "preBuild" }.configureEach { dependsOn(":app:downloadModels") }
