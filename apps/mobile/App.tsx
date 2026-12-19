import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  BackHandler,
  DevSettings,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar as NativeStatusBar,
  StyleSheet,
  Text,
  View
} from 'react-native'
import { StatusBar } from 'expo-status-bar'
import type { CapabilityPreset } from '@aura/schemas'
import { theme } from './src/theme'
import { useAuraMobile, type AuraMobileController } from './src/hooks/useAuraMobile'
import { ToastStack } from './src/components/ui'
import { WelcomeScreen } from './src/screens/WelcomeScreen'
import { ChatsScreen } from './src/screens/ChatsScreen'
import { ConversationScreen } from './src/screens/ConversationScreen'
import { DevicesScreen } from './src/screens/DevicesScreen'
import { SettingsScreen } from './src/screens/SettingsScreen'
import type { TabKey } from './src/types'

const c = theme.colors

type NavState =
  | { view: 'tabs'; tab: TabKey }
  | { view: 'conversation'; conversationId: string; returnTab: TabKey }

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'chats', label: 'Chats' },
  { key: 'devices', label: 'Devices' },
  { key: 'settings', label: 'Settings' }
]

function BootScreen({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  return (
    <View style={styles.boot}>
      <View style={styles.bootMark}>
        <Text style={{ color: c.accent, fontSize: 26, fontWeight: '800' }}>A</Text>
      </View>
      <Text style={styles.bootTitle}>AURA</Text>
      <Text style={styles.bootSub}>Local-first visual assistant</Text>
      {error ? (
        <>
          <View style={styles.bootError}>
            <Text style={{ color: c.danger, fontSize: 13.5, lineHeight: 20, textAlign: 'center' }}>{error}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={onRetry} style={styles.bootButton}>
            <Text style={{ color: c.onAccent, fontSize: 14, fontWeight: '700' }}>Try again</Text>
          </Pressable>
        </>
      ) : (
        <ActivityIndicator style={{ marginTop: 10 }} color={c.accent} />
      )}
    </View>
  )
}

function BottomTabs({
  active,
  onChange,
  handoffCount
}: {
  active: TabKey
  onChange: (tab: TabKey) => void
  handoffCount: number
}) {
  return (
    <View style={styles.tabBar} accessibilityRole="tablist">
      {TABS.map((tab) => {
        const selected = tab.key === active
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(tab.key)}
            style={({ pressed }) => [styles.tabItem, pressed && { opacity: 0.75 }]}
          >
            <View style={[styles.tabPill, selected && styles.tabPillActive]}>
              <Text style={[styles.tabLabel, selected && styles.tabLabelActive]}>{tab.label}</Text>
              {tab.key === 'devices' && handoffCount > 0 ? (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{handoffCount > 9 ? '9+' : String(handoffCount)}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        )
      })}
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
  const handoffCount = aura.auth.status === 'signed_in' ? aura.handoffs.filter((h) => h.status !== 'revoked').length : 0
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

export default function App() {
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
    <SafeAreaView style={styles.root}>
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
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: c.canvas,
    paddingTop: Platform.OS === 'android' ? NativeStatusBar.currentHeight ?? 0 : 0
  },
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 6
  },
  bootMark: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accentMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 243, 0.35)',
    marginBottom: 6
  },
  bootTitle: { color: c.text, fontSize: 22, fontWeight: '800', letterSpacing: 3 },
  bootSub: { color: c.textFaint, fontSize: 12.5, letterSpacing: 0.2 },
  bootError: {
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 243, 0.3)',
    backgroundColor: c.dangerMuted,
    maxWidth: 320
  },
  bootButton: {
    marginTop: 10,
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accent
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: c.border,
    backgroundColor: c.surface,
    paddingHorizontal: 10,
    paddingTop: 7,
    paddingBottom: Platform.OS === 'ios' ? 8 : 10,
    gap: 6
  },
  tabItem: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    minWidth: 78
  },
  tabPillActive: { backgroundColor: c.surfaceRaised, borderWidth: 1, borderColor: c.borderStrong },
  tabLabel: { color: c.textFaint, fontSize: 12.5, fontWeight: '600' },
  tabLabelActive: { color: c.text },
  tabBadge: {
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accent
  },
  tabBadgeText: { color: c.onAccent, fontSize: 10, fontWeight: '800' }
})
