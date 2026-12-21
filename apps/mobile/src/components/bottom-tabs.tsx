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
  indicator: {
    position: 'absolute',
    left: spacing.xs,
    top: spacing.xs,
    bottom: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: c.surfaceRaised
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
