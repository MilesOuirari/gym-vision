package com.gymassistant.vision

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.util.Base64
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
import com.gymassistant.pose.CropRegion
import com.gymassistant.ui.JsonWriter
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors
import kotlin.math.max

/**
 * The camera behind the web interface: names the machine in the guide while it runs, and
 * estimates a meal from one picture. Results go to the page as JSON (LensEvent in
 * web/src/contracts/bridge.ts).
 *
 * [open], [close] and [shut] are called on the main thread; the models live on [worker].
 */
class Lens(
    private val context: Context,
    private val owner: LifecycleOwner,
    private val preview: PreviewView,
    private val onEvent: (String) -> Unit,
) {
    /** PICTURE only takes or chooses one and shows it to the page; no model is needed. */
    enum class Mode { MACHINE, MEAL, PICTURE }

    /** The square guide on the screen, in pixels of the view. */
    data class Guide(val x: Float, val y: Float, val size: Float)

    private val worker = Executors.newSingleThreadExecutor { Thread(it, "lens") }
    private var provider: ProcessCameraProvider? = null

    @Volatile private var mode: Mode? = null
    @Volatile private var guide: Guide? = null
    @Volatile private var viewWidth = 0
    @Volatile private var viewHeight = 0

    /** Set to take the next camera frame as the picture of the meal. */
    @Volatile private var shootPlateCm: Float? = null

    // Everything below is used on the worker only.
    private var model: PictureModel? = null
    private val machines by lazy { bank("machines") }
    private val foods by lazy { bank("foods") }
    private val meals by lazy { context.assets.open("lens/meal.bin").use(MealModel::read) }
    private var steady: FloatArray? = null
    private var nextLookMs = 0L
    private var picture: Bitmap? = null

    // --- Main thread --------------------------------------------------------------------------

    fun open(mode: Mode, guide: Guide) {
        this.mode = mode
        this.guide = guide
        shootPlateCm = null
        viewWidth = preview.width
        viewHeight = preview.height
        state("loading")
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            if (this.mode == null) return@addListener
            try {
                provider = future.get().also(::bind)
            } catch (e: Exception) {
                Log.e(TAG, "The camera could not be started", e)
                state("failed")
            }
        }, ContextCompat.getMainExecutor(context))
        worker.execute { steady = null; if (mode == Mode.PICTURE) state("ready") else ready() }
    }

    fun shoot(plateCm: Float, guide: Guide) {
        this.guide = guide
        shootPlateCm = plateCm
    }

    /** Stops the camera; the model stays loaded for next time until [shut]. */
    fun close() {
        mode = null
        shootPlateCm = null
        provider?.unbindAll()
        provider = null
    }

    fun shut() {
        close()
        worker.execute {
            model?.close()
            model = null
        }
        worker.shutdown()
    }

    /** Reads a picture the person chose and shows it to the page. */
    fun choose(uri: Uri) = worker.execute {
        try {
            val chosen = decode(uri)
            picture = chosen
            send { field("type", "photo"); field("photo", dataUrl(chosen, shownSize())); field("chosen", true) }
        } catch (e: Exception) {
            Log.e(TAG, "The picture could not be read", e)
            state("unreadable")
        }
    }

    /** Estimates the last picture. [left], [top] and [size] are the plate's square, as shares of the picture's width. */
    fun measure(plateCm: Float, left: Float, top: Float, size: Float) = worker.execute {
        val shown = picture ?: return@execute
        guarded { estimate(shown, CropRegion(left * shown.width, top * shown.width, size * shown.width), plateCm) }
    }

    @Suppress("DEPRECATION")
    private fun bind(provider: ProcessCameraProvider) {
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
        analysis.setAnalyzer(worker, ::onFrame)
        provider.unbindAll()
        provider.bindToLifecycle(owner, CameraSelector.DEFAULT_BACK_CAMERA, shown, analysis)
    }

    // --- Worker -------------------------------------------------------------------------------

    private fun onFrame(image: ImageProxy) = image.use {
        val mode = mode ?: return
        val guide = guide ?: return
        val now = SystemClock.elapsedRealtime()
        val plate = shootPlateCm
        if (plate == null && (mode != Mode.MACHINE || now < nextLookMs)) return
        guarded {
            val upright = upright(image)
            val region = LensGeometry.toPicture(guide.x, guide.y, guide.size, viewWidth, viewHeight, upright.width, upright.height)
            if (plate != null) {
                shootPlateCm = null
                picture = upright
                send {
                    field("type", "photo")
                    field("photo", dataUrl(upright, shownSize()))
                    field("chosen", false)
                }
                if (mode == Mode.MEAL) estimate(upright, region, plate)
            } else {
                look(upright, region)
                // A few looks a second are plenty, and keep the phone cool.
                nextLookMs = SystemClock.elapsedRealtime() + LOOK_PAUSE_MS
            }
        }
    }

    private fun look(frame: Bitmap, region: CropRegion) {
        val model = ready() ?: return
        val (square, whole) = square(frame, region, 448)
        val seen = model.embed(square, whole)
        // Following the last looks keeps the name from flickering.
        val last = steady
        if (last != null) for (i in seen.indices) seen[i] = last[i] * STEADINESS + seen[i] * (1 - STEADINESS)
        steady = seen
        if (mode != Mode.MACHINE) return
        val matches = machines.rank(listOf(seen))
        send {
            field("type", "machines")
            field("known", matches.first().label.listed)
            field("sure", matches.first().confidence >= LabelBank.SURE)
            matches(matches, 4)
            field("ms", model.lastMs)
        }
    }

    private fun estimate(shown: Bitmap, guide: CropRegion, plateCm: Float) {
        val model = ready() ?: return
        val start = SystemClock.elapsedRealtime()
        val plate = PictureModel.plate(shown, guide, plateCm)
        // Seen twice, the second time mirrored; the mean is steadier than either.
        val passes = listOf(false, true).map { mirrored -> plate.map { model.embed(it, PictureModel.WHOLE, mirrored) } }
        val meal = passes.map(meals::estimate).let { (a, b) -> a.meanWith(b) }
        val matches = foods.rank(passes.flatten(), anywhere = true)
        send {
            field("type", "meal")
            // All the unlisted names together: a nearly empty plate is still a meal.
            field("known", matches.filterNot { it.label.listed }.sumOf { it.confidence.toDouble() } < NOT_FOOD)
            field("grams", meal.grams)
            field("kcal", meal.kcal)
            field("protein", meal.protein)
            field("carbs", meal.carbs)
            field("fat", meal.fat)
            matches(matches, 8)
            field("ms", (SystemClock.elapsedRealtime() - start).toFloat())
        }
    }

    /** The model, loaded if need be; null after telling the page that it cannot be. */
    private fun ready(): PictureModel? {
        model?.let {
            state("ready", it.target.unit.title)
            return it
        }
        return try {
            PictureModel.load(context).also {
                model = it
                Log.i(TAG, "Picture model on ${it.target.label}")
                state("ready", it.target.unit.title)
            }
        } catch (t: Throwable) {
            Log.e(TAG, "The picture model could not be loaded", t)
            state("failed")
            null
        }
    }

    private fun shownSize() = if (mode == Mode.PICTURE) MEASURED_PICTURE else SHOWN_PICTURE

    private inline fun guarded(block: () -> Unit) {
        try {
            block()
        } catch (t: Throwable) {
            Log.e(TAG, "Looking at the picture failed", t)
            state("failed")
        }
    }

    private var lastState = ""

    private fun state(name: String, unit: String = "") {
        val key = name + unit
        if (key == lastState && name == "ready") return
        lastState = key
        send { field("type", "state"); field("state", name); field("on", unit) }
    }

    private fun send(fields: JsonWriter.() -> Unit) {
        val json = JsonWriter()
        json.obj { json.fields() }
        onEvent(json.toString())
    }

    private fun JsonWriter.matches(all: List<Match>, count: Int) {
        array("matches") {
            for (match in all.filter { it.label.listed }.take(count)) obj {
                field("id", match.label.id)
                field("confidence", match.confidence)
            }
        }
    }

    private fun bank(name: String): LabelBank =
        context.assets.open("lens/$name.txt").use { ids -> context.assets.open("lens/$name.bin").use { LabelBank.read(ids, it) } }

    private fun decode(uri: Uri): Bitmap {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, info, _ ->
                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                val longest = max(info.size.width, info.size.height)
                if (longest > MAX_PICTURE) decoder.setTargetSize(info.size.width * MAX_PICTURE / longest, info.size.height * MAX_PICTURE / longest)
            }.copy(Bitmap.Config.ARGB_8888, false)
        }
        val full = context.contentResolver.openInputStream(uri).use { BitmapFactory.decodeStream(it) } ?: error("not a picture")
        val scale = (MAX_PICTURE.toFloat() / max(full.width, full.height)).coerceAtMost(1f)
        return Bitmap.createScaledBitmap(full, (full.width * scale).toInt(), (full.height * scale).toInt(), true)
    }

    companion object {
        private const val TAG = "Lens"
        private const val LOOK_PAUSE_MS = 120L
        private const val STEADINESS = 0.6f

        /** On weighed meals 3 in 100 were wrongly doubted with this, and 97 of 100 pictures of other things caught. */
        private const val NOT_FOOD = 0.6
        private const val MAX_PICTURE = 1600
        private const val SHOWN_PICTURE = 900

        /** A card on a plate is zoomed into and measured on the page. */
        private const val MEASURED_PICTURE = 1600

        private fun upright(image: ImageProxy): Bitmap {
            val frame = image.toBitmap()
            val degrees = image.imageInfo.rotationDegrees
            if (degrees == 0) return frame
            return Bitmap.createBitmap(frame, 0, 0, frame.width, frame.height, Matrix().apply { postRotate(degrees.toFloat()) }, true)
        }

        /** Halves the picture until [region] is less than twice [size] wide, so that shrinking it further skips no pixels. */
        internal fun square(picture: Bitmap, region: CropRegion, size: Int): Pair<Bitmap, CropRegion> {
            var from = picture
            var at = region
            while (at.size >= 2f * size) {
                from = Bitmap.createScaledBitmap(from, max(1, from.width / 2), max(1, from.height / 2), true)
                at = CropRegion(at.left / 2f, at.top / 2f, at.size / 2f)
            }
            val square = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            PictureModel.draw(from, at, square)
            return square to CropRegion(0f, 0f, size.toFloat())
        }

        private fun dataUrl(picture: Bitmap, longest: Int): String {
            val scale = (longest.toFloat() / max(picture.width, picture.height)).coerceAtMost(1f)
            val small = Bitmap.createScaledBitmap(picture, (picture.width * scale).toInt(), (picture.height * scale).toInt(), true)
            val bytes = ByteArrayOutputStream()
            small.compress(Bitmap.CompressFormat.JPEG, 82, bytes)
            return "data:image/jpeg;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
        }
    }
}
