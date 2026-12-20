// Builds the web interface (React + Three.js, in ../web) into src/main/assets/web, where
// WebActivity loads it from. The output is not committed. Skip with -PskipWebBuild.

val webDir = rootProject.layout.projectDirectory.dir("web")
val webOut = layout.projectDirectory.dir("src/main/assets/web")
val skipWebBuild = providers.gradleProperty("skipWebBuild").isPresent
val npm = if (System.getProperty("os.name").lowercase().contains("windows")) "npm.cmd" else "npm"

val installWeb = tasks.register<Exec>("installWeb") {
    description = "Installs the web interface's npm packages, when web/node_modules is missing."
    group = "build"
    workingDir = webDir.asFile
    commandLine(npm, "ci")
    val modules = webDir.dir("node_modules").asFile
    onlyIf { !skipWebBuild && !modules.exists() }
}

val buildWeb = tasks.register<Exec>("buildWeb") {
    description = "Builds the web interface into src/main/assets/web."
    group = "build"
    dependsOn(installWeb)
    workingDir = webDir.asFile
    commandLine(npm, "run", "build")
    onlyIf { !skipWebBuild }
    inputs.dir(webDir.dir("src"))
    inputs.files(
        webDir.file("index.html"),
        webDir.file("package.json"),
        webDir.file("package-lock.json"),
        webDir.file("vite.config.ts"),
        webDir.file("tsconfig.json"),
    )
    // Static files, if the interface ever has any (a missing folder is fine).
    inputs.files(fileTree(webDir.dir("public")))
    outputs.dir(webOut)
}

// Before anything reads the app's assets, as with the models.
tasks.matching { it.name == "preBuild" }.configureEach { dependsOn(buildWeb) }
