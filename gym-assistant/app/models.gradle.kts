// Downloads the MoveNet single-pose models, the MediaPipe pose model and the image half of SigLIP2
// (all Apache 2.0, Google) into src/main/assets/models and verifies each file against a pinned SHA-256. The files are not committed to the repository.

import java.net.HttpURLConnection
import java.net.URI
import java.security.MessageDigest
import java.util.zip.ZipFile

tasks.register("downloadModels") {
    description = "Fetches the MoveNet .tflite models and verifies their checksums."
    group = "build setup"

    // File name -> (variant path on TF Hub, SHA-256).
    val models = mapOf(
        "movenet_lightning_fp16.tflite" to
            ("lightning/tflite/float16/4" to "0fac2226112d0371903ca86e3853cec24ef603a0b2f96f589b180f0ebdd135ab"),
        "movenet_lightning_int8.tflite" to
            ("lightning/tflite/int8/4" to "cd7cc22fa946e5d146a7b98d496853e1923e22828d3972d579973f27f91bb105"),
        "movenet_thunder_fp16.tflite" to
            ("thunder/tflite/float16/4" to "41641538679ec79b07d4101e591dda47d098c09af29607674b2a40b8a3798dd3"),
        "movenet_thunder_int8.tflite" to
            ("thunder/tflite/int8/4" to "b72fed22707cd6fb94b5a248b9bddb9c062b9f445471b4fa263407cf6d222011"),
    )
    val hub = "https://tfhub.dev/google/lite-model/movenet/singlepose"
    val targetDir = layout.projectDirectory.dir("src/main/assets/models")

    // The body outline comes from the landmark half of MediaPipe's pose bundle, which is a zip.
    val outlineBundle = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task"
    val outlineEntry = "pose_landmarks_detector.tflite"
    val outlineFile = "pose_outline_full.tflite"
    val outlineSha = "82be6d591b9dad7d29fe21dc9fd892bf8b9602c458fb05209283de8282a0c488"

    // Names machines and meals. 185 MB; `-PskipLens` builds a smaller app without it.
    val pictureUrl = "https://huggingface.co/litert-community/SigLIP2-base-patch16-224/resolve/509b5cbcf1a849f37696be08f8297c6cd3050bf4/siglip2_base_224_fp16.tflite"
    val pictureFile = "siglip2_base_224_fp16.tflite"
    val pictureSha = "a30ebb7b3ee15eaa68a18f9ab6a2ed740c15c343d25d898dc482317473320854"
    val withLens = !project.hasProperty("skipLens")
    // `-PcameraPack` puts it into the camera module, an APK of its own.
    val packDir = rootProject.layout.projectDirectory.dir("camera/src/main/assets/models")
    val inPack = project.hasProperty("cameraPack")

    // Understands what is said during a guided workout (Granite 4.0 350M, IBM, Apache 2.0), together with
    // the adapter in the talk module. 237 MB; `-PskipCoach` builds without it, and key words take over.
    val coachUrl = "https://huggingface.co/ibm-granite/granite-4.0-350m-GGUF/resolve/e9eb7109c8415b16669bb0a2207c151babc4d18a/granite-4.0-350m-Q4_K_M.gguf"
    val coachFile = "granite-4.0-350m-Q4_K_M.gguf"
    val coachSha = "771c588a49607f274a2bba3185733607ebe6f74b996ab90e2d6bee0d98bcec52"
    val withCoach = !project.hasProperty("skipCoach")

    inputs.property("models", models.toString() + outlineBundle + outlineSha + pictureUrl + pictureSha + withLens + inPack + coachUrl + coachSha + withCoach)
    outputs.dir(targetDir)
    if (inPack) outputs.dir(packDir)

    doLast {
        fun sha256Of(file: File): String {
            val digest = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buffer = ByteArray(1 shl 16)
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    digest.update(buffer, 0, read)
                }
            }
            return digest.digest().joinToString("") { "%02x".format(it) }
        }

        fun download(url: String, target: File) {
            var current = url
            repeat(8) {
                val connection = URI(current).toURL().openConnection() as HttpURLConnection
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 30_000
                connection.readTimeout = 120_000
                val code = connection.responseCode
                if (code in 300..399) {
                    val location = connection.getHeaderField("Location")
                        ?: throw GradleException("Redirect without a Location header from $current")
                    current = URI(current).resolve(location).toString()
                    connection.disconnect()
                } else if (code == 200) {
                    connection.inputStream.use { input -> target.outputStream().use { input.copyTo(it) } }
                    return
                } else {
                    throw GradleException("HTTP $code while downloading $url")
                }
            }
            throw GradleException("Too many redirects while downloading $url")
        }

        val dir = targetDir.asFile.apply { mkdirs() }
        fun fetch(url: String, fileName: String, expected: String, dir: File = targetDir.asFile) {
            val target = File(dir, fileName)
            if (target.exists() && sha256Of(target) == expected) return
            logger.lifecycle("Downloading $fileName")
            val partial = File(dir, "$fileName.part")
            download(url, partial)
            val actual = sha256Of(partial)
            if (actual != expected) {
                partial.delete()
                throw GradleException("Checksum mismatch for $fileName: expected $expected, got $actual")
            }
            target.delete()
            if (!partial.renameTo(target)) throw GradleException("Could not move $partial into place")
        }

        for ((fileName, source) in models) fetch("$hub/${source.first}?lite-format=tflite", fileName, source.second)
        val (home, elsewhere) = if (inPack) packDir.asFile.apply { mkdirs() } to dir else dir to packDir.asFile
        if (withLens) {
            val before = File(elsewhere, pictureFile)
            if (before.exists() && !File(home, pictureFile).exists()) before.renameTo(File(home, pictureFile))
            fetch(pictureUrl, pictureFile, pictureSha, home)
        }
        // Whatever this build does not want in the app would be packed all the same.
        if (!withLens || inPack) File(dir, pictureFile).delete()
        if (withCoach) fetch(coachUrl, coachFile, coachSha) else File(dir, coachFile).delete()

        val outline = File(dir, outlineFile)
        if (!outline.exists() || sha256Of(outline) != outlineSha) {
            logger.lifecycle("Downloading $outlineFile")
            val bundle = File(temporaryDir, "pose.task")
            download(outlineBundle, bundle)
            ZipFile(bundle).use { zip ->
                val entry = zip.getEntry(outlineEntry) ?: throw GradleException("$outlineEntry is not in the pose bundle")
                zip.getInputStream(entry).use { input -> outline.outputStream().use { input.copyTo(it) } }
            }
            bundle.delete()
            val actual = sha256Of(outline)
            if (actual != outlineSha) {
                outline.delete()
                throw GradleException("Checksum mismatch for $outlineFile: expected $outlineSha, got $actual")
            }
        }
    }
}

tasks.matching { it.name == "preBuild" }.configureEach { dependsOn("downloadModels") }
