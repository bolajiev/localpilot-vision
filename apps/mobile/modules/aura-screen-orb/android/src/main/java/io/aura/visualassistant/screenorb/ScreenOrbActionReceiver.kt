package io.aura.visualassistant.screenorb

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Handles the notification's "Turn off" action without starting an activity. */
class ScreenOrbActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    if (intent?.action == AuraScreenOrbService.ACTION_STOP) {
      context.stopService(Intent(context, AuraScreenOrbService::class.java))
    }
  }
}
