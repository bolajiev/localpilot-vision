/**
 * Lightweight perceptual screen-change signature used by the capture cache.
 * Pure helpers so they can be unit-tested without Electron.
 */
export const SCREEN_THUMB_WIDTH = 16
export const SCREEN_THUMB_HEIGHT = 16
export const SCREEN_CHANGE_MIN_FRACTION = 0.03
export const SCREEN_PIXEL_DELTA_THRESHOLD = 18

/** Convert a 16x16 BGRA bitmap (Electron NativeImage.toBitmap) into a hex luminance signature. */
export function luminanceSignatureFromBitmap(
  bitmap: Uint8Array,
  width = SCREEN_THUMB_WIDTH,
  height = SCREEN_THUMB_HEIGHT
): string {
  const pixels = width * height
  if (bitmap.length < pixels * 4) {
    throw new Error(`Expected at least ${pixels * 4} bytes of bitmap data, received ${bitmap.length}`)
  }
  let signature = ''
  for (let index = 0; index < pixels; index += 1) {
    const offset = index * 4
    const blue = bitmap[offset] ?? 0
    const green = bitmap[offset + 1] ?? 0
    const red = bitmap[offset + 2] ?? 0
    const luminance = Math.round(0.299 * red + 0.587 * green + 0.114 * blue)
    signature += luminance.toString(16).padStart(2, '0')
  }
  return signature
}

/** Fraction (0..1) of sampled pixels whose luminance changed significantly. */
export function screenDifference(previous: string, next: string): number {
  if (!previous || !next || previous.length !== next.length || previous.length % 2 !== 0) return 1
  let changed = 0
  let total = 0
  for (let index = 0; index < previous.length; index += 2) {
    const a = Number.parseInt(previous.slice(index, index + 2), 16)
    const b = Number.parseInt(next.slice(index, index + 2), 16)
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 1
    total += 1
    if (Math.abs(a - b) >= SCREEN_PIXEL_DELTA_THRESHOLD) changed += 1
  }
  return total === 0 ? 1 : changed / total
}

export function isSignificantScreenChange(
  previous: string,
  next: string,
  threshold = SCREEN_CHANGE_MIN_FRACTION
): boolean {
  return screenDifference(previous, next) >= threshold
}
