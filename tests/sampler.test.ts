/** Plot sampling tests: discontinuities and domain boundaries. */
import { describe, expect, test } from 'vitest'
import { compile } from '@/math/parser'
import { createViewport } from '@/plot/viewport'
import { sampleCurve } from '@/plot/sampler'

const vp = createViewport(800)

describe('Curve sampling', () => {
  test('sin(x) is sampled as one continuous piece', () => {
    const segments = sampleCurve(compile('sin(x)'), vp, 800, 400)
    expect(segments).toHaveLength(1)
    expect(segments[0].length).toBeGreaterThan(100)
  })

  test('1/x is split at the asymptote x = 0', () => {
    const segments = sampleCurve(compile('1/x'), vp, 800, 400)
    expect(segments.length).toBeGreaterThanOrEqual(2)
    for (const segment of segments) {
      for (const point of segment) {
        expect(Number.isFinite(point.x)).toBe(true)
        expect(Number.isFinite(point.y)).toBe(true)
      }
    }
  })

  test('tan(x) has breaks at asymptotes', () => {
    const segments = sampleCurve(compile('tan(x)'), vp, 800, 400)
    expect(segments.length).toBeGreaterThan(1)
  })

  test('sqrt(x) starts at the domain edge near (0, 0)', () => {
    const segments = sampleCurve(compile('sqrt(x)'), vp, 800, 400)
    expect(segments.length).toBeGreaterThanOrEqual(1)
    const first = segments[0][0]
    expect(Math.abs(first.x)).toBeLessThan(0.1)
    expect(Math.abs(first.y)).toBeLessThan(0.5)
  })
})
