import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from './safe-area'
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
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      <View style={styles.bar} accessibilityRole="tablist">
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
              style={({ pressed }) => [
                styles.tab,
                selected && styles.tabActive,
                pressed && { opacity: 0.72 }
              ]}
            >
              <View style={styles.iconWrap}>
                <Icon
                  name={selected ? tab.activeIcon : tab.icon}
                  size={21}
                  color={selected ? c.text : c.textFaint}
                />
                {badge > 0 ? (
                  <View style={styles.badge}>
                    <AppText variant="badge" tone="inverted">
                      {badge > 9 ? '9+' : String(badge)}
                    </AppText>
                  </View>
                ) : null}
              </View>
              <AppText
                variant="tabLabel"
                style={selected ? styles.tabLabelActive : undefined}
              >
                {tab.label}
              </AppText>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: c.canvas,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.xxs,
    padding: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    borderRadius: radii.lg,
    backgroundColor: c.surface
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    borderRadius: radii.md,
    paddingVertical: spacing.xs
  },
  tabActive: {
    backgroundColor: c.surfaceRaised
  },
  tabLabelActive: { color: c.text },
  iconWrap: { width: 34, height: 24, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -3,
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
