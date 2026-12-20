package io.aura.visualassistant.screenorb

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import expo.modules.interfaces.permissions.PermissionsResponseListener
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File

class OrbOverlayRecord : Record {
  @Field var state: String = "loading"
  @Field var text: String = ""
  @Field var detail: String = ""
  @Field var sessionId: String? = null
}

class AuraScreenOrbModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: appContext.applicationContext

  private val mainHandler = Handler(Looper.getMainLooper())
  private var pendingEnablePromise: Promise? = null
  private var startTimeout: Runnable? = null

  override fun definition() = ModuleDefinition {
    Name("AuraScreenOrb")
    Events("onScreenOrbStateChanged", "onScreenScanReady")

    OnCreate {
      ScreenOrbRuntime.appInForeground = true
      AuraScreenOrbService.setAppForeground(true)
      ScreenOrbRuntime.stateListener = {
        sendEvent("onScreenOrbStateChanged", statusMap())
      }
      ScreenOrbRuntime.scanListener = {
        sendEvent("onScreenScanReady", emptyMap<String, Any?>())
      }
    }

    OnDestroy {
      ScreenOrbRuntime.stateListener = null
      ScreenOrbRuntime.scanListener = null
      startTimeout?.let { mainHandler.removeCallbacks(it) }
      startTimeout = null
      ScreenOrbRuntime.startListener = null
      val pending = pendingEnablePromise
      pendingEnablePromise = null
      pending?.resolve(statusMap(cancelled = true, error = "Screen orb setup was interrupted. Try again."))
      // The local model runs in this JS runtime; without it a floating orb could
      // capture but never answer. Stop the service if the app task/JS is torn down.
      if (ScreenOrbRuntime.orbActive) {
        context.stopService(Intent(context, AuraScreenOrbService::class.java))
      }
    }

    OnActivityEntersForeground {
      ScreenOrbRuntime.appInForeground = true
      if (ScreenOrbRuntime.orbActive && !Settings.canDrawOverlays(context)) {
        ScreenOrbRuntime.orbActive = false
        ScreenOrbRuntime.projectionActive = false
        context.stopService(Intent(context, AuraScreenOrbService::class.java))
      } else {
        AuraScreenOrbService.setAppForeground(true)
      }
      sendEvent("onScreenOrbStateChanged", statusMap())
    }

    OnActivityEntersBackground {
      ScreenOrbRuntime.appInForeground = false
      AuraScreenOrbService.setAppForeground(false)
      sendEvent("onScreenOrbStateChanged", statusMap())
    }

    OnNewIntent { intent ->
      if (intent.action == ScreenOrbRuntime.ACTION_SCREEN_SCAN) {
        sendEvent("onScreenScanReady", emptyMap<String, Any?>())
      } else if (intent.action == ScreenOrbRuntime.ACTION_OPEN_SESSION) {
        sendEvent("onScreenOrbStateChanged", statusMap())
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode == CAPTURE_CONSENT_REQUEST_CODE) {
        handleCaptureConsentResult(payload.resultCode, payload.data)
      }
    }

    AsyncFunction("getStatusAsync") { promise: Promise ->
      promise.resolve(statusMap())
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("openOverlaySettingsAsync") { promise: Promise ->
      val intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${context.packageName}")
      ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
        promise.resolve(statusMap())
      } catch (_: Throwable) {
        promise.resolve(statusMap(error = "Could not open display-over-other-apps settings. Open your phone's app settings and allow this manually."))
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("requestEnableAsync") { promise: Promise ->
      requestEnable(promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("disableAsync") { promise: Promise ->
      context.stopService(Intent(context, AuraScreenOrbService::class.java))
      ScreenOrbRuntime.orbActive = false
      ScreenOrbRuntime.projectionActive = false
      ScreenOrbRuntime.scanning = false
      promise.resolve(statusMap())
      ScreenOrbRuntime.notifyStateChanged()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("consumePendingScanAsync") { promise: Promise ->
      promise.resolve(consumePendingScan())
    }

    AsyncFunction("updateResultOverlayAsync") { update: OrbOverlayRecord ->
      AuraScreenOrbService.updateOverlay(
        OrbOverlayUpdate(
          state = update.state,
          text = update.text,
          detail = update.detail,
          sessionId = update.sessionId
        )
      )
      true
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("consumePendingOpenSessionAsync") { promise: Promise ->
      promise.resolve(consumePendingOpenSession())
    }
  }

  private fun requestEnable(promise: Promise) {
    if (ScreenOrbRuntime.orbActive) {
      promise.resolve(statusMap())
      return
    }
    if (!Settings.canDrawOverlays(context)) {
      promise.resolve(
        statusMap(
          cancelled = true,
          error = "OVERLAY_PERMISSION_REQUIRED"
        )
      )
      return
    }
    if (pendingEnablePromise != null) {
      promise.resolve(statusMap(cancelled = true, error = "SETUP_IN_PROGRESS"))
      return
    }
    pendingEnablePromise = promise

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val permissions = appContext.permissions
      if (permissions != null && !permissions.hasGrantedPermissions(Manifest.permission.POST_NOTIFICATIONS)) {
        try {
          permissions.askForPermissions(
            PermissionsResponseListener { _ ->
              mainHandler.post { launchCaptureConsent() }
            },
            Manifest.permission.POST_NOTIFICATIONS
          )
          return
        } catch (_: Throwable) {
          // Notification permission is optional; proceed to screen capture consent.
        }
      }
    }
    launchCaptureConsent()
  }

  private fun launchCaptureConsent() {
    if (pendingEnablePromise == null) return
    try {
      val manager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
      val consentIntent = manager.createScreenCaptureIntent()
      appContext.throwingActivity.startActivityForResult(consentIntent, CAPTURE_CONSENT_REQUEST_CODE)
    } catch (_: Throwable) {
      finishEnable(statusMap(cancelled = true, error = "SCREEN_CAPTURE_UNAVAILABLE"))
    }
  }

  private fun handleCaptureConsentResult(resultCode: Int, data: Intent?) {
    if (pendingEnablePromise == null) return
    if (resultCode != Activity.RESULT_OK || data == null) {
      finishEnable(statusMap(cancelled = true))
      return
    }
    try {
      // The app is returning to the foreground from the system consent dialog.
      ScreenOrbRuntime.appInForeground = true
      val serviceIntent = Intent(context, AuraScreenOrbService::class.java).apply {
        action = AuraScreenOrbService.ACTION_START
        putExtra(AuraScreenOrbService.EXTRA_RESULT_CODE, resultCode)
        putExtra(AuraScreenOrbService.EXTRA_RESULT_DATA, data)
      }
      val timeout = Runnable {
        if (pendingEnablePromise != null) {
          finishEnable(statusMap(error = "Screen orb took too long to start. Try again."))
        }
      }
      startTimeout = timeout
      mainHandler.postDelayed(timeout, 6000L)
      ScreenOrbRuntime.startListener = { error ->
        if (pendingEnablePromise != null) {
          finishEnable(statusMap(error = error))
        }
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(serviceIntent)
      } else {
        context.startService(serviceIntent)
      }
    } catch (_: Throwable) {
      finishEnable(statusMap(error = "Screen orb could not start. Try again."))
    }
  }

  private fun finishEnable(status: Map<String, Any?>) {
    startTimeout?.let { mainHandler.removeCallbacks(it) }
    startTimeout = null
    ScreenOrbRuntime.startListener = null
    val pending = pendingEnablePromise
    pendingEnablePromise = null
    pending?.resolve(status)
    ScreenOrbRuntime.notifyStateChanged()
  }

  private fun statusMap(
    cancelled: Boolean = false,
    error: String? = null
  ): Map<String, Any?> = mapOf(
    "overlayPermission" to Settings.canDrawOverlays(context),
    "orbActive" to ScreenOrbRuntime.orbActive,
    "projectionActive" to ScreenOrbRuntime.projectionActive,
    "overlayResultSupported" to true,
    "cancelled" to cancelled,
    "error" to error
  )

  private fun consumePendingOpenSession(): String? {
    val prefs = ScreenOrbRuntime.prefs(context)
    val sessionId = prefs.getString(ScreenOrbRuntime.KEY_PENDING_OPEN_SESSION, null) ?: return null
    prefs.edit().remove(ScreenOrbRuntime.KEY_PENDING_OPEN_SESSION).apply()
    return sessionId.takeIf { it.isNotEmpty() }
  }

  private fun consumePendingScan(): Map<String, Any?>? {
    val prefs = ScreenOrbRuntime.prefs(context)
    val path = prefs.getString(ScreenOrbRuntime.KEY_PENDING_PATH, null) ?: return null
    val capturedAt = prefs.getLong(ScreenOrbRuntime.KEY_PENDING_AT, 0L)
    val width = prefs.getInt(ScreenOrbRuntime.KEY_PENDING_WIDTH, 0)
    val height = prefs.getInt(ScreenOrbRuntime.KEY_PENDING_HEIGHT, 0)
    val size = prefs.getInt(ScreenOrbRuntime.KEY_PENDING_SIZE, 0)
    prefs.edit()
      .remove(ScreenOrbRuntime.KEY_PENDING_PATH)
      .remove(ScreenOrbRuntime.KEY_PENDING_AT)
      .remove(ScreenOrbRuntime.KEY_PENDING_WIDTH)
      .remove(ScreenOrbRuntime.KEY_PENDING_HEIGHT)
      .remove(ScreenOrbRuntime.KEY_PENDING_SIZE)
      .apply()

    val file = File(path)
    if (!file.exists() || file.length() <= 0) return null
    val allowedRoot = File(context.cacheDir, "aura/screen-orb")
    try {
      if (!file.canonicalPath.startsWith(allowedRoot.canonicalPath + File.separator)) return null
    } catch (_: Throwable) {
      return null
    }
    val recordedAt = if (capturedAt > 0L) capturedAt else file.lastModified()
    return mapOf(
      "uri" to Uri.fromFile(file).toString(),
      "name" to "screen-${recordedAt}.jpg",
      "mimeType" to "image/jpeg",
      "size" to (if (size > 0) size else file.length().coerceAtMost(Int.MAX_VALUE.toLong()).toInt()),
      "width" to width,
      "height" to height,
      "capturedAt" to recordedAt.toDouble()
    )
  }

  companion object {
    private const val CAPTURE_CONSENT_REQUEST_CODE = 4312
  }
}
