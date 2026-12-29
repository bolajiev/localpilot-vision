import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, DevSettings, StyleSheet, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import Bricolage500 from './assets/fonts/BricolageGrotesque_500.ttf'
import Bricolage600 from './assets/fonts/BricolageGrotesque_600.ttf'
import Bricolage700 from './assets/fonts/BricolageGrotesque_700.ttf'
import Bricolage800 from './assets/fonts/BricolageGrotesque_800.ttf'
import Instrument400 from './assets/fonts/InstrumentSans_400.ttf'
import Instrument500 from './assets/fonts/InstrumentSans_500.ttf'
import Instrument600 from './assets/fonts/InstrumentSans_600.ttf'
import Instrument700 from './assets/fonts/InstrumentSans_700.ttf'
import { SafeAreaProvider, useSafeAreaInsets } from './src/components/safe-area'
import type { CapabilityPreset } from '@aura/schemas'
import { colors, radii, spacing } from './src/theme'
import { useAuraMobile, type AuraMobileController } from './src/hooks/useAuraMobile'
import { BottomTabs } from './src/components/bottom-tabs'
import { Icon } from './src/components/icon'
import { BrandMark } from './src/components/BrandMark'
import { AppButton, AppText, ProgressBar, ToastStack } from './src/components/ui'
import { WelcomeScreen } from './src/screens/WelcomeScreen'
import { AssistantScreen } from './src/screens/AssistantScreen'
import { HistoryScreen } from './src/screens/HistoryScreen'
import { SessionScreen } from './src/screens/SessionScreen'
import { DevicesScreen } from './src/screens/DevicesScreen'
import { SettingsScreen } from './src/screens/SettingsScreen'
import { ScreenOrbSheet } from './src/components/ScreenOrbSheet'
import { ScreenTransition } from './src/components/motion'
import { useScreenOrb } from './src/hooks/useScreenOrb'
import {
  consumePendingOpenScreenSession,
  consumePendingScreenScan,
  updateScreenOrbOverlay
} from './src/services/screen-orb'
import type { ScreenOrbController } from './src/hooks/useScreenOrb'
import type { TabKey } from './src/types'

const c = colors

type NavState =
  | { view: 'tabs'; tab: TabKey }
  | { view: 'session'; conversationId: string; returnTab: TabKey }
  | { view: 'devices'; returnTab: TabKey; openScanner?: boolean }

function BootScreen({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.boot, { paddingTop: insets.top + spacing.xxxl, paddingBottom: insets.bottom + spacing.xxl }]}>
      <View style={styles.bootMark}>
        <BrandMark size={74} />
      </View>
      <AppText variant="title" style={styles.bootTitle}>
        LocalPilot Vision
      </AppText>
      <AppText variant="subheading" style={styles.bootTagline}>
        See it. Know it. Keep it local.
      </AppText>
      {error ? (
        <>
          <View style={styles.bootError} accessibilityRole="alert">
            <Icon name="alert-circle-outline" size={18} color={c.danger} />
            <AppText variant="subhead" tone="danger" style={{ flex: 1 }} selectable>
              {error}
            </AppText>
          </View>
          <AppButton label="Try again" icon="refresh-outline" onPress={onRetry} variant="secondary" />
        </>
      ) : (
        <View style={styles.bootLoading} accessibilityLabel="Opening LocalPilot Vision">
          <ProgressBar />
        </View>
      )}
      <AppText variant="footnote" style={styles.bootNote}>
        Private visual assistant · On this phone
      </AppText>
    </View>
  )
}

function TabsHome({
  aura,
  tab,
  onTabChange,
  onOpenSession,
  onStartSession,
  onOpenDevices,
  orb,
  onOpenScreenOrb
}: {
  aura: AuraMobileController
  tab: TabKey
  onTabChange: (tab: TabKey) => void
  onOpenSession: (conversationId: string, fromTab: TabKey) => void
  onStartSession: (capture: 'camera' | 'library') => void
  onOpenDevices: (fromTab: TabKey, openScanner?: boolean) => void
  orb: ScreenOrbController
  onOpenScreenOrb: () => void
}) {
  const handoffCount =
    aura.auth.status === 'signed_in'
      ? aura.handoffs.filter((handoff) => handoff.status === 'available' || handoff.status === 'pending').length
      : 0
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {tab === 'assistant' ? (
          <AssistantScreen
            aura={aura}
            onStartSession={onStartSession}
            onOpenDevices={() =>
              onOpenDevices('assistant', Boolean(aura.syncConfigured && aura.auth.status === 'signed_in'))
            }
            orbActive={orb.orbActive}
            orbSupported={orb.supported}
            orbOverlayPermission={orb.overlayPermission}
            onOpenScreenOrb={onOpenScreenOrb}
            onOpenSession={(id) => onOpenSession(id, 'assistant')}
          />
        ) : tab === 'history' ? (
          <HistoryScreen
            aura={aura}
            onOpenSession={(id) => onOpenSession(id, 'history')}
            onOpenAssistant={() => onTabChange('assistant')}
          />
        ) : (
          <SettingsScreen
            aura={aura}
            onOpenDevices={() => onOpenDevices('settings', false)}
            onOpenScreenOrb={onOpenScreenOrb}
            orbActive={orb.orbActive}
            orbSupported={orb.supported}
          />
        )}
      </View>
      <BottomTabs active={tab} onChange={onTabChange} handoffCount={handoffCount} />
    </View>
  )
}

function AppContent() {
  const aura = useAuraMobile()
  const orb = useScreenOrb()
  const [nav, setNav] = useState<NavState>({ view: 'tabs', tab: 'assistant' })
  const [orbSheetOpen, setOrbSheetOpen] = useState(false)
  const scanConsumeBusyRef = useRef(false)
  const captureBusyRef = useRef(false)
  const auraDataRef = useRef(aura.data)
  auraDataRef.current = aura.data

  // A tap saves one frame in the foreground service. On 0.4.0+ the native
  // result sheet stays over the current app and JS only runs local inference;
  // older binaries open LocalPilot Vision into a fresh Screen scan session.
  useEffect(() => {
    if (!orb.supported || aura.loading || !auraDataRef.current) return
    if (!orb.overlayResultSupported && !orb.appActive) return
    if (captureBusyRef.current || scanConsumeBusyRef.current) return
    scanConsumeBusyRef.current = true
    void consumePendingScreenScan()
      .then((pending) => {
        if (!pending) return
        if (orb.overlayResultSupported) {
          aura.startScreenOrbScan(pending)
          return
        }
        const id = aura.startScreenScan(pending)
        if (id) {
          setOrbSheetOpen(false)
          setNav({ view: 'session', conversationId: id, returnTab: 'assistant' })
        } else {
          aura.pushToast('warning', 'Screen scan could not start. Try tapping the orb again.')
        }
      })
      .catch(() => {
        if (orb.overlayResultSupported) {
          void updateScreenOrbOverlay({
            state: 'error',
            text: 'Could not open the screen capture. Drag down and tap the orb again.'
          }).catch(() => undefined)
        }
        aura.pushToast('error', 'Could not open the screen capture. Try tapping the orb again.')
      })
      .finally(() => {
        scanConsumeBusyRef.current = false
      })
    // Deliberately keyed to native orb/app lifecycle events, not every data write.
  }, [orb.signal, orb.supported, orb.appActive, orb.overlayResultSupported, aura.loading])

  // "Open in LocalPilot" on the native result sheet opens that saved Screen scan.
  // Only consume it on a native foreground event (or initial load), never on
  // ordinary conversation updates while a fresh capture is in progress.
  useEffect(() => {
    if (!orb.supported || !orb.appActive || aura.loading || !auraDataRef.current) return
    if (captureBusyRef.current) return
    let cancelled = false
    void consumePendingOpenScreenSession()
      .then((conversationId) => {
        if (cancelled || !conversationId || captureBusyRef.current) return
        const exists = auraDataRef.current?.conversations.some(
          (conversation) => conversation.id === conversationId && !conversation.deletedAt
        )
        if (!exists) return
        setOrbSheetOpen(false)
        setNav({ view: 'session', conversationId, returnTab: 'assistant' })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [orb.signal, orb.supported, orb.appActive, aura.loading])

  const goBackToTabs = useCallback(() => {
    setNav((previous) =>
      previous.view === 'session' || previous.view === 'devices'
        ? { view: 'tabs', tab: previous.returnTab }
        : previous
    )
  }, [])

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (nav.view === 'session' || nav.view === 'devices') {
        goBackToTabs()
        return true
      }
      return false
    })
    return () => subscription.remove()
  }, [goBackToTabs, nav.view])

  // If a conversation disappears while open (deleted elsewhere, cleared data), return to tabs.
  useEffect(() => {
    if (nav.view !== 'session' || !aura.data) return
    const exists = aura.data.conversations.some(
      (conversation) => conversation.id === nav.conversationId && !conversation.deletedAt
    )
    if (!exists) {
      setNav({ view: 'tabs', tab: nav.returnTab })
    }
  }, [aura.data, nav])

  const openConversation = useCallback((conversationId: string, fromTab: TabKey) => {
    setNav({ view: 'session', conversationId, returnTab: fromTab })
  }, [])

  const startSession = useCallback(
    async (preset: CapabilityPreset, capture?: 'camera' | 'library') => {
      if (!capture) {
        const id = aura.startConversation(preset)
        if (id) setNav({ view: 'session', conversationId: id, returnTab: 'assistant' })
        return
      }
      if (captureBusyRef.current) return
      // Keep Assistant on screen while the system camera/library is open. The
      // conversation is created only after an image actually arrives, so a
      // fresh scan always opens a new session with its preview attached.
      captureBusyRef.current = true
      void consumePendingOpenScreenSession().catch(() => undefined)
      try {
        const id = await aura.startCapture(preset, capture)
        if (!id) return
        setNav({ view: 'session', conversationId: id, returnTab: 'assistant' })
      } finally {
        captureBusyRef.current = false
      }
    },
    [aura]
  )

  const openDevices = useCallback((fromTab: TabKey, openScanner = false) => {
    setNav({ view: 'devices', returnTab: fromTab, openScanner })
  }, [])

  const onboarded = Boolean(aura.data?.settings.onboarded)
  const showBoot = aura.loading || (!aura.data && !aura.loadError)

  const bootMissing = !aura.data
  const screenKey = showBoot || bootMissing || !onboarded
    ? !onboarded && !showBoot && !bootMissing
      ? 'welcome'
      : 'boot'
    : nav.view === 'session'
      ? `session:${nav.conversationId}`
      : nav.view === 'devices'
        ? `devices:${nav.returnTab}`
        : `tab:${nav.tab}`

  const screen = showBoot ? (
    <BootScreen error={aura.loadError} onRetry={() => DevSettings.reload()} />
  ) : bootMissing ? (
    <BootScreen
      error={aura.loadError ?? 'LocalPilot Vision could not open its local data store on this phone.'}
      onRetry={() => DevSettings.reload()}
    />
  ) : !onboarded ? (
    <WelcomeScreen aura={aura} onStart={() => void startSession('understand', 'camera')} />
  ) : nav.view === 'session' ? (
    <SessionScreen
      key={nav.conversationId}
      aura={aura}
      conversationId={nav.conversationId}
      onBack={goBackToTabs}
      onOpenDevices={() => setNav({ view: 'devices', returnTab: nav.returnTab, openScanner: false })}
      onOpenSettings={() => setNav({ view: 'tabs', tab: 'settings' })}
    />
  ) : nav.view === 'devices' ? (
    <DevicesScreen
      aura={aura}
      openScannerOnMount={nav.openScanner}
      onBack={goBackToTabs}
      onOpenConversation={(id) => openConversation(id, 'history')}
    />
  ) : (
    <TabsHome
      aura={aura}
      tab={nav.tab}
      onTabChange={(tab) => setNav({ view: 'tabs', tab })}
      onOpenSession={openConversation}
      onStartSession={(capture) => void startSession('understand', capture)}
      onOpenDevices={(fromTab, openScanner) => openDevices(fromTab, openScanner)}
      orb={orb}
      onOpenScreenOrb={() => setOrbSheetOpen(true)}
    />
  )

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScreenTransition screenKey={screenKey}>{screen}</ScreenTransition>
      <ScreenOrbSheet visible={orbSheetOpen} orb={orb} onClose={() => setOrbSheetOpen(false)} />
      <ToastStack toasts={aura.toasts} onDismiss={aura.dismissToast} />
    </View>
  )
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_500: Bricolage500,
    BricolageGrotesque_600: Bricolage600,
    BricolageGrotesque_700: Bricolage700,
    BricolageGrotesque_800: Bricolage800,
    InstrumentSans_400: Instrument400,
    InstrumentSans_500: Instrument500,
    InstrumentSans_600: Instrument600,
    InstrumentSans_700: Instrument700
  })
  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.fontBoot}>
        <StatusBar style="light" />
      </View>
    )
  }
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: c.canvas
  },
  fontBoot: {
    flex: 1,
    backgroundColor: c.canvas
  },
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
    gap: spacing.sm,
    backgroundColor: c.canvas
  },
  bootMark: {
    width: 116,
    height: 116,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.paperRaised,
    borderWidth: 1,
    borderColor: c.rule,
    marginBottom: spacing.lg
  },
  bootTitle: { textAlign: 'center' },
  bootTagline: { color: c.cobalt, textAlign: 'center' },
  bootError: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.danger,
    backgroundColor: c.dangerMuted,
    maxWidth: 340,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  bootLoading: {
    marginTop: spacing.xl,
    width: 164
  },
  bootNote: { marginTop: spacing.lg, textAlign: 'center' }
})
