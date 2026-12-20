import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, radii, spacing } from '../theme'
import type { TabKey } from '../types'
import { Icon, type IconName } from './icon'
import { AppText } from './ui'

const c = colors

const TABS: Array<{ key: TabKey; label: string; icon: IconName; activeIcon: IconName }> = [
  { key: 'chats', label: 'Chats', icon: 'chatbubbles-outline', activeIcon: 'chatbubbles' },
  { key: 'devices', label: 'Devices', icon: 'phone-portrait-outline', activeIcon: 'phone-portrait' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline', activeIcon: 'settings' }
]

export function BottomTabs({
  active,
  onChange,
  handoffCount
}: {
  active: TabKey
  onChange: (tab: TabKey) => void
  handoffCount: number
}) {
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}
      accessibilityRole="tablist"
    >
      {TABS.map((tab) => {
        const selected = tab.key === active
        const badge = tab.key === 'devices' ? handoffCount : 0
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(tab.key)}
            style={({ pressed }) => [styles.tab, pressed && { opacity: 0.65 }]}
          >
            <View style={styles.iconWrap}>
              <Icon name={selected ? tab.activeIcon : tab.icon} size={23} color={selected ? c.text : c.textFaint} />
              {badge > 0 ? (
                <View style={styles.badge}>
                  <AppText variant="badge" tone="inverted">
                    {badge > 9 ? '9+' : String(badge)}
                  </AppText>
                </View>
              ) : null}
            </View>
            <AppText variant="tabLabel" style={selected ? { color: c.text } : undefined}>
              {tab.label}
            </AppText>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.borderSubtle,
    backgroundColor: c.surface,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    gap: spacing.xs
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs + 1
  },
  iconWrap: { width: 34, height: 26, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -2,
    minWidth: 17,
    height: 17,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: c.accent,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
