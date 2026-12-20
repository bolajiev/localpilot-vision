package io.aura.visualassistant.screenorb

import android.content.Context
import android.content.SharedPreferences
import android.os.Handler
import android.os.Looper

/**
 * Process-local bridge between the Expo module, the foreground overlay service
 * and the JS runtime. The service and the React Native activity always share the
 * app process, so a small set of synchronized flags avoids broadcast plumbing.
 */
internal object ScreenOrbRuntime {
  const val PREFS_NAME = "aura_screen_orb_prefs"
  const val KEY_ORB_X = "orb_x"
  const val KEY_ORB_Y = "orb_y"
  const val KEY_PENDING_PATH = "pending_path"
  const val KEY_PENDING_AT = "pending_at"
  const val KEY_PENDING_WIDTH = "pending_width"
  const val KEY_PENDING_HEIGHT = "pending_height"
  const val KEY_PENDING_SIZE = "pending_size"
  const val KEY_PENDING_OPEN_SESSION = "pending_open_session"

  const val ACTION_SCREEN_SCAN = "io.aura.visualassistant.SCREEN_SCAN"
  const val ACTION_OPEN_SESSION = "io.aura.visualassistant.OPEN_SCAN_SESSION"
  const val EXTRA_SCAN_PATH = "aura_screen_scan_path"
  const val EXTRA_SESSION_ID = "aura_scan_session_id"

  @Volatile var orbActive: Boolean = false
  @Volatile var projectionActive: Boolean = false
  @Volatile var appInForeground: Boolean = false
  @Volatile var scanning: Boolean = false
  @Volatile var overlayVisible: Boolean = false

  @Volatile var stateListener: (() -> Unit)? = null
  @Volatile var scanListener: (() -> Unit)? = null
  @Volatile var startListener: ((String?) -> Unit)? = null

  private val mainHandler = Handler(Looper.getMainLooper())

  fun prefs(context: Context): SharedPreferences =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun notifyStateChanged() {
    mainHandler.post { stateListener?.invoke() }
  }

  fun notifyScanReady() {
    mainHandler.post { scanListener?.invoke() }
  }

  fun notifyStartResult(error: String?) {
    mainHandler.post {
      val listener = startListener
      startListener = null
      listener?.invoke(error)
    }
  }
}
