import { useEffect, useState } from 'react'
import { Keyboard, Platform } from 'react-native'

/**
 * Android 15+ runs edge-to-edge (targetSdk 36), where the window no longer
 * resizes for the IME. React Native reports the keyboard height without the
 * system navigation bar; root padding plus the screen's own bottom inset clears
 * the keyboard. Older Android releases still resize the window (adjustResize),
 * so they need no extra padding.
 */
export function useAndroidKeyboardInset(): number {
  const edgeToEdge = Platform.OS === 'android' && Number(Platform.Version) >= 35
  const [inset, setInset] = useState(0)

  useEffect(() => {
    if (!edgeToEdge) return
    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      const height = event.endCoordinates?.height ?? 0
      setInset(Math.max(0, Math.round(height)))
    })
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setInset(0))
    return () => {
      showSub.remove()
      hideSub.remove()
    }
  }, [edgeToEdge])

  return edgeToEdge ? inset : 0
}
