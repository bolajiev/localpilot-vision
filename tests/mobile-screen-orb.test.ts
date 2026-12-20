import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(process.cwd(), 'apps/mobile')
const NATIVE = resolve(ROOT, 'modules/aura-screen-orb/android/src/main')
const KOTLIN = resolve(NATIVE, 'java/io/aura/visualassistant/screenorb')

function read(path: string): string {
  return readFileSync(path, 'utf8')
}

describe('Android floating screen orb and screen capture', () => {
  it('declares a real foreground media-projection service and overlay permission', () => {
    const manifest = read(resolve(NATIVE, 'AndroidManifest.xml'))
    expect(manifest).toContain('android.permission.SYSTEM_ALERT_WINDOW')
    expect(manifest).toContain('android.permission.FOREGROUND_SERVICE')
    expect(manifest).toContain('android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION')
    expect(manifest).toContain('android.permission.POST_NOTIFICATIONS')
    expect(manifest).toContain('AuraScreenOrbService')
    expect(manifest).toContain('android:foregroundServiceType="mediaProjection"')
    expect(manifest).toContain('ScreenOrbActionReceiver')
    const config = JSON.parse(read(resolve(ROOT, 'modules/aura-screen-orb/expo-module.config.json'))) as {
      android?: { modules?: string[] }
    }
    expect(config.android?.modules).toEqual(['io.aura.visualassistant.screenorb.AuraScreenOrbModule'])
  })

  it('starts a media-projection foreground service before requesting the projection and registers its callback first', () => {
    const service = read(resolve(KOTLIN, 'AuraScreenOrbService.kt'))
    expect(service).toContain('ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION')
    const startCall = service.indexOf('startOrbForeground()')
    const setupCall = service.indexOf('setupProjection(resultCode, resultData)')
    expect(startCall).toBeGreaterThan(-1)
    expect(setupCall).toBeGreaterThan(startCall)
    const callbackRegistration = service.indexOf('registerCallback(projectionCallback')
    const createDisplay = service.indexOf('createVirtualDisplay(')
    expect(callbackRegistration).toBeGreaterThan(-1)
    expect(createDisplay).toBeGreaterThan(callbackRegistration)
  })

  it('hides the orb window before grabbing a frame, then launches the app for local analysis', () => {
    const service = read(resolve(KOTLIN, 'AuraScreenOrbService.kt'))
    const tap = service.indexOf('private fun onOrbTapped()')
    const detachCall = service.indexOf('detachOrb()', tap)
    const hiddenAt = service.indexOf('val hiddenAtNanos = System.nanoTime()', tap)
    expect(detachCall).toBeGreaterThan(tap)
    expect(hiddenAt).toBeGreaterThan(detachCall)
    expect(service).toContain('KEY_PENDING_PATH')
    expect(service).toContain('ACTION_SCREEN_SCAN')
    expect(service).toContain('FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP')
    expect(service).toContain('addAction(stopAction)')
    // The orb window itself uses the overlay permission on modern Android.
    const view = read(resolve(KOTLIN, 'OrbOverlayView.kt'))
    expect(view).toContain('contentDescription = "Scan this screen with LocalPilot Vision"')
    expect(service).toContain('WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY')
  })

  it('requests overlay and screen-capture consent explicitly and never captures without a pending tap', () => {
    const module = read(resolve(KOTLIN, 'AuraScreenOrbModule.kt'))
    expect(module).toContain('Name("AuraScreenOrb")')
    expect(module).toContain('createScreenCaptureIntent()')
    expect(module).toContain('Settings.canDrawOverlays(context)')
    expect(module).toContain('askForPermissions(')
    expect(module).toContain('consumePendingScanAsync')
    expect(module).toContain('cacheDir, "aura/screen-orb"')
    const service = read(resolve(KOTLIN, 'AuraScreenOrbService.kt'))
    expect(service).toContain('ACTION_STOP')
    expect(module).not.toContain('ACTION_SCREEN_CAPTURE_AUTOMATIC')
  })

  it('uses an optional native module so older OTA binaries keep working', () => {
    const service = read(resolve(ROOT, 'src/services/screen-orb.ts'))
    expect(service).toContain("Platform.OS !== 'android'")
    expect(service).toContain("requireOptionalNativeModule<NativeScreenOrbModule>('AuraScreenOrb')")
    expect(service).toContain("'onScreenOrbStateChanged'")
    expect(service).toContain("'onScreenScanReady'")
    const hook = read(resolve(ROOT, 'src/hooks/useScreenOrb.ts'))
    expect(hook).toContain('AppState.addEventListener')
    expect(hook).toContain('requestEnableScreenOrb')
    expect(hook).toContain('openOverlayPermissionSettings')
  })

  it('turns an orb capture into a fresh Screen scan session and analyses it automatically', () => {
    const app = read(resolve(ROOT, 'App.tsx'))
    expect(app).toContain('useScreenOrb()')
    expect(app).toContain('consumePendingScreenScan()')
    expect(app).toContain('aura.startScreenScan(pending)')
    expect(app).toContain('<ScreenOrbSheet')
    const hook = read(resolve(ROOT, 'src/hooks/useAuraMobile.ts'))
    expect(hook).toContain("startConversation('work', 'Screen scan')")
    expect(hook).toContain('void sendMessage(id)')
    expect(hook).toContain('activeRunRef.current')
    const assistant = read(resolve(ROOT, 'src/screens/AssistantScreen.tsx'))
    expect(assistant).toContain('Scan other apps with one tap using a floating button.')
    expect(assistant).toContain('orbActive')
    const settings = read(resolve(ROOT, 'src/screens/SettingsScreen.tsx'))
    expect(settings).toContain('Screen orb')
    expect(settings).toContain('onOpenScreenOrb')
    const sheet = read(resolve(ROOT, 'src/components/ScreenOrbSheet.tsx'))
    expect(sheet).toContain('Display over other apps')
    expect(sheet).toContain('Screen capture')
    expect(sheet).toContain('Only the moment you tap is captured.')
  })

  it('bumps the native runtime for the new module while keeping compatible JS runtimes listed', () => {
    const appJson = JSON.parse(read(resolve(ROOT, 'app.json'))) as {
      expo: { version: string; android: { versionCode: number }; extra: { aura: { otaRuntimes: string[] } } }
    }
    expect(appJson.expo.version).toBe('0.3.0')
    expect(appJson.expo.android.versionCode).toBe(3)
    expect(appJson.expo.extra.aura.otaRuntimes).toEqual(['0.1.0', '0.2.0', '0.3.0'])
    const settings = read(resolve(ROOT, 'src/screens/SettingsScreen.tsx'))
    expect(settings).toContain("const APP_VERSION = '0.3.0'")
  })
})
