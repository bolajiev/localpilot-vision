import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle
} from 'react-native'
import { colors, motion } from '../theme'

const c = colors

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export type TransitionMode = 'fade' | 'push' | 'pop' | 'forward' | 'back'

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    let alive = true
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((value) => {
        if (alive) setReduced(Boolean(value))
      })
      .catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (value: boolean) => {
      setReduced(Boolean(value))
    })
    return () => {
      alive = false
      subscription?.remove?.()
    }
  }, [])
  return reduced
}

/**
 * Tap feedback with a short spring scale. Used for the capture circles, quiet
 * rows and list items so a press has tactile motion before any navigation.
 */
export function PressableScale({
  children,
  onPress,
  style,
  disabled = false,
  scaleTo = 0.94,
  accessibilityRole,
  accessibilityLabel,
  accessibilityState,
  hitSlop,
  testID
}: {
  children: ReactNode
  onPress: () => void
  style?: StyleProp<ViewStyle>
  disabled?: boolean
  scaleTo?: number
  accessibilityRole?: PressableProps['accessibilityRole']
  accessibilityLabel?: string
  accessibilityState?: PressableProps['accessibilityState']
  hitSlop?: PressableProps['hitSlop']
  testID?: string
}) {
  const reduced = useReducedMotion()
  const scale = useRef(new Animated.Value(1)).current

  const springTo = (value: number) => {
    if (reduced) {
      scale.setValue(value)
      return
    }
    Animated.spring(scale, {
      toValue: value,
      useNativeDriver: true,
      speed: 30,
      bounciness: 0
    }).start()
  }

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => {
        if (!disabled) springTo(scaleTo)
      }}
      onPressOut={() => springTo(1)}
      hitSlop={hitSlop}
      testID={testID}
      style={[style, { transform: [{ scale }] }] as any}
    >
      {children}
    </AnimatedPressable>
  )
}

/** Fade + tiny vertical reveal for content that appears after an action. */
export function Reveal({
  children,
  delay = 0,
  distance = 10,
  style
}: {
  children: ReactNode
  delay?: number
  distance?: number
  style?: StyleProp<ViewStyle>
}) {
  const reduced = useReducedMotion()
  const progress = useRef(new Animated.Value(1)).current

  useLayoutEffect(() => {
    if (reduced) {
      progress.setValue(1)
      return
    }
    progress.setValue(0)
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: motion.gentle,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true
    })
    animation.start()
    return () => animation.stop()
  }, [delay, progress, reduced])

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [distance, 0]
              })
            }
          ]
        }
      ]}
    >
      {children}
    </Animated.View>
  )
}

function inferMode(fromKey: string, toKey: string): TransitionMode {
  if (fromKey === toKey || fromKey === 'welcome' || toKey === 'welcome') return 'fade'
  const fromSession = fromKey.startsWith('session:')
  const toSession = toKey.startsWith('session:')
  if (toSession && !fromSession) return 'push'
  if (fromSession && !toSession) return 'pop'
  const fromDevices = fromKey.startsWith('devices:')
  const toDevices = toKey.startsWith('devices:')
  if (toDevices && !fromDevices) return 'push'
  if (fromDevices && !toDevices) return 'pop'
  const order: Record<string, number> = { 'tab:assistant': 0, 'tab:history': 1, 'tab:settings': 2 }
  if (fromKey in order && toKey in order) return (order[toKey] ?? 0) > (order[fromKey] ?? 0) ? 'forward' : 'back'
  return 'fade'
}

function timingFor(mode: TransitionMode): number {
  return mode === 'fade' ? motion.base : motion.gentle
}

function translateFor(mode: TransitionMode, value: Animated.Value, outgoing: boolean): Animated.AnimatedInterpolation<number> | number {
  if (mode === 'push') {
    return value.interpolate({ inputRange: [0, 1], outputRange: outgoing ? [0, -10] : [28, 0] })
  }
  if (mode === 'pop') {
    return value.interpolate({ inputRange: [0, 1], outputRange: outgoing ? [0, 28] : [-14, 0] })
  }
  if (mode === 'forward') {
    return value.interpolate({ inputRange: [0, 1], outputRange: outgoing ? [0, -14] : [20, 0] })
  }
  if (mode === 'back') {
    return value.interpolate({ inputRange: [0, 1], outputRange: outgoing ? [0, 14] : [-20, 0] })
  }
  return 0
}

/**
 * Keeps the outgoing screen mounted while the incoming screen eases in, then
 * drops it. This is a tiny two-layer stack (no navigation dependency) and keeps
 * tab switches and capture -> session moves fluid instead of snapping.
 */
export function ScreenTransition({ screenKey, children }: { screenKey: string; children: ReactNode }) {
  const reduced = useReducedMotion()
  const progress = useRef(new Animated.Value(1)).current
  const lastKeyRef = useRef(screenKey)
  const lastNodeRef = useRef<ReactNode>(children)
  const [transition, setTransition] = useState<{
    seq: number
    fromKey: string
    fromNode: ReactNode
    mode: TransitionMode
    showFrom: boolean
  }>({
    seq: 0,
    fromKey: '',
    fromNode: null,
    mode: 'fade',
    showFrom: false
  })

  if (lastKeyRef.current === screenKey) {
    lastNodeRef.current = children
  } else {
    const fromKey = lastKeyRef.current
    const fromNode = lastNodeRef.current
    const nextMode = reduced ? 'fade' : inferMode(fromKey, screenKey)
    lastKeyRef.current = screenKey
    lastNodeRef.current = children
    setTransition((previous) => ({
      seq: previous.seq + 1,
      fromKey,
      fromNode,
      mode: nextMode,
      showFrom: !reduced
    }))
  }

  useLayoutEffect(() => {
    if (transition.seq === 0 || !transition.showFrom) return
    const { seq, mode: transitionMode } = transition
    if (reduced) {
      progress.setValue(1)
      setTransition((previous) => (previous.seq === seq ? { ...previous, showFrom: false } : previous))
      return
    }
    progress.setValue(0)
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: timingFor(transitionMode),
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true
    })
    animation.start(({ finished }) => {
      if (finished) {
        setTransition((previous) => (previous.seq === seq ? { ...previous, showFrom: false } : previous))
      }
    })
    return () => animation.stop()
  }, [progress, reduced, transition.seq, transition.mode, transition.showFrom])

  if (reduced) {
    return <View style={styles.stack}>{children}</View>
  }

  const mode = transition.mode
  const outgoingTranslateY = transition.showFrom && (mode === 'push' || mode === 'pop') ? translateFor(mode, progress, true) : 0
  const outgoingTranslateX = transition.showFrom && (mode === 'forward' || mode === 'back') ? translateFor(mode, progress, true) : 0
  const currentTranslateY = mode === 'push' || mode === 'pop' ? translateFor(mode, progress, false) : 0
  const currentTranslateX = mode === 'forward' || mode === 'back' ? translateFor(mode, progress, false) : 0

  return (
    <View style={styles.stack}>
      {transition.showFrom ? (
        <Animated.View
          key={`out-${transition.fromKey}-${transition.seq}`}
          pointerEvents="none"
          style={[
            styles.layer,
            {
              opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              transform: [{ translateY: outgoingTranslateY }, { translateX: outgoingTranslateX }]
            }
          ]}
        >
          {transition.fromNode}
        </Animated.View>
      ) : null}
      <Animated.View
        key={`in-${screenKey}`}
        style={[
          styles.layer,
          {
            opacity: progress,
            transform: [{ translateY: currentTranslateY }, { translateX: currentTranslateX }]
          }
        ]}
      >
        {children}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  stack: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: c.canvas
  },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: c.canvas
  }
})
