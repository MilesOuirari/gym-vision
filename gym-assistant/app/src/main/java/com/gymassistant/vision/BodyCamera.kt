package com.gymassistant.vision

import android.content.Context
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.util.Log
import android.util.Size
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.gymassistant.body.BodyGuide
import com.gymassistant.body.BodyOutline
import com.gymassistant.body.BodyTurn
import com.gymassistant.body.TurnWatch
import com.gymassistant.body.Widths
import com.gymassistant.inference.ComputeTarget
import com.gymassistant.inference.FramePreprocessor
import com.gymassistant.inference.ModelSize
import com.gymassistant.inference.ModelSpec
import com.gymassistant.inference.OutlineEngine
import com.gymassistant.inference.PoseEngine
import com.gymassistant.inference.Precision
import com.gymassistant.pose.CropRegion
import com.gymassistant.pose.Joint
import com.gymassistant.pose.MoveNetDecoder
import com.gymassistant.pose.Pose
import com.gymassistant.ui.JsonWriter
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.max

/**
 * Photos of the person's own body, and its widths. Pictures are written to [folder], inside the
 * app's private storage, and nowhere else; the page is told their names (BodyEvent in
 * web/src/contracts/bridge.ts).
 *
 * [open], [choose], [close] and [shut] are called on the main thread; the models live on [worker].
 */
class BodyCamera(
    private val context: Context,
    private val owner: LifecycleOwner,
    private val preview: PreviewView,
    private val folder: File,
    private val onEvent: (String) -> Unit,
) {
    private val worker = Executors.newSingleThreadExecutor { Thread(it, "body") }
    private var provider: ProcessCameraProvider? = null

    /** Counts up whenever something new starts, so that what is still under way stops. */
    @Volatile private var round = 0

    // Everything below is used on the worker only.
    private var pose: PoseEngine? = null
    private var outlines: OutlineEngine? = null
    private val preprocessor = FramePreprocessor()
    private val output = FloatArray(MoveNetDecoder.OUTPUT_SIZE)
    private var crop: CropRegion? = null
    private var guide = BodyGuide()
    private val seen = ArrayList<Pair<Long, FloatArray>>()
    private var told = ""
    private var finished = false

    fun open(name: String, heightCm: Float, front: Boolean) {
        val mine = ++round
        send { field("type", "state"); field("state", "loading"); field("on", "") }
        worker.execute { restart(); if (mine == round) ready() }
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            if (mine != round) return@addListener
            try {
                provider = future.get().also { bind(it, front, mine, name, heightCm) }
            } catch (e: Exception) {
                Log.e(TAG, "The camera could not be started", e)
                failed("failed")
            }
        }, ContextCompat.getMainExecutor(context))
    }

    /** Looks at a photo or a video the person has. */
    fun choose(uri: Uri, name: String, heightCm: Float) {
        val mine = ++round
        provider?.unbindAll()
        send { field("type", "body_step"); field("step", "reading"); field("hint", "ok"); field("part", 0f) }
        worker.execute {
            try {
                restart()
                if (!ready() || mine != round) return@execute
                if (context.contentResolver.getType(uri)?.startsWith("video/") == true) video(uri, name, heightCm, mine) else photo(uri, name, heightCm)
            } catch (t: Throwable) {
                Log.e(TAG, "The picture could not be read", t)
                failed("unreadable")
            }
        }
    }

    fun close() {
        round++
        provider?.unbindAll()
        provider = null
    }

    fun shut() {
        close()
        worker.execute {
            pose?.close(); pose = null
            outlines?.close(); outlines = null
        }
        worker.shutdown()
    }

    @Suppress("DEPRECATION")
    private fun bind(provider: ProcessCameraProvider, front: Boolean, mine: Int, name: String, heightCm: Float) {
        val ratio = AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY
        val shown = Preview.Builder().setResolutionSelector(ResolutionSelector.Builder().setAspectRatioStrategy(ratio).build()).build()
        shown.setSurfaceProvider(preview.surfaceProvider)
        val analysis = ImageAnalysis.Builder()
            .setResolutionSelector(
                ResolutionSelector.Builder().setAspectRatioStrategy(ratio)
                    .setResolutionStrategy(ResolutionStrategy(Size(1280, 960), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)).build(),
            )
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .build()
        analysis.setAnalyzer(worker) { image -> image.use { if (mine == round) onFrame(it, name, heightCm) } }
        provider.unbindAll()
        val wanted = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
        val camera = if (provider.hasCamera(wanted)) wanted else CameraSelector.DEFAULT_BACK_CAMERA
        provider.bindToLifecycle(owner, camera, shown, analysis)
    }

    // --- Worker -------------------------------------------------------------------------------

    private fun restart() {
        crop = null
        guide = BodyGuide()
        seen.clear()
        told = ""
        finished = false
    }

    private fun onFrame(image: ImageProxy, name: String, heightCm: Float) {
        if (finished || pose == null || outlines == null) return
        try {
            val frame = upright(image)
            val now = SystemClock.elapsedRealtime()
            val (pose, region) = poseOf(frame, now)
            val widths = widthsOf(frame, region, heightCm)
            val answer = guide.see(pose, widths?.let { share(it.top, region, frame) }, widths?.let { share(it.bottom, region, frame) })
            if (answer.step != BodyGuide.Step.TURN && answer.step != BodyGuide.Step.DONE) seen.clear()
            if (answer.widthsAt && widths != null) seen += now to widths.body
            answer.shot?.let { keep(frame, name, it.name.lowercase(), box(pose, widths, region, frame)) }
            tell(answer)
            if (answer.step == BodyGuide.Step.DONE) finish(guide.watch)
        } catch (t: Throwable) {
            Log.e(TAG, "Looking at the body failed", t)
            finished = true
            failed("failed")
        }
    }

    private fun finish(watch: TurnWatch) {
        finished = true
        val result = BodyTurn.measure(seen.mapNotNull { (ms, widths) -> watch.angle(ms)?.let { BodyTurn.Seen(it, widths) } })
        Log.i(TAG, "Turn: ${seen.size} frames, used ${result?.frames}, restless ${result?.restless} cm")
        send {
            field("type", "body_done")
            field("kind", "turn")
            field("restless", result?.restless ?: -1f)
            array("body") { result?.mean?.forEach { value(it) } }
            array("middle") {}
        }
    }

    private fun photo(uri: Uri, name: String, heightCm: Float) {
        val picture = decode(uri)
        var (pose, region) = poseOf(picture, 0)
        // Again on the person alone, who may be small in the picture.
        crop = region
        poseOf(picture, 0).let { pose = it.first; region = it.second }
        if (pose.visibleCount < MIN_JOINTS) return failed("nobody")
        val widths = widthsOf(picture, region, heightCm)
        val wide = BodyGuide.shoulders(pose)
        val view = if (wide > 0.55f) if (faces(pose)) "front" else "back" else if (wide < 0.3f) "side" else "angle"
        keep(picture, name, view, box(pose, widths, region, picture))
        // Without head or feet in the picture nothing says how big things are.
        val whole = widths != null && share(widths.top, region, picture) > 0.004f && share(widths.bottom, region, picture) < 0.996f
        send {
            field("type", "body_done")
            field("kind", view)
            field("restless", 0f)
            array("body") { if (whole) widths!!.body.forEach { value(it) } }
            array("middle") { if (whole) widths!!.middle.forEach { value(it) } }
        }
    }

    private fun video(uri: Uri, name: String, heightCm: Float, mine: Int) {
        val source = MediaMetadataRetriever()
        try {
            source.setDataSource(context, uri)
            val length = source.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)!!.toLong().coerceAtMost(MAX_VIDEO_MS)
            class Look(val ms: Long, val shoulders: Float, val widths: FloatArray?)
            val looks = ArrayList<Look>()
            val count = (length / VIDEO_STEP_MS).toInt().coerceIn(24, 72)
            var best = floatArrayOf(0f, 1f)
            for (i in 0 until count) {
                if (mine != round) return
                val ms = length * i / count
                val raw = if (Build.VERSION.SDK_INT >= 27) source.getScaledFrameAtTime(ms * 1000, MediaMetadataRetriever.OPTION_CLOSEST, 1280, 1280)
                else source.getFrameAtTime(ms * 1000, MediaMetadataRetriever.OPTION_CLOSEST)
                val frame = raw?.copy(Bitmap.Config.ARGB_8888, false) ?: continue
                val (pose, region) = poseOf(frame, ms)
                if (pose.visibleCount >= MIN_JOINTS) {
                    val wide = BodyGuide.shoulders(pose)
                    val facing = faces(pose)
                    val widths = widthsOf(frame, region, heightCm)
                    val box = box(pose, widths, region, frame)
                    if (facing && wide > best[0]) { best[0] = wide; keep(frame, name, "front", box) }
                    if (wide < best[1]) { best[1] = wide; keep(frame, name, "side", box) }
                    looks += Look(ms, wide, widths?.body)
                }
                send { field("type", "body_step"); field("step", "reading"); field("hint", "ok"); field("part", (i + 1f) / count) }
            }
            if (looks.size < 12) return failed("nobody")
            val facing = looks.map { it.shoulders }.sorted().let { it[it.size * 9 / 10] }
            val watch = TurnWatch()
            for (look in looks) if (!watch.done) watch.see(look.ms, look.shoulders / facing)
            seen += looks.mapNotNull { look -> look.widths?.let { look.ms to it } }
            finish(watch)
        } finally {
            source.release()
        }
    }

    private fun poseOf(frame: Bitmap, ms: Long): Pair<Pose, CropRegion> {
        val engine = pose!!
        val region = crop ?: CropRegion.full(frame.width, frame.height)
        preprocessor.fill(frame, frame.width, frame.height, 0, region, engine.input, engine.inputSize)
        engine.run(output)
        val pose = MoveNetDecoder.decode(output, region, frame.width, frame.height, ms)
        val next = CropRegion.following(pose)
        crop = next
        return pose to next
    }

    private fun widthsOf(frame: Bitmap, region: CropRegion, heightCm: Float): Widths? {
        // Shrunk by halves first, so that no line of pixels is skipped.
        val (from, at) = halved(frame, region)
        return BodyOutline.read(outlines!!.outline(from, from.width, from.height, 0, at), heightCm)
    }

    /** Head, feet and the middle of the hips, as shares of the picture's height and width. */
    private fun box(pose: Pose, widths: Widths?, region: CropRegion, frame: Bitmap): FloatArray? = widths?.let {
        floatArrayOf(share(it.top, region, frame), share(it.bottom, region, frame), (pose[Joint.LEFT_HIP].x + pose[Joint.RIGHT_HIP].x) / 2 / frame.width)
    }

    /** By the face, not by left and right: pictures of oneself are often mirrored. */
    private fun faces(pose: Pose) = pose[Joint.NOSE].score >= 0.3f

    private fun halved(frame: Bitmap, region: CropRegion): Pair<Bitmap, CropRegion> {
        var from = frame
        var at = region
        while (at.size >= 512f) {
            from = Bitmap.createScaledBitmap(from, max(1, from.width / 2), max(1, from.height / 2), true)
            at = CropRegion(at.left / 2f, at.top / 2f, at.size / 2f)
        }
        return from to at
    }

    private fun share(inRegion: Float, region: CropRegion, frame: Bitmap) = (region.top + inRegion * region.size) / frame.height

    private fun ready(): Boolean = try {
        if (pose == null) pose = loadPose()
        val engine = outlines ?: OutlineEngine.create(context).also { outlines = it }
        Log.i(TAG, "Pose on ${pose!!.target.label}, outline on ${engine.target.label}")
        send { field("type", "state"); field("state", "ready"); field("on", engine.target.unit.title) }
        true
    } catch (t: Throwable) {
        Log.e(TAG, "The models could not be loaded", t)
        failed("failed")
        false
    }

    /** On the NPU when it gets the test figure right, else on the CPU. */
    private fun loadPose(): PoseEngine {
        try {
            val npu = PoseEngine.create(context, ModelSpec(ModelSize.THUNDER, Precision.INT8), ComputeTarget.Npu)
            if (runCatching { npu.selfCheck().pass }.getOrDefault(false)) return npu
            npu.close()
        } catch (t: Throwable) {
            Log.w(TAG, "Pose model not on the NPU", t)
        }
        return PoseEngine.create(context, ModelSpec(ModelSize.THUNDER, Precision.FP16), ComputeTarget.Cpu(4))
    }

    private fun tell(answer: BodyGuide.Told) {
        val part = (answer.part * 20).toInt() / 20f
        val key = "${answer.step} ${answer.hint} $part"
        if (key == told) return
        told = key
        send { field("type", "body_step"); field("step", answer.step.name.lowercase()); field("hint", answer.hint.name.lowercase()); field("part", part) }
    }

    private fun failed(state: String) = send { field("type", "state"); field("state", state); field("on", "") }

    private fun send(fields: JsonWriter.() -> Unit) {
        val json = JsonWriter()
        json.obj { json.fields() }
        onEvent(json.toString())
    }

    private fun keep(picture: Bitmap, name: String, view: String, box: FloatArray?) {
        folder.mkdirs()
        val file = File(folder, "$name-$view.jpg")
        val part = File(folder, "${file.name}.part")
        val scale = (KEPT.toFloat() / max(picture.width, picture.height)).coerceAtMost(1f)
        val small = if (scale < 1f) Bitmap.createScaledBitmap(picture, (picture.width * scale).toInt(), (picture.height * scale).toInt(), true) else picture
        part.outputStream().use { small.compress(Bitmap.CompressFormat.JPEG, 88, it) }
        part.renameTo(file)
        send {
            field("type", "body_photo")
            field("name", file.name)
            field("view", view)
            field("ratio", picture.width.toFloat() / picture.height)
            // Where the person is in it, so that two pictures can be laid over each other.
            array("box") { box?.forEach { value(it) } }
        }
    }

    private fun upright(image: ImageProxy): Bitmap {
        val frame = image.toBitmap()
        val degrees = image.imageInfo.rotationDegrees
        if (degrees == 0) return frame
        return Bitmap.createBitmap(frame, 0, 0, frame.width, frame.height, Matrix().apply { postRotate(degrees.toFloat()) }, true)
    }

    private fun decode(uri: Uri): Bitmap {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, info, _ ->
                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                val longest = max(info.size.width, info.size.height)
                if (longest > MAX_PICTURE) decoder.setTargetSize(info.size.width * MAX_PICTURE / longest, info.size.height * MAX_PICTURE / longest)
            }.copy(Bitmap.Config.ARGB_8888, false)
        }
        return context.contentResolver.openInputStream(uri).use { BitmapFactory.decodeStream(it) } ?: error("not a picture")
    }

    companion object {
        private const val TAG = "BodyCamera"
        private const val MIN_JOINTS = 10
        private const val MAX_PICTURE = 1920
        private const val KEPT = 1280
        private const val MAX_VIDEO_MS = 60_000L
        private const val VIDEO_STEP_MS = 250L

        /** Names the page may give: digits only, a time. */
        val NAME = Regex("\\d{10,16}")
        val FILE = Regex("\\d{10,16}-(front|side|back|angle)\\.jpg")
    }
}
