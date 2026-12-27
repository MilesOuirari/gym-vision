package com.gymassistant.ui

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.lifecycle.Lifecycle
import com.gymassistant.R
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.live.LiveDownload
import com.gymassistant.live.LiveSession
import com.gymassistant.live.Pack
import com.gymassistant.live.ThinkSession
import com.gymassistant.soc.SocInfo
import com.gymassistant.vision.BodyCamera
import com.gymassistant.vision.Lens
import com.gymassistant.vision.PictureModel
import com.gymassistant.vision.PlateRuler
import java.io.File
import java.util.Locale

/**
 * The app's front door: the web interface (React + Three.js, built from web/ into the app's
 * assets) in a full-screen WebView, fully offline. The camera coach ([MainActivity]) is opened
 * from it through [NativeBridge]; when the person comes back, the set they just did is handed to
 * the page through `window.onNativeSet(json)`.
 */
class WebActivity : AppCompatActivity(), NativeBridge.Host {

    private var root: FrameLayout? = null
    private var webView: WebView? = null
    private var rendererLosses = 0
    private val main = Handler(Looper.getMainLooper())

    private var pageReady = false
    private var safeTopPx = 0
    private var safeBottomPx = 0
    private var safeLeftPx = 0
    private var safeRightPx = 0

    /** The set the page has been given, as "setId/reps", so each set is handed over once. */
    private var deliveredSet: String? = null

    // The camera that names machines and meals. It lies behind the page, which is see-through meanwhile.
    private var lens: Lens? = null
    private var lensPreview: PreviewView? = null
    private var pendingLens: (() -> Unit)? = null
    private var ruler: PlateRuler? = null

    // Photos of the person's own body stay in the app's private storage; only this page can show them.
    private var body: BodyCamera? = null
    private var pickingBody: Pair<String, Float>? = null
    private val bodyFolder by lazy { File(filesDir, "body").apply { mkdirs() } }
    private val bodyPicker = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        val (name, height) = pickingBody ?: return@registerForActivityResult
        pickingBody = null
        if (uri != null) bodyCamera()?.choose(uri, name, height) else sendLens("{\"type\":\"state\",\"state\":\"cancelled\",\"on\":\"\"}")
    }
    private val cameraPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val open = pendingLens
        pendingLens = null
        if (granted) open?.invoke() else if (open != null) sendLens("{\"type\":\"state\",\"state\":\"denied\",\"on\":\"\"}")
    }
    private val picturePicker = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) lens?.choose(uri)
    }

    // The guided workout: its voice, its ears and its language model.
    private val voice by lazy { CoachVoice(applicationContext) { sendCoach("{\"type\":\"spoke\"}") } }
    private val ears by lazy { CoachEars(this, ::sendCoach) }
    private val mind by lazy { CoachMind(applicationContext, ::sendCoach) }
    private var live: LiveSession? = null
    private var pendingLive: String? = null
    private var thinking: ThinkSession? = null
    private var pendingEars: String? = null
    private val microphonePermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val language = pendingEars
        pendingEars = null
        val instructions = pendingLive
        pendingLive = null
        if (instructions != null) if (granted) startLive(instructions) else sendLive("{\"type\":\"live_failed\",\"what\":\"denied\"}")
        if (language != null) if (granted) ears.listen(language) else sendCoach(CoachEars.micJson("denied"))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // Light icons on the dark interface, whatever the system theme.
        enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))
        super.onCreate(savedInstanceState)
        deliveredSet = savedInstanceState?.getString(STATE_DELIVERED)
        window.setBackgroundDrawableResource(R.color.bg)

        val root = FrameLayout(this).apply { setBackgroundColor(ContextCompat.getColor(context, R.color.bg)) }
        this.root = root
        setContentView(root)

        if (!hasInterface()) {
            Log.e(TAG, "assets/$WEB_DIR/index.html is missing")
            showMessage(R.string.web_missing)
            return
        }

        // Edge to edge: the page draws under the system bars and keeps clear of them with CSS.
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            safeTopPx = bars.top
            safeBottomPx = bars.bottom
            safeLeftPx = bars.left
            safeRightPx = bars.right
            pushInsets()
            insets
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = goBack()
        })

        // Rotation does not recreate this screen (see the manifest), so the page loads once.
        showPage()
    }

    private fun showPage() {
        val web = createWebView()
        webView = web
        pageReady = false
        root?.addView(web, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        web.loadUrl(startUrl())
    }

    /** The page's renderer died (out of memory, or a crash): rebuild it rather than take the app down. */
    private fun onRendererGone(view: WebView, crashed: Boolean) {
        Log.e(TAG, "The page's renderer ${if (crashed) "crashed" else "was killed"}")
        if (view !== webView) return
        root?.removeView(view)
        view.destroy()
        webView = null
        pageReady = false
        closeLens()
        closeBody()
        closeRuler()
        closeEars()
        hush()
        closeCoachModel()
        closeLive()
        closeMind()
        keepAwake(false)
        rendererLosses++
        if (rendererLosses <= MAX_RENDERER_RESTARTS) showPage() else showMessage(R.string.web_crashed)
    }

    private fun showMessage(textId: Int) {
        root?.addView(message(textId), FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
        ruler?.onResume()
        deliverSet()
    }

    override fun onPause() {
        // Nobody is listened to, or talked to, with the app out of sight.
        ears.close()
        voice.hush()
        closeLive()
        closeMind()
        ruler?.onPause()
        webView?.onPause()
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString(STATE_DELIVERED, deliveredSet)
    }

    override fun onDestroy() {
        voice.close()
        ears.close()
        mind.shut()
        closeLive()
        closeMind()
        if (LiveDownload.listener === liveNews) LiveDownload.listener = null
        lens?.shut()
        lens = null
        body?.shut()
        body = null
        ruler?.close()
        ruler = null
        webView?.let {
            it.removeJavascriptInterface(NativeBridge.NAME)
            it.destroy()
        }
        webView = null
        super.onDestroy()
    }

    // --- WebView ------------------------------------------------------------------------------

    @SuppressLint("SetJavaScriptEnabled")
    private fun createWebView(): WebView {
        if (isDebuggable()) WebView.setWebContentsDebuggingEnabled(true)

        val assets = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/body/", WebViewAssetLoader.InternalStoragePathHandler(this, bodyFolder))
            .build()

        return WebView(this).apply {
            // No white flash while the page loads.
            setBackgroundColor(ContextCompat.getColor(context, R.color.bg))
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                // The interface is packed in the app and must work without a network.
                blockNetworkLoads = true
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                mediaPlaybackRequiresUserGesture = false
                cacheMode = WebSettings.LOAD_NO_CACHE
                setSupportMultipleWindows(false)
                javaScriptCanOpenWindowsAutomatically = false
            }

            addJavascriptInterface(NativeBridge(this@WebActivity), NativeBridge.NAME)

            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    if (isAppOrigin(request.url)) return assets.shouldInterceptRequest(request.url)
                    Log.w(TAG, "Blocked ${request.url}")
                    return WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", emptyMap(), null)
                }

                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    // Only the bundled interface is ever shown; anything else is not loaded.
                    if (isAppOrigin(request.url)) return false
                    Log.w(TAG, "Navigation to ${request.url} refused")
                    return true
                }

                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    onRendererGone(view, detail.didCrash())
                    return true
                }

                override fun onPageFinished(view: WebView, url: String) {
                    super.onPageFinished(view, url)
                    Log.i(TAG, "Page loaded: $url")
                    pageReady = true
                    pushInsets()
                    deliverSet()
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                    val line = "${message.message()} (${message.sourceId().substringAfterLast('/')}:${message.lineNumber()})"
                    when (message.messageLevel()) {
                        ConsoleMessage.MessageLevel.ERROR -> Log.e(WEB_TAG, line)
                        ConsoleMessage.MessageLevel.WARNING -> Log.w(WEB_TAG, line)
                        ConsoleMessage.MessageLevel.DEBUG, ConsoleMessage.MessageLevel.TIP -> Log.d(WEB_TAG, line)
                        else -> Log.i(WEB_TAG, line)
                    }
                    return true
                }
            }
        }
    }

    private fun startUrl(): String {
        // Debug builds can open another bundled page, e.g. the bridge test in src/debug/assets.
        val page = intent.getStringExtra(EXTRA_PAGE)
        if (page != null && isDebuggable() && page.matches(Regex("[A-Za-z0-9_\\-/]+\\.html(#[A-Za-z0-9_\\-]*)?")) && !page.contains("..")) {
            return "$ORIGIN/assets/$page"
        }
        return START_URL
    }

    private fun goBack() {
        val web = webView
        if (web == null || !pageReady) {
            finish()
            return
        }
        // The page's own history (screens of the interface) goes first.
        web.evaluateJavascript("(function(){try{return !!(window.onNativeBack&&window.onNativeBack())}catch(e){return false}})()") { result ->
            if (result == "true") return@evaluateJavascript
            if (web.canGoBack()) web.goBack() else finish()
        }
    }

    /** --safe-top / --safe-bottom (and left / right) in CSS pixels on the document element. */
    private fun pushInsets() {
        val web = webView ?: return
        if (!pageReady) return
        val density = resources.displayMetrics.density
        fun css(px: Int) = String.format(Locale.US, "%.1fpx", px / density)
        web.evaluateJavascript(
            "(function(){var s=document.documentElement.style;" +
                "s.setProperty('--safe-top','${css(safeTopPx)}');" +
                "s.setProperty('--safe-bottom','${css(safeBottomPx)}');" +
                "s.setProperty('--safe-left','${css(safeLeftPx)}');" +
                "s.setProperty('--safe-right','${css(safeRightPx)}');})()",
            null,
        )
    }

    /** Hands the page a set it has not been given yet, if it is listening for one. */
    private fun deliverSet() {
        val web = webView ?: return
        if (!pageReady || WorkoutLog.reps.isEmpty()) return
        val key = "${WorkoutLog.setId}/${WorkoutLog.reps.size}/${WorkoutLog.spot?.failed == true}"
        if (key == deliveredSet) return
        val json = SetRecordJson.ofWorkoutLog()
        val script = "(function(){if(typeof window.onNativeSet!=='function')return false;" +
            "window.onNativeSet(${SetRecordJson.quote(json)});return true})()"
        web.evaluateJavascript(script) { result ->
            if (result == "true") {
                deliveredSet = key
                Log.i(TAG, "Set $key delivered to the page (${json.length} chars)")
            } else {
                // The page can still read it with GymNative.lastSet(); try again on the next resume.
                Log.i(TAG, "The page has no onNativeSet yet; set $key not delivered")
            }
        }
    }

    private fun isAppOrigin(url: Uri): Boolean = url.scheme == "https" && url.host == HOST

    private fun hasInterface(): Boolean = try {
        assets.open("$WEB_DIR/index.html").close()
        true
    } catch (e: java.io.IOException) {
        false
    }

    private fun message(textId: Int) = TextView(this).apply {
        setText(textId)
        setTextColor(ContextCompat.getColor(context, R.color.text_primary))
        textSize = 16f
        gravity = Gravity.CENTER
        val pad = (32 * resources.displayMetrics.density).toInt()
        setPadding(pad, pad, pad, pad)
    }

    private fun isDebuggable() = (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0

    // --- NativeBridge.Host --------------------------------------------------------------------

    override fun onMain(block: Runnable) {
        if (Looper.myLooper() == Looper.getMainLooper()) block.run() else main.post(block)
    }

    override fun deviceModel(): String = SocInfo.deviceName

    override fun chipset(): String = SocInfo.socDescription

    override fun appVersion(): String = try {
        packageManager.getPackageInfo(packageName, 0).versionName ?: ""
    } catch (e: Exception) {
        ""
    }

    override fun openCoach(exercise: ExerciseType, language: String, spot: String) {
        if (isFinishing || isDestroyed) return
        CoachLanguage.set(this, language)
        startActivity(Intent(this, MainActivity::class.java).putExtra(MainActivity.EXTRA_EXERCISE, exercise.name).putExtra(MainActivity.EXTRA_SPOT, spot))
    }

    override fun openProcessorTest() {
        if (isFinishing || isDestroyed) return
        startActivity(Intent(this, BenchmarkActivity::class.java))
    }

    override fun speak(text: String, language: String, now: Boolean) = voice.say(text, language, now)

    override fun hush() = voice.hush()

    override fun keepAwake(on: Boolean) {
        if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    override fun hasCoachModel(): Boolean = mind.isPossible()

    override fun openCoachModel() = mind.open()

    override fun askCoachModel(id: Int, prompt: String) = mind.ask(id, prompt)

    override fun closeCoachModel() = mind.close()

    override fun ears(): String = ears.how()

    /** Listens for one sentence; the microphone is asked for the first time this is wanted. */
    override fun openEars(language: String) {
        if (isFinishing || isDestroyed) return
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            ears.listen(language)
        } else {
            pendingEars = language
            microphonePermission.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    override fun closeEars() {
        pendingEars = null
        ears.close()
    }

    // --- The live voice -------------------------------------------------------------------------

    private val liveNews: (Pack, String) -> Unit = { pack, json -> if (pack == Pack.VOICE) sendLive(json) else sendThink(json) }

    override fun liveFiles(): String {
        LiveDownload.listener = liveNews
        return LiveDownload.state(applicationContext, Pack.VOICE)
    }

    override fun fetchLive(title: String) {
        LiveDownload.listener = liveNews
        LiveDownload.start(this, Pack.VOICE, title)
    }

    override fun pauseLive() = LiveDownload.pause(this, Pack.VOICE)

    override fun deleteLive() { closeLive(); LiveDownload.delete(this, Pack.VOICE) }

    /** Starts a spoken conversation; the microphone is asked for the first time this is wanted. */
    override fun openLive(instructions: String) {
        if (isFinishing || isDestroyed) return
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            startLive(instructions)
        } else {
            pendingLive = instructions
            microphonePermission.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    private fun startLive(instructions: String) {
        closeLive()
        // Both at once would not fit into the memory of many phones.
        closeMind()
        ears.close()
        voice.hush()
        val files = Pack.VOICE.files(this)
        if (!files.ready) { sendLive("{\"type\":\"live_failed\",\"what\":\"files\"}"); return }
        live = LiveSession(applicationContext, files, instructions, ::sendLive)
    }

    override fun replyLive(turn: Int, note: String) { live?.reply(turn, note) }
    override fun sayLive(turn: Int, text: String) { live?.say(turn, text) }
    override fun skipLive(turn: Int) { live?.skip(turn) }
    override fun tapLive() { live?.tap() }
    override fun closeLive() { pendingLive = null; live?.close(); live = null }

    /** Any thread. [json] is a LiveEvent of the page's contract. */
    private fun sendLive(json: String) = onMain {
        webView?.evaluateJavascript("window.onNativeLive&&window.onNativeLive(${SetRecordJson.quote(json)})", null)
    }

    // --- The bigger language model --------------------------------------------------------------

    override fun mindFiles(): String {
        LiveDownload.listener = liveNews
        return LiveDownload.state(applicationContext, Pack.MIND)
    }

    override fun fetchMind(title: String) {
        LiveDownload.listener = liveNews
        LiveDownload.start(this, Pack.MIND, title)
    }

    override fun pauseMind() = LiveDownload.pause(this, Pack.MIND)

    override fun deleteMind() { closeMind(); LiveDownload.delete(this, Pack.MIND) }

    override fun openMind(lessons: List<List<String>>) {
        if (isFinishing || isDestroyed || !lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) return
        // Without telling the page: it only cares about the one it asks for.
        thinking?.close()
        thinking = null
        closeLive()
        val files = Pack.MIND.files(this)
        if (!files.ready) { sendThink(ThinkSession.stateJson("failed", 0f)); return }
        thinking = ThinkSession(this, files, lessons, ::sendThink)
    }

    override fun askMind(id: Int, slot: Int, text: String, grammar: String, most: Int) { thinking?.ask(id, slot, text, grammar, most) }
    override fun stopMind() { thinking?.stop() }

    override fun closeMind() {
        val open = thinking ?: return
        thinking = null
        open.close()
        sendThink(ThinkSession.stateJson("closed", 0f))
    }

    /** Any thread. [json] is a ThinkEvent of the page's contract. */
    private fun sendThink(json: String) = onMain {
        webView?.evaluateJavascript("window.onNativeThink&&window.onNativeThink(${SetRecordJson.quote(json)})", null)
    }

    override fun haptic(kind: NativeBridge.Haptic) {
        val view = webView ?: return
        val constant = when (kind) {
            NativeBridge.Haptic.TICK -> HapticFeedbackConstants.CLOCK_TICK
            NativeBridge.Haptic.SUCCESS ->
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.VIRTUAL_KEY
            NativeBridge.Haptic.WARNING ->
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.REJECT else HapticFeedbackConstants.LONG_PRESS
        }
        view.performHapticFeedback(constant)
    }

    override fun hasLens(): Boolean = PictureModel.isIncluded(this) && packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)

    override fun openLens(mode: Lens.Mode, x: Float, y: Float, size: Float) {
        withCamera { showLens(mode, guide(x, y, size)) }
    }

    /** Runs [open] now, or once the person has allowed the camera. */
    private fun withCamera(open: () -> Unit) {
        if (isFinishing || isDestroyed) return
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            open()
        } else {
            pendingLens = open
            cameraPermission.launch(Manifest.permission.CAMERA)
        }
    }

    private fun showLens(mode: Lens.Mode, guide: Lens.Guide) {
        val view = cameraView() ?: return
        view.scaleType = PreviewView.ScaleType.FILL_CENTER
        view.visibility = View.VISIBLE
        webView?.setBackgroundColor(Color.TRANSPARENT)
        val lens = lens ?: Lens(applicationContext, this, view, ::sendLens).also { lens = it }
        // The view has its size only after the next layout.
        view.post { if (view.visibility == View.VISIBLE) lens.open(mode, guide) }
    }

    private fun cameraView(): PreviewView? {
        val root = root ?: return null
        return lensPreview ?: PreviewView(this).also {
            // A texture, not a surface of its own, so that it can lie under the see-through page.
            it.implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            it.scaleType = PreviewView.ScaleType.FILL_CENTER
            root.addView(it, 0, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
            lensPreview = it
        }
    }

    private fun bodyCamera(): BodyCamera? {
        val view = cameraView() ?: return null
        return body ?: BodyCamera(applicationContext, this, view, bodyFolder, ::sendLens).also { body = it }
    }

    override fun hasBodyCamera(): Boolean = packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)

    override fun openBody(name: String, heightCm: Float, front: Boolean) = withCamera {
        val body = bodyCamera() ?: return@withCamera
        val view = lensPreview ?: return@withCamera
        // All the camera sees, at the top: one has to see one's own feet in it.
        view.scaleType = PreviewView.ScaleType.FIT_START
        view.visibility = View.VISIBLE
        webView?.setBackgroundColor(Color.TRANSPARENT)
        view.post { if (view.visibility == View.VISIBLE) body.open(name, heightCm, front) }
    }

    override fun pickBody(name: String, heightCm: Float) {
        if (isFinishing || isDestroyed) return
        pickingBody = name to heightCm
        bodyPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo))
    }

    override fun closeBody() {
        pendingLens = null
        body?.close()
        lensPreview?.visibility = View.GONE
        webView?.setBackgroundColor(ContextCompat.getColor(this, R.color.bg))
    }

    override fun deleteBody(file: String) {
        val gone = if (file.isEmpty()) bodyFolder.listFiles().orEmpty().toList() else listOf(File(bodyFolder, file))
        gone.forEach { if (!it.delete()) Log.w(TAG, "Could not delete ${it.name}") }
    }

    override fun shootLens(plateCm: Float, x: Float, y: Float, size: Float) {
        lens?.shoot(plateCm, guide(x, y, size))
    }

    override fun pickLensPicture() {
        if (isFinishing || isDestroyed) return
        picturePicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
    }

    override fun measureLens(plateCm: Float, left: Float, top: Float, size: Float) {
        lens?.measure(plateCm, left, top, size)
    }

    override fun closeLens() {
        pendingLens = null
        lens?.close()
        lensPreview?.visibility = View.GONE
        webView?.setBackgroundColor(ContextCompat.getColor(this, R.color.bg))
    }

    override fun hasRuler(): Boolean = PlateRuler.isPossible(this)

    override fun openRuler(x: Float, y: Float, size: Float, rimCm: Float) = withCamera {
        val root = root ?: return@withCamera
        val ruler = ruler ?: PlateRuler(this, ::sendLens).also {
            root.addView(it.view, 0, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
            ruler = it
        }
        webView?.setBackgroundColor(Color.TRANSPARENT)
        ruler.open(guide(x, y, size), rimCm)
    }

    override fun closeRuler() {
        pendingLens = null
        ruler?.close()
        webView?.setBackgroundColor(ContextCompat.getColor(this, R.color.bg))
    }

    override fun openLink(link: NativeBridge.Link) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link.url)))
        } catch (e: ActivityNotFoundException) {
            Log.w(TAG, "Nothing on this phone opens ${link.url}")
        }
    }

    private fun guide(x: Float, y: Float, size: Float): Lens.Guide {
        val density = resources.displayMetrics.density
        return Lens.Guide(x * density, y * density, size * density)
    }

    /** Any thread. [json] is a LensEvent of the page's contract. */
    private fun sendLens(json: String) = onMain {
        webView?.evaluateJavascript("window.onNativeLens&&window.onNativeLens(${SetRecordJson.quote(json)})", null)
    }

    /** Any thread. [json] is a CoachEvent of the page's contract. */
    private fun sendCoach(json: String) = onMain {
        webView?.evaluateJavascript("window.onNativeCoach&&window.onNativeCoach(${SetRecordJson.quote(json)})", null)
    }

    companion object {
        /** Debug builds only: another page under assets/ to open instead of the interface. */
        const val EXTRA_PAGE = "com.gymassistant.WEB_PAGE"

        private const val TAG = "WebActivity"
        private const val WEB_TAG = "GymWeb"
        private const val HOST = WebViewAssetLoader.DEFAULT_DOMAIN
        private const val ORIGIN = "https://$HOST"
        private const val WEB_DIR = "web"
        private const val START_URL = "$ORIGIN/assets/$WEB_DIR/index.html"
        private const val STATE_DELIVERED = "deliveredSet"
        private const val MAX_RENDERER_RESTARTS = 2
    }
}
