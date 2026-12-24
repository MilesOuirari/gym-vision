pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "gym-assistant"
include(":app", ":talk", ":talk8")
// -PcameraPack: the camera search model goes into an APK of its own.
if (providers.gradleProperty("cameraPack").isPresent) include(":camera")
