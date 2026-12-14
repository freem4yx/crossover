import { describe, expect, test } from 'vitest'
import {
  bounds,
  createViewport,
  formatNumber,
  formatTick,
  MAX_SCALE,
  MIN_SCALE,
  niceStep,
  panBy,
  screenToWorld,
  worldToScreen,
  zoomAt,
} from '@/plot/viewport'

describe('Viewport', () => {
  test('creates a default x ∈ [-10, 10] window', () => {
    const vp = createViewport(800)
    const range = bounds(vp, 800, 400)
    expect(vp).toEqual({ cx: 0, cy: 0, scale: 0.025 })
    expect(range.xMin).toBeCloseTo(-10)
    expect(range.xMax).toBeCloseTo(10)
    expect(range.yMin).toBeCloseTo(-5)
    expect(range.yMax).toBeCloseTo(5)
  })

  test('worldToScreen and screenToWorld reverse each other', () => {
    const vp = createViewport(800)
    const screen = worldToScreen(vp, 800, 400, 2, 3)
    expect(screen).toEqual({ sx: 480, sy: 80 })
    expect(screenToWorld(vp, 800, 400, screen.sx, screen.sy)).toEqual({
      x: 2,
      y: 3,
    })
  })

  test('zoomAt keeps the world point under the anchor fixed', () => {
    const vp = createViewport(800)
    const before = screenToWorld(vp, 800, 400, 600, 100)
    const zoomed = zoomAt(vp, 800, 400, 600, 100, 2)
    const after = screenToWorld(zoomed, 800, 400, 600, 100)
    expect(zoomed.scale).toBeCloseTo(0.05)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  test('zoomAt clamps the scale', () => {
    const vp = createViewport(800)
    expect(zoomAt(vp, 800, 400, 0, 0, 1e9).scale).toBe(MAX_SCALE)
    expect(zoomAt(vp, 800, 400, 0, 0, 1e-20).scale).toBe(MIN_SCALE)
  })

  test('panBy moves the center opposite to the drag direction', () => {
    const vp = createViewport(800)
    expect(panBy(vp, 10, 20)).toEqual({ cx: -0.25, cy: 0.5, scale: 0.025 })
  })

  test('niceStep returns 1, 2 or 5 times a power of ten', () => {
    expect(niceStep(1.5)).toBe(2)
    expect(niceStep(4)).toBe(5)
    expect(niceStep(8)).toBe(10)
    expect(niceStep(0.3)).toBe(0.5)
    expect(niceStep(0)).toBe(1)
  })

  test('formatNumber uses four significant digits and handles non-finite values', () => {
    expect(formatNumber(Number.NaN)).toBe('—')
    expect(formatNumber(0)).toBe('0')
    expect(formatNumber(1.234567)).toBe('1.235')
    expect(formatNumber(0.00001)).toBe('1.000e-5')
  })

  test('formatTick respects the grid step precision', () => {
    expect(formatTick(0, 0.1)).toBe('0')
    expect(formatTick(1.234, 0.1)).toBe('1.2')
    expect(formatTick(12.34, 5)).toBe('12')
  })
})
