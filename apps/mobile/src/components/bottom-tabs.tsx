import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from './safe-area'
import { colors, radii, spacing } from '../theme'
import type { TabKey } from '../types'
import { Icon, type IconName } from './icon'
import { AppText } from './ui'
import { useReducedMotion } from './motion'

const c = colors

const TABS: Array<{ key: TabKey; label: string; icon: IconName; activeIcon: IconName }> = [
  { key: 'assistant', label: 'Assistant', icon: 'aperture-outline', activeIcon: 'aperture' },
  { key: 'history', label: 'History', icon: 'file-tray-outline', activeIcon: 'file-tray' },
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
  const reduced = useReducedMotion()
  const activeIndex = Math.max(
    0,
    TABS.findIndex((tab) => tab.key === active)
  )
  const position = useRef(new Animated.Value(activeIndex)).current
  const [barWidth, setBarWidth] = useState(0)

  useEffect(() => {
    if (reduced) {
      position.setValue(activeIndex)
      return
    }
    const animation = Animated.spring(position, {
      toValue: activeIndex,
      useNativeDriver: true,
      speed: 18,
      bounciness: 3
    })
    animation.start()
    return () => animation.stop()
  }, [activeIndex, position, reduced])

  const tabWidth =
    barWidth > 0 ? (barWidth - spacing.xs * 2 - spacing.xxs * (TABS.length - 1)) / TABS.length : 0
  const translateX = position.interpolate({
    inputRange: TABS.map((_, index) => index),
    outputRange: TABS.map((_, index) => index * (tabWidth + spacing.xxs))
  })

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      <View
        style={styles.bar}
        accessibilityRole="tablist"
        onLayout={(event) => setBarWidth(Math.round(event.nativeEvent.layout.width))}
      >
        {tabWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicator,
              {
                width: tabWidth,
                transform: [{ translateX }]
              }
            ]}
          />
        ) : null}
        {TABS.map((tab) => {
          const selected = tab.key === active
          const badge = tab.key === 'assistant' ? handoffCount : 0
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected }}
              onPress={() => onChange(tab.key)}
              style={({ pressed }) => [styles.tab, pressed && { opacity: 0.72 }]}
            >
              <View style={styles.iconWrap}>
                <Icon
                  name={selected ? tab.activeIcon : tab.icon}
                  size={21}
                  color={selected ? c.ink : c.textMuted}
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
    backgroundColor: c.paper,
    paddingHorizontal: spacing.md
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.xxs,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderColor: c.rule,
    backgroundColor: c.paper
  },
  indicator: {
    position: 'absolute',
    left: spacing.xs,
    top: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: c.orange
  },
  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.xs
  },
  tabLabelActive: { color: c.ink },
  iconWrap: { width: 34, height: 24, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.sm,
    backgroundColor: c.orange,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
