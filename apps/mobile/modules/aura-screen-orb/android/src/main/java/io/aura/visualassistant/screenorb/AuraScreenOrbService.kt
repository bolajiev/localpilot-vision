package io.aura.visualassistant.screenorb

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.graphics.drawable.Icon
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.DisplayMetrics
import android.view.Gravity
import android.view.WindowManager
import android.widget.Toast
import java.io.File
import java.io.FileOutputStream
import kotlin.math.max

/**
 * Foreground service hosting the floating scan orb and a single long-lived
 * MediaProjection session. The user consents once when turning the orb on; each
 * tap captures one frame of the current screen, saves it to the app cache and
 * brings LocalPilot Vision forward to analyse it locally.
 */
class AuraScreenOrbService : Service() {
  private data class ScreenSize(val width: Int, val height: Int)

  private class CaptureRequest(val reader: ImageReader)

  private val mainHandler = Handler(Looper.getMainLooper())
  private var captureThread: HandlerThread? = null
  private var captureHandler: Handler? = null

  private var windowManager: WindowManager? = null
  private var projectionManager: MediaProjectionManager? = null
  private var projection: MediaProjection? = null
  private var virtualDisplay: VirtualDisplay? = null
  private var imageReader: ImageReader? = null

  private var orbView: OrbOverlayView? = null
  private var orbParams: WindowManager.LayoutParams? = null
  private var orbAttached = false
  private var resultOverlayView: ResultOverlayView? = null

  private var foregroundStarted = false
  private var stopping = false
  private var captureInFlight = false
  private var activeCapture: CaptureRequest? = null
  private var captureTimeout: Runnable? = null

  private val projectionCallback = object : MediaProjection.Callback() {
    override fun onStop() {
      mainHandler.post {
        if (stopping) return@post
        ScreenOrbRuntime.scanning = false
        stopSelf()
      }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
    windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
    projectionManager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
    val thread = HandlerThread("AuraScreenOrbCapture").apply { start() }
    captureThread = thread
    captureHandler = Handler(thread.looper)
    createNotificationChannel()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      ScreenOrbRuntime.scanning = false
      stopSelf()
      return START_NOT_STICKY
    }
    if (stopping) return START_NOT_STICKY

    if (projection != null) {
      ScreenOrbRuntime.notifyStartResult(null)
      return START_NOT_STICKY
    }

    try {
      startOrbForeground()
    } catch (error: Throwable) {
      failStart("Screen orb could not start. Try again.")
      return START_NOT_STICKY
    }

    @Suppress("DEPRECATION")
    val resultData = intent?.getParcelableExtra<Intent>(EXTRA_RESULT_DATA)
    val resultCode = intent?.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
      ?: Activity.RESULT_CANCELED
    if (resultCode != Activity.RESULT_OK || resultData == null) {
      failStart("Screen capture permission was not granted.")
      return START_NOT_STICKY
    }

    return try {
      setupProjection(resultCode, resultData)
      START_NOT_STICKY
    } catch (error: Throwable) {
      failStart("Screen orb could not start. Check screen capture permission and try again.")
      START_NOT_STICKY
    }
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    if (stopping) return
    clampOrbToScreen()
    resizeProjectionIfNeeded()
  }

  override fun onDestroy() {
    stopping = true
    dismissResultOverlay(sync = false)
    detachOrb()
    activeCapture?.let { request ->
      try {
        request.reader.setOnImageAvailableListener(null, null)
      } catch (_: Throwable) {
        // Ignore cleanup races while tearing down.
      }
    }
    activeCapture = null
    captureTimeout?.let { captureHandler?.removeCallbacks(it) }
    captureTimeout = null
    try {
      imageReader?.setOnImageAvailableListener(null, null)
      imageReader?.close()
    } catch (_: Throwable) {
      // Best-effort cleanup.
    }
    imageReader = null
    try {
      virtualDisplay?.release()
    } catch (_: Throwable) {
      // Best-effort cleanup.
    }
    virtualDisplay = null
    projection?.let { activeProjection ->
      try {
        activeProjection.unregisterCallback(projectionCallback)
      } catch (_: Throwable) {
        // Callback may already be detached.
      }
      try {
        activeProjection.stop()
      } catch (_: Throwable) {
        // Projection may already be stopped by the system.
      }
    }
    projection = null
    captureThread?.quitSafely()
    captureThread = null
    captureHandler = null
    ScreenOrbRuntime.orbActive = false
    ScreenOrbRuntime.projectionActive = false
    ScreenOrbRuntime.scanning = false
    ScreenOrbRuntime.overlayVisible = false
    if (foregroundStarted) {
      try {
        stopForeground(STOP_FOREGROUND_REMOVE)
      } catch (_: Throwable) {
        // Ignore foreground state races.
      }
      foregroundStarted = false
    }
    if (instance === this) instance = null
    ScreenOrbRuntime.notifyStateChanged()
    super.onDestroy()
  }

  // --- Setup -----------------------------------------------------------------

  private fun startOrbForeground() {
    if (foregroundStarted) return
    val notification = buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
    foregroundStarted = true
  }

  private fun setupProjection(resultCode: Int, resultData: Intent) {
    val manager = projectionManager ?: error("Screen capture is not available.")
    val activeProjection = manager.getMediaProjection(resultCode, resultData)
      ?: error("Screen capture permission was not available.")
    projection = activeProjection
    activeProjection.registerCallback(projectionCallback, mainHandler)

    val screen = currentScreenSize()
    val density = resources.configuration.densityDpi
    val reader = ImageReader.newInstance(screen.width, screen.height, PixelFormat.RGBA_8888, 2)
    val display = activeProjection.createVirtualDisplay(
      "LocalPilotScreenOrb",
      screen.width,
      screen.height,
      density,
      DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
      reader.surface,
      null,
      captureHandler
    ) ?: error("Screen capture display could not be created.")
    imageReader = reader
    virtualDisplay = display

    ScreenOrbRuntime.orbActive = true
    ScreenOrbRuntime.projectionActive = true
    ScreenOrbRuntime.scanning = false
    ScreenOrbRuntime.notifyStartResult(null)
    ScreenOrbRuntime.notifyStateChanged()
    syncOrbVisibility()
  }

  private fun failStart(message: String) {
    ScreenOrbRuntime.orbActive = false
    ScreenOrbRuntime.projectionActive = false
    ScreenOrbRuntime.scanning = false
    ScreenOrbRuntime.notifyStartResult(message)
    stopSelf()
  }

  // --- Overlay orb -----------------------------------------------------------

  private fun syncOrbVisibility() {
    if (stopping || projection == null) {
      detachOrb()
      return
    }
    val shouldShow = ScreenOrbRuntime.orbActive &&
      !ScreenOrbRuntime.appInForeground &&
      !ScreenOrbRuntime.scanning &&
      !ScreenOrbRuntime.overlayVisible &&
      resultOverlayView == null
    if (shouldShow) attachOrb() else detachOrb()
  }

  private fun attachOrb() {
    if (orbAttached) return
    if (!Settings.canDrawOverlays(this)) return
    val manager = windowManager ?: return
    val view = OrbOverlayView(
      context = this,
      onTap = { onOrbTapped() },
      onDrag = { dx, dy -> moveOrb(dx, dy) },
      onMoveEnd = { persistOrbPosition() }
    )
    val size = dp(ORB_VIEW_DP)
    val screen = currentScreenSize()
    val prefs = ScreenOrbRuntime.prefs(this)
    val defaultX = screen.width - size - dp(12)
    val defaultY = (screen.height * 0.62f).toInt() - size / 2
    val params = WindowManager.LayoutParams(
      size,
      size,
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
      } else {
        @Suppress("DEPRECATION")
        WindowManager.LayoutParams.TYPE_PHONE
      },
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = prefs.getInt(ScreenOrbRuntime.KEY_ORB_X, defaultX)
        .coerceIn(0, max(0, screen.width - size))
      y = prefs.getInt(ScreenOrbRuntime.KEY_ORB_Y, defaultY)
        .coerceIn(0, max(0, screen.height - size))
    }
    try {
      manager.addView(view, params)
      orbView = view
      orbParams = params
      orbAttached = true
    } catch (_: Throwable) {
      orbView = null
      orbParams = null
      orbAttached = false
    }
  }

  private fun detachOrb() {
    val view = orbView
    if (view != null && orbAttached) {
      try {
        windowManager?.removeView(view)
      } catch (_: Throwable) {
        // The window may already be detached after a permission change.
      }
    }
    orbAttached = false
    orbView = null
    orbParams = null
  }

  private fun moveOrb(dx: Float, dy: Float) {
    val view = orbView ?: return
    val params = orbParams ?: return
    val screen = currentScreenSize()
    params.x = (params.x + dx.toInt()).coerceIn(0, max(0, screen.width - params.width))
    params.y = (params.y + dy.toInt()).coerceIn(0, max(0, screen.height - params.height))
    try {
      windowManager?.updateViewLayout(view, params)
    } catch (_: Throwable) {
      // Ignore a layout race while the view is being detached.
    }
  }

  private fun persistOrbPosition() {
    val params = orbParams ?: return
    ScreenOrbRuntime.prefs(this).edit()
      .putInt(ScreenOrbRuntime.KEY_ORB_X, params.x)
      .putInt(ScreenOrbRuntime.KEY_ORB_Y, params.y)
      .apply()
  }

  private fun clampOrbToScreen() {
    val view = orbView ?: return
    val params = orbParams ?: return
    val screen = currentScreenSize()
    var changed = false
    val maxX = max(0, screen.width - params.width)
    val maxY = max(0, screen.height - params.height)
    if (params.x > maxX) {
      params.x = maxX
      changed = true
    }
    if (params.y > maxY) {
      params.y = maxY
      changed = true
    }
    if (changed) {
      try {
        windowManager?.updateViewLayout(view, params)
      } catch (_: Throwable) {
        // Ignore a layout race while rotating.
      }
    }
  }

  // --- Capture ---------------------------------------------------------------

  private fun onOrbTapped() {
    if (stopping || captureInFlight || ScreenOrbRuntime.scanning || ScreenOrbRuntime.overlayVisible) return
    val reader = imageReader
    if (reader == null || !ScreenOrbRuntime.projectionActive) {
      finishCaptureError("Screen capture is not ready. Turn the orb off and on again.")
      return
    }
    captureInFlight = true
    ScreenOrbRuntime.scanning = true
    // Remove the orb window before grabbing a frame so it never ends up in the
    // screenshot; the compositor renders the uncovered screen on the next frame.
    detachOrb()
    val hiddenAtNanos = System.nanoTime()
    mainHandler.postDelayed({
      if (stopping) return@postDelayed
      captureHandler?.post { beginCapture(reader, hiddenAtNanos) }
    }, ORB_HIDE_SETTLE_MS)
  }

  private fun beginCapture(reader: ImageReader, hiddenAtNanos: Long) {
    if (stopping) return
    var fresh: Image? = null
    try {
      while (true) {
        val image = reader.acquireLatestImage() ?: break
        if (image.timestamp >= hiddenAtNanos) {
          fresh?.close()
          fresh = image
        } else {
          image.close()
        }
      }
    } catch (_: Throwable) {
      fresh?.close()
      fresh = null
    }
    if (fresh != null) {
      handleCapturedImage(reader, fresh)
      return
    }

    val request = CaptureRequest(reader)
    activeCapture = request
    val listener = ImageReader.OnImageAvailableListener { source ->
      val current = activeCapture
      if (current != null && current.reader === source) {
        var latest: Image? = null
        try {
          while (true) {
            val image = source.acquireLatestImage() ?: break
            latest?.close()
            latest = image
          }
        } catch (_: Throwable) {
          latest?.close()
          latest = null
        }
        if (latest != null) {
          activeCapture = null
          captureTimeout?.let { captureHandler?.removeCallbacks(it) }
          captureTimeout = null
          source.setOnImageAvailableListener(null, null)
          handleCapturedImage(source, latest)
        }
      }
    }
    reader.setOnImageAvailableListener(listener, captureHandler)
    val timeout = Runnable {
      if (activeCapture !== request) return@Runnable
      activeCapture = null
      reader.setOnImageAvailableListener(null, null)
      val fallback = try {
        reader.acquireLatestImage()
      } catch (_: Throwable) {
        null
      }
      if (fallback != null) {
        handleCapturedImage(reader, fallback)
      } else {
        finishCaptureError("Could not read the screen. Try tapping the orb again.")
      }
    }
    captureTimeout = timeout
    captureHandler?.postDelayed(timeout, CAPTURE_TIMEOUT_MS)
  }

  private fun handleCapturedImage(reader: ImageReader, image: Image) {
    try {
      reader.setOnImageAvailableListener(null, null)
      val bitmap = imageToBitmap(image)
      image.close()
      val width = bitmap.width
      val height = bitmap.height
      val saved = saveCaptureFile(bitmap)
      bitmap.recycle()
      if (saved == null) {
        finishCaptureError("Could not save the screen image. Try again.")
      } else {
        finishCaptureSuccess(saved, width, height)
      }
    } catch (_: Throwable) {
      try {
        image.close()
      } catch (_: Throwable) {
        // Ignore double-close.
      }
      finishCaptureError("Could not read the screen. Try again.")
    }
  }

  private fun imageToBitmap(image: Image): Bitmap {
    val plane = image.planes[0]
    val buffer = plane.buffer
    buffer.rewind()
    val pixelStride = plane.pixelStride
    val rowStride = plane.rowStride
    val rowPadding = rowStride - pixelStride * image.width
    val paddedWidth = image.width + rowPadding / pixelStride
    val padded = Bitmap.createBitmap(paddedWidth, image.height, Bitmap.Config.ARGB_8888)
    padded.copyPixelsFromBuffer(buffer)
    if (paddedWidth == image.width) return padded
    val cropped = Bitmap.createBitmap(padded, 0, 0, image.width, image.height)
    padded.recycle()
    return cropped
  }

  private fun saveCaptureFile(bitmap: Bitmap): File? {
    return try {
      val root = File(cacheDir, "aura/screen-orb")
      if (!root.exists()) root.mkdirs()
      root.listFiles()?.forEach { old -> if (old.isFile) old.delete() }
      val file = File(root, "capture-${System.currentTimeMillis()}.jpg")
      FileOutputStream(file).use { output ->
        if (!bitmap.compress(Bitmap.CompressFormat.JPEG, CAPTURE_JPEG_QUALITY, output)) {
          return null
        }
      }
      file
    } catch (_: Throwable) {
      null
    }
  }

  private fun finishCaptureSuccess(file: File, width: Int, height: Int) {
    mainHandler.post {
      if (stopping) {
        file.delete()
        return@post
      }
      val prefs = ScreenOrbRuntime.prefs(this)
      val capturedAt = System.currentTimeMillis()
      prefs.edit()
        .putString(ScreenOrbRuntime.KEY_PENDING_PATH, file.absolutePath)
        .putLong(ScreenOrbRuntime.KEY_PENDING_AT, capturedAt)
        .putInt(ScreenOrbRuntime.KEY_PENDING_WIDTH, width)
        .putInt(ScreenOrbRuntime.KEY_PENDING_HEIGHT, height)
        .putInt(ScreenOrbRuntime.KEY_PENDING_SIZE, file.length().toInt())
        .apply()
      captureInFlight = false
      ScreenOrbRuntime.scanning = false
      if (showResultOverlay()) {
        ScreenOrbRuntime.notifyScanReady()
      } else {
        prefs.edit()
          .remove(ScreenOrbRuntime.KEY_PENDING_PATH)
          .remove(ScreenOrbRuntime.KEY_PENDING_AT)
          .remove(ScreenOrbRuntime.KEY_PENDING_WIDTH)
          .remove(ScreenOrbRuntime.KEY_PENDING_HEIGHT)
          .remove(ScreenOrbRuntime.KEY_PENDING_SIZE)
          .apply()
        file.delete()
        syncOrbVisibility()
        Toast.makeText(
          applicationContext,
          "Could not show the screen result. Turn Screen orb off and on again.",
          Toast.LENGTH_SHORT
        ).show()
      }
    }
  }

  private fun finishCaptureError(message: String) {
    mainHandler.post {
      if (stopping) return@post
      captureInFlight = false
      ScreenOrbRuntime.scanning = false
      syncOrbVisibility()
      Toast.makeText(applicationContext, message, Toast.LENGTH_SHORT).show()
    }
  }

  // --- Result overlay --------------------------------------------------------

  private fun showResultOverlay(): Boolean {
    if (resultOverlayView != null) return true
    if (!Settings.canDrawOverlays(this)) return false
    val manager = windowManager ?: return false
    val view = ResultOverlayView(
      context = this,
      bottomInset = max(navigationBarHeight(), dp(16)),
      onDismiss = { dismissResultOverlay(sync = true) },
      onOpen = { sessionId -> openSessionInApp(sessionId) }
    )
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.BOTTOM
    }
    return try {
      manager.addView(view, params)
      resultOverlayView = view
      ScreenOrbRuntime.overlayVisible = true
      detachOrb()
      view.render(OrbOverlayUpdate(state = "loading", detail = "Getting ready…"))
      view.animateIn()
      true
    } catch (_: Throwable) {
      resultOverlayView = null
      ScreenOrbRuntime.overlayVisible = false
      false
    }
  }

  private fun dismissResultOverlay(sync: Boolean = true) {
    val view = resultOverlayView ?: return
    resultOverlayView = null
    ScreenOrbRuntime.overlayVisible = false
    try {
      windowManager?.removeView(view)
    } catch (_: Throwable) {
      // The overlay may already be detached by the system.
    }
    if (sync) syncOrbVisibility()
  }

  fun updateResultOverlay(update: OrbOverlayUpdate) {
    if (Looper.myLooper() == Looper.getMainLooper()) {
      resultOverlayView?.render(update)
    } else {
      mainHandler.post { resultOverlayView?.render(update) }
    }
  }

  private fun openSessionInApp(sessionId: String) {
    val prefs = ScreenOrbRuntime.prefs(this)
    prefs.edit().putString(ScreenOrbRuntime.KEY_PENDING_OPEN_SESSION, sessionId).apply()
    dismissResultOverlay(sync = false)
    if (!launchAppForSession()) {
      prefs.edit().remove(ScreenOrbRuntime.KEY_PENDING_OPEN_SESSION).apply()
      syncOrbVisibility()
      Toast.makeText(applicationContext, "Could not open LocalPilot Vision.", Toast.LENGTH_SHORT).show()
    }
  }

  private fun launchAppForSession(): Boolean {
    return try {
      val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        ?: Intent().setClassName(packageName, "$packageName.MainActivity")
      launchIntent.action = ScreenOrbRuntime.ACTION_OPEN_SESSION
      launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      startActivity(launchIntent)
      true
    } catch (_: Throwable) {
      false
    }
  }

  private fun navigationBarHeight(): Int {
    val id = resources.getIdentifier("navigation_bar_height", "dimen", "android")
    return if (id > 0) resources.getDimensionPixelSize(id) else dp(20)
  }

  // --- Projection sizing -----------------------------------------------------

  private fun resizeProjectionIfNeeded() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
    if (captureInFlight) return
    val display = virtualDisplay ?: return
    val screen = currentScreenSize()
    if (screen.width <= 0 || screen.height <= 0) return
    val currentReader = imageReader ?: return
    if (currentReader.width == screen.width && currentReader.height == screen.height) return
    val newReader = ImageReader.newInstance(screen.width, screen.height, PixelFormat.RGBA_8888, 2)
    try {
      display.resize(screen.width, screen.height, resources.configuration.densityDpi)
      display.setSurface(newReader.surface)
      imageReader = newReader
      currentReader.setOnImageAvailableListener(null, null)
      currentReader.close()
    } catch (_: Throwable) {
      newReader.close()
    }
  }

  // --- Notification ----------------------------------------------------------

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val channel = NotificationChannel(
      CHANNEL_ID,
      "Screen orb",
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      description = "Keeps the floating LocalPilot Vision screen-scan orb ready."
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    manager.createNotificationChannel(channel)
  }

  private fun buildNotification(): Notification {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
      ?: Intent().setClassName(packageName, "$packageName.MainActivity")
    launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val contentIntent = PendingIntent.getActivity(this, NOTIFICATION_ID, launchIntent, flags)
    val stopIntent = Intent(this, ScreenOrbActionReceiver::class.java).setAction(ACTION_STOP)
    val stopPendingIntent = PendingIntent.getBroadcast(this, NOTIFICATION_ID + 1, stopIntent, flags)
    val stopAction = Notification.Action.Builder(
      Icon.createWithResource(this, R.drawable.ic_screen_orb),
      "Turn off",
      stopPendingIntent
    ).build()

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    return builder
      .setSmallIcon(R.drawable.ic_screen_orb)
      .setContentTitle("Screen orb is on")
      .setContentText("Tap the floating button over any app to explain that screen.")
      .setContentIntent(contentIntent)
      .setOngoing(true)
      .setShowWhen(false)
      .setCategory(Notification.CATEGORY_SERVICE)
      .addAction(stopAction)
      .build()
  }

  // --- Helpers ---------------------------------------------------------------

  private fun currentScreenSize(): ScreenSize {
    val manager = windowManager ?: getSystemService(Context.WINDOW_SERVICE) as WindowManager
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val bounds = manager.currentWindowMetrics.bounds
      ScreenSize(bounds.width(), bounds.height())
    } else {
      val metrics = DisplayMetrics()
      @Suppress("DEPRECATION")
      manager.defaultDisplay.getRealMetrics(metrics)
      ScreenSize(metrics.widthPixels, metrics.heightPixels)
    }
  }

  private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

  companion object {
    const val ACTION_START = "io.aura.visualassistant.screenorb.action.START"
    const val ACTION_STOP = "io.aura.visualassistant.screenorb.action.STOP"
    const val EXTRA_RESULT_CODE = "io.aura.visualassistant.screenorb.RESULT_CODE"
    const val EXTRA_RESULT_DATA = "io.aura.visualassistant.screenorb.RESULT_DATA"

    private const val CHANNEL_ID = "aura_screen_orb"
    private const val NOTIFICATION_ID = 4310
    private const val ORB_VIEW_DP = 64
    private const val ORB_HIDE_SETTLE_MS = 170L
    private const val CAPTURE_TIMEOUT_MS = 1500L
    private const val CAPTURE_JPEG_QUALITY = 90

    @Volatile
    private var instance: AuraScreenOrbService? = null

    fun setAppForeground(foreground: Boolean) {
      ScreenOrbRuntime.appInForeground = foreground
      instance?.let { service ->
        service.mainHandler.post {
          if (foreground) service.dismissResultOverlay(sync = false)
          service.syncOrbVisibility()
        }
      }
    }

    fun updateOverlay(update: OrbOverlayUpdate) {
      instance?.updateResultOverlay(update)
    }
  }
}
