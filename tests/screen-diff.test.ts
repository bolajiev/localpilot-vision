import { describe, expect, it } from 'vitest'
import {
  isSignificantScreenChange,
  luminanceSignatureFromBitmap,
  screenDifference,
  SCREEN_THUMB_HEIGHT,
  SCREEN_THUMB_WIDTH
} from '../apps/desktop/electron/main/screen-diff'

function solidBitmap(r: number, g: number, b: number): Uint8Array {
  const buffer = new Uint8Array(SCREEN_THUMB_WIDTH * SCREEN_THUMB_HEIGHT * 4)
  for (let index = 0; index < SCREEN_THUMB_WIDTH * SCREEN_THUMB_HEIGHT; index += 1) {
    buffer[index * 4] = b
    buffer[index * 4 + 1] = g
    buffer[index * 4 + 2] = r
    buffer[index * 4 + 3] = 255
  }
  return buffer
}

describe('screen change detection signature', () => {
  it('builds a 16x16 luminance signature and detects identical frames', () => {
    const frame = luminanceSignatureFromBitmap(solidBitmap(30, 30, 30))
    expect(frame).toHaveLength(SCREEN_THUMB_WIDTH * SCREEN_THUMB_HEIGHT * 2)
    expect(screenDifference(frame, frame)).toBe(0)
    expect(isSignificantScreenChange(frame, frame)).toBe(false)
  })

  it('flags meaningful visual changes and ignores tiny pixel noise', () => {
    const dark = solidBitmap(20, 20, 20)
    const bright = solidBitmap(220, 220, 220)
    const noisy = solidBitmap(20, 20, 20)
    noisy[0] = 60
    noisy[1] = 60
    noisy[2] = 60
    const a = luminanceSignatureFromBitmap(dark)
    const b = luminanceSignatureFromBitmap(bright)
    const c = luminanceSignatureFromBitmap(noisy)
    expect(screenDifference(a, b)).toBe(1)
    expect(isSignificantScreenChange(a, b)).toBe(true)
    expect(screenDifference(a, c)).toBeLessThan(0.03)
    expect(isSignificantScreenChange(a, c)).toBe(false)
  })

  it('returns a full difference for missing or mismatched signatures', () => {
    expect(screenDifference('', '00')).toBe(1)
    expect(screenDifference('00', '0000')).toBe(1)
    expect(screenDifference('zz', '00')).toBe(1)
    expect(() => luminanceSignatureFromBitmap(new Uint8Array(4))).toThrow(/bitmap data/)
  })
})
