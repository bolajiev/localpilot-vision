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

  it('hides the orb, then shows an in-place result sheet instead of opening the app on scan', () => {
    const service = read(resolve(KOTLIN, 'AuraScreenOrbService.kt'))
    const tap = service.indexOf('private fun onOrbTapped()')
    const detachCall = service.indexOf('detachOrb()', tap)
    const hiddenAt = service.indexOf('val hiddenAtNanos = System.nanoTime()', tap)
    expect(detachCall).toBeGreaterThan(tap)
    expect(hiddenAt).toBeGreaterThan(detachCall)
    expect(service).toContain('KEY_PENDING_PATH')
    expect(service).toContain('showResultOverlay()')
    expect(service).toContain('ScreenOrbRuntime.notifyScanReady()')
    const successPath = service.slice(service.indexOf('private fun finishCaptureSuccess'), service.indexOf('private fun finishCaptureError'))
    expect(successPath).toContain('showResultOverlay()')
    expect(successPath).not.toContain('launchAppForSession')
    expect(successPath).not.toContain('startActivity')
    // The orb window itself uses the overlay permission on modern Android.
    const view = read(resolve(KOTLIN, 'OrbOverlayView.kt'))
    expect(view).toContain('contentDescription = "Scan this screen with LocalPilot Vision"')
    expect(service).toContain('WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY')
  })

  it('renders a draggable result popup with close, copy, open and real states', () => {
    const overlay = read(resolve(KOTLIN, 'ResultOverlayView.kt'))
    const service = read(resolve(KOTLIN, 'AuraScreenOrbService.kt'))
    const module = read(resolve(KOTLIN, 'AuraScreenOrbModule.kt'))
    expect(overlay).toContain('class ResultOverlayView')
    expect(overlay).toContain('Reading this screen')
    expect(overlay).toContain('Getting ready…')
    expect(overlay).toContain('Could not finish')
    expect(overlay).toContain('"Copy"')
    expect(overlay).toContain('"Open in LocalPilot"')
    expect(overlay).toContain('"Copied"')
    expect(overlay).toContain('contentDescription = "Close result"')
    expect(overlay).toContain('onTouchEvent')
    expect(overlay).toContain('dismissWithAnimation')
    expect(overlay).toContain('touchSlop')
    expect(overlay).toContain('setPrimaryClip')
    expect(overlay).toContain('announceForAccessibility("Result ready")')
    expect(overlay).not.toContain('setBackgroundColor(Color.WHITE)')
    expect(service).toContain('FLAG_LAYOUT_NO_LIMITS')
    expect(service).toContain('Gravity.BOTTOM')
    expect(service).toContain('updateResultOverlay(update: OrbOverlayUpdate)')
    expect(service).toContain('openSessionInApp(sessionId)')
    expect(service).toContain('KEY_PENDING_OPEN_SESSION')
    expect(service).toContain('dismissResultOverlay(sync = true)')
    expect(module).toContain('updateResultOverlayAsync')
    expect(module).toContain('consumePendingOpenSessionAsync')
    expect(module).toContain('"overlayResultSupported" to true')
    expect(module).toContain('ACTION_OPEN_SESSION')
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
    expect(service).not.toContain('ACTION_SCREEN_CAPTURE_AUTOMATIC')
  })

  it('uses an optional native module so older OTA binaries keep working', () => {
    const service = read(resolve(ROOT, 'src/services/screen-orb.ts'))
    expect(service).toContain("Platform.OS !== 'android'")
    expect(service).toContain("requireOptionalNativeModule<NativeScreenOrbModule>('AuraScreenOrb')")
    expect(service).toContain("'onScreenOrbStateChanged'")
    expect(service).toContain("'onScreenScanReady'")
    expect(service).toContain('overlayResultSupported')
    expect(service).toContain('updateScreenOrbOverlay')
    expect(service).toContain('consumePendingOpenScreenSession')
    const hook = read(resolve(ROOT, 'src/hooks/useScreenOrb.ts'))
    expect(hook).toContain('AppState.addEventListener')
    expect(hook).toContain('requestEnableScreenOrb')
    expect(hook).toContain('openOverlayPermissionSettings')
  })

  it('streams local inference into the native result sheet and keeps older opening behaviour as fallback', () => {
    const app = read(resolve(ROOT, 'App.tsx'))
    expect(app).toContain('useScreenOrb()')
    expect(app).toContain('consumePendingScreenScan()')
    expect(app).toContain('orb.overlayResultSupported')
    expect(app).toContain('aura.startScreenOrbScan(pending)')
    expect(app).toContain('consumePendingOpenScreenSession()')
    expect(app).toContain('<ScreenOrbSheet')
    const hook = read(resolve(ROOT, 'src/hooks/useAuraMobile.ts'))
    expect(hook).toContain("startConversation('work', 'Screen scan')")
    expect(hook).toContain('startScreenOrbScan')
    expect(hook).toContain("state: 'loading'")
    expect(hook).toContain("state: 'streaming'")
    expect(hook).toContain("state: 'complete'")
    expect(hook).toContain("state: 'error'")
    expect(hook).toContain('const overlay = Boolean(options?.overlay)')
    expect(hook).toContain('void sendMessage(id, { overlay: true })')
    // Old 0.3.0/earlier native path still opens the app into a session.
    expect(hook).toContain('startScreenScan')
    const sheet = read(resolve(ROOT, 'src/components/ScreenOrbSheet.tsx'))
    expect(sheet).toContain('Display over other apps')
    expect(sheet).toContain('Screen capture')
    expect(sheet).toContain('On-screen answers need the latest build')
    expect(sheet).toContain('answer pops up there')
  })

  it('removes recent results and preset tags from the capture-first home, session and history flow', () => {
    const assistant = read(resolve(ROOT, 'src/screens/AssistantScreen.tsx'))
    const session = read(resolve(ROOT, 'src/screens/SessionScreen.tsx'))
    const history = read(resolve(ROOT, 'src/screens/HistoryScreen.tsx'))
    expect(assistant).not.toContain('Recent results')
    expect(assistant).not.toContain('PresetBar')
    expect(assistant).not.toContain('What are you capturing?')
    expect(assistant).not.toContain('onOpenSession')
    expect(session).not.toContain('PresetBar')
    expect(session).not.toContain('What are you capturing?')
    expect(session).not.toContain('results.length')
    expect(history).toContain('History')
    expect(history).not.toContain('<Group>')
    const app = read(resolve(ROOT, 'App.tsx'))
    expect(app).not.toContain('onOpenHistory')
    expect(app).toContain("startSession('understand', capture)")
  })

  it('bumps the native runtime for the on-screen result sheet while keeping older runtimes listed', () => {
    const appJson = JSON.parse(read(resolve(ROOT, 'app.json'))) as {
      expo: { version: string; android: { versionCode: number }; extra: { aura: { otaRuntimes: string[] } } }
    }
    expect(appJson.expo.version).toBe('0.4.0')
    expect(appJson.expo.android.versionCode).toBe(4)
    expect(appJson.expo.extra.aura.otaRuntimes).toEqual(['0.1.0', '0.2.0', '0.3.0', '0.4.0'])
    const settings = read(resolve(ROOT, 'src/screens/SettingsScreen.tsx'))
    expect(settings).toContain("const APP_VERSION = '0.4.0'")
  })
})
