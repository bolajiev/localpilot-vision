import type { ComponentProps } from 'react'
import Ionicons from '@expo/vector-icons/Ionicons'
import { colors } from '../theme'

export type IconName = ComponentProps<typeof Ionicons>['name']

/** One monochrome icon family across iOS and Android (Ionicons). */
export function Icon({
  name,
  size = 20,
  color = colors.textMuted
}: {
  name: IconName
  size?: number
  color?: string
}) {
  return <Ionicons name={name} size={size} color={color} />
}
