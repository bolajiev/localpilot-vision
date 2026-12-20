import { useCallback, useEffect, useState } from 'react'
import { BackHandler, DevSettings, StyleSheet, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import type { CapabilityPreset } from '@aura/schemas'
import { colors, radii, spacing } from './src/theme'
import { useAuraMobile, type AuraMobileController } from './src/hooks/useAuraMobile'
import { BottomTabs } from './src/components/bottom-tabs'
import { Icon } from './src/components/icon'
import { AppButton, AppText, ProgressBar, ToastStack } from './src/components/ui'
import { WelcomeScreen } from './src/screens/WelcomeScreen'
import { ChatsScreen } from './src/screens/ChatsScreen'
import { ConversationScreen } from './src/screens/ConversationScreen'
import { DevicesScreen } from './src/screens/DevicesScreen'
import { SettingsScreen } from './src/screens/SettingsScreen'
import type { TabKey } from './src/types'

const c = colors

type NavState =
  | { view: 'tabs'; tab: TabKey }
  | { view: 'conversation'; conversationId: string; returnTab: TabKey }

function BootScreen({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.boot, { paddingTop: insets.top + spacing.xxxl, paddingBottom: insets.bottom + spacing.xxl }]}>
      <View style={styles.bootMark}>
        <Icon name="aperture-outline" size={28} color={c.accent} />
      </View>
      <AppText variant="heading" style={styles.bootTitle}>
        AURA
      </AppText>
      <AppText variant="subhead">Local-first visual assistant</AppText>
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
        <View style={styles.bootLoading} accessibilityLabel="Opening AURA">
          <ProgressBar />
        </View>
      )}
    </View>
  )
}

function TabsHome({
  aura,
  tab,
  onTabChange,
  onOpenConversation,
  onStartConversation
}: {
  aura: AuraMobileController
  tab: TabKey
  onTabChange: (tab: TabKey) => void
  onOpenConversation: (conversationId: string, fromTab: TabKey) => void
  onStartConversation: (preset: CapabilityPreset) => void
}) {
  const handoffCount =
    aura.auth.status === 'signed_in'
      ? aura.handoffs.filter((handoff) => handoff.status === 'available' || handoff.status === 'pending').length
      : 0
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {tab === 'chats' ? (
          <ChatsScreen
            aura={aura}
            onOpenConversation={(id) => onOpenConversation(id, 'chats')}
            onOpenDevices={() => onTabChange('devices')}
            onOpenSettings={() => onTabChange('settings')}
            onStartConversation={onStartConversation}
          />
        ) : tab === 'devices' ? (
          <DevicesScreen aura={aura} onOpenConversation={(id) => onOpenConversation(id, 'devices')} />
        ) : (
          <SettingsScreen aura={aura} onOpenDevices={() => onTabChange('devices')} />
        )}
      </View>
      <BottomTabs active={tab} onChange={onTabChange} handoffCount={handoffCount} />
    </View>
  )
}

function AppContent() {
  const aura = useAuraMobile()
  const [nav, setNav] = useState<NavState>({ view: 'tabs', tab: 'chats' })

  const goBackToTabs = useCallback(() => {
    setNav((previous) =>
      previous.view === 'conversation' ? { view: 'tabs', tab: previous.returnTab } : previous
    )
  }, [])

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (nav.view === 'conversation') {
        goBackToTabs()
        return true
      }
      return false
    })
    return () => subscription.remove()
  }, [goBackToTabs, nav.view])

  // If a conversation disappears while open (deleted elsewhere, cleared data), return to tabs.
  useEffect(() => {
    if (nav.view !== 'conversation' || !aura.data) return
    const exists = aura.data.conversations.some((conversation) => conversation.id === nav.conversationId && !conversation.deletedAt)
    if (!exists) {
      setNav({ view: 'tabs', tab: nav.returnTab })
    }
  }, [aura.data, nav])

  const openConversation = useCallback((conversationId: string, fromTab: TabKey) => {
    setNav({ view: 'conversation', conversationId, returnTab: fromTab })
  }, [])

  const startConversation = useCallback(
    (preset: CapabilityPreset) => {
      const id = aura.startConversation(preset)
      if (id) setNav({ view: 'conversation', conversationId: id, returnTab: 'chats' })
    },
    [aura]
  )

  const onboarded = Boolean(aura.data?.settings.onboarded)
  const showBoot = aura.loading || (!aura.data && !aura.loadError)

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {showBoot ? (
        <BootScreen error={aura.loadError} onRetry={() => DevSettings.reload()} />
      ) : !aura.data ? (
        <BootScreen
          error={aura.loadError ?? 'AURA could not open its local data store on this phone.'}
          onRetry={() => DevSettings.reload()}
        />
      ) : !onboarded ? (
        <WelcomeScreen aura={aura} onStart={startConversation} />
      ) : nav.view === 'conversation' ? (
        <ConversationScreen
          aura={aura}
          conversationId={nav.conversationId}
          onBack={goBackToTabs}
          onOpenDevices={() => setNav({ view: 'tabs', tab: 'devices' })}
          onOpenSettings={() => setNav({ view: 'tabs', tab: 'settings' })}
        />
      ) : (
        <TabsHome
          aura={aura}
          tab={nav.tab}
          onTabChange={(tab) => setNav({ view: 'tabs', tab })}
          onOpenConversation={openConversation}
          onStartConversation={startConversation}
        />
      )}
      <ToastStack toasts={aura.toasts} onDismiss={aura.dismissToast} />
    </View>
  )
}

export default function App() {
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
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
    gap: spacing.sm
  },
  bootMark: {
    width: 64,
    height: 64,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accentMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderAccent,
    marginBottom: spacing.md
  },
  bootTitle: { letterSpacing: 3, fontWeight: '700' },
  bootError: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderAccent,
    backgroundColor: c.dangerMuted,
    maxWidth: 340,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  bootLoading: {
    marginTop: spacing.xl,
    width: 140
  }
})
