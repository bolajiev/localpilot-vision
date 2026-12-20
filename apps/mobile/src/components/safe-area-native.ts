// Native safe-area implementation. Loaded lazily by `safe-area.tsx` only when
// the installed binary contains the RNCSafeAreaContext native module, so the
// same JS bundle can ship over the air to older binaries that predate it.
export { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
