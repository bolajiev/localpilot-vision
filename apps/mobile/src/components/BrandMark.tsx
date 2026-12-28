import { StyleSheet, View } from 'react-native'
import { colors, radii } from '../theme'

/**
 * Daylights Optics mark in pure React Native views (no native SVG dependency,
 * safe for JS-only OTA updates on existing binaries). An open ink lens ring,
 * a signal-orange sun nested in the opening, and a cobalt arc of understanding.
 */
export function BrandMark({
  size = 36,
  ring = colors.ink,
  sun = colors.orange,
  arc = colors.cobalt,
  cutout = colors.paper
}: {
  size?: number
  ring?: string
  sun?: string
  arc?: string
  cutout?: string
}) {
  const stroke = Math.max(1.6, size * 0.072)
  const halo = size * 0.36
  const sunSize = size * 0.21
  const inset = size * 0.1
  const arcInset = size * 0.24
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View
        style={[
          styles.ring,
          {
            top: inset,
            left: inset,
            right: inset,
            bottom: inset,
            borderWidth: stroke,
            borderColor: ring,
            borderRadius: radii.full
          }
        ]}
      />
      <View
        style={[
          styles.arc,
          {
            left: arcInset,
            top: arcInset,
            width: size - arcInset * 2,
            height: size - arcInset * 2,
            borderWidth: Math.max(1.5, size * 0.056),
            borderColor: arc,
            borderRightColor: 'transparent',
            borderBottomColor: 'transparent',
            borderRadius: radii.full
          }
        ]}
      />
      <View
        style={{
          position: 'absolute',
          right: size * 0.025,
          top: size * 0.025,
          width: halo,
          height: halo,
          borderRadius: radii.full,
          backgroundColor: cutout,
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <View style={{ width: sunSize, height: sunSize, borderRadius: radii.full, backgroundColor: sun }} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  ring: {
    position: 'absolute'
  },
  arc: {
    position: 'absolute',
    transform: [{ rotate: '-12deg' }]
  }
})
