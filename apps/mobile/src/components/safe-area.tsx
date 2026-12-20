import { createContext, useContext, useMemo, type ReactNode } from 'react'
import {
  Platform,
  StatusBar,
  StyleSheet,
  TurboModuleRegistry,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle
} from 'react-native'

export interface EdgeInsets {
  top: number
  bottom: number
  left: number
  right: number
}

type NativeSafeArea = typeof import('./safe-area-native')

function hasNativeSafeAreaContext(): boolean {
  try {
    return Boolean(TurboModuleRegistry.get('RNCSafeAreaContext'))
  } catch {
    return false
  }
}

// Optional native module: the 0.1.0 preview binary predates
// react-native-safe-area-context, and OTA JS must not require native code that
// is absent there. Newer binaries get native insets; older ones use the
// JS fallback below. The check is a module-level constant, so provider and
// hook identity never change between renders.
const nativeSafeArea: NativeSafeArea | null = hasNativeSafeAreaContext()
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./safe-area-native')
  : null

const FALLBACK_ANDROID_TOP = 24
const FALLBACK_ANDROID_BOTTOM = 16

const FallbackInsetsContext = createContext<EdgeInsets>({
  top: 0,
  bottom: 0,
  left: 0,
  right: 0
})

function useFallbackInsets(): EdgeInsets {
  return useContext(FallbackInsetsContext)
}

const useResolvedSafeAreaInsets: () => EdgeInsets = nativeSafeArea
  ? nativeSafeArea.useSafeAreaInsets
  : useFallbackInsets

function FallbackSafeAreaProvider({
  children,
  style
}: {
  children?: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const window = useWindowDimensions()
  const top =
    Platform.OS === 'android' ? (StatusBar.currentHeight ?? FALLBACK_ANDROID_TOP) : 0
  const bottom = Platform.OS === 'android' ? FALLBACK_ANDROID_BOTTOM : 0
  const insets = useMemo<EdgeInsets>(
    () => ({ top, bottom, left: 0, right: 0 }),
    [top, bottom, window.width, window.height]
  )
  return (
    <FallbackInsetsContext.Provider value={insets}>
      <View style={[styles.fill, style]}>{children}</View>
    </FallbackInsetsContext.Provider>
  )
}

export function SafeAreaProvider({
  children,
  style
}: {
  children?: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  if (nativeSafeArea) {
    const NativeProvider = nativeSafeArea.SafeAreaProvider
    return <NativeProvider style={style}>{children}</NativeProvider>
  }
  return <FallbackSafeAreaProvider style={style}>{children}</FallbackSafeAreaProvider>
}

export function useSafeAreaInsets(): EdgeInsets {
  return useResolvedSafeAreaInsets()
}

const styles = StyleSheet.create({
  fill: { flex: 1 }
})
