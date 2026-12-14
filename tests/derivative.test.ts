import { describe, expect, test } from 'vitest'
import { derivativeAt } from '@/math/derivative'

describe('Numerical derivative', () => {
  test('sin derivative is 1 at zero', () => {
    expect(derivativeAt(Math.sin, 0)).toBeCloseTo(1, 5)
  })

  test('derivative of x^2 is 2x', () => {
    expect(derivativeAt((x) => x * x, 3)).toBeCloseTo(6, 5)
  })

  test('derivative of ln is 1 at 1', () => {
    expect(derivativeAt(Math.log, 1)).toBeCloseTo(1, 5)
  })

  test('uses a one-sided difference at the sqrt domain edge', () => {
    const slope = derivativeAt(Math.sqrt, 0)
    expect(Number.isFinite(slope)).toBe(true)
    expect(slope).toBeGreaterThan(0)
  })

  test('returns NaN when the function is undefined at the point', () => {
    expect(Number.isNaN(derivativeAt((x) => 1 / x, 0))).toBe(true)
    expect(Number.isNaN(derivativeAt(Math.sqrt, -1))).toBe(true)
  })

  test('derivative of exp at zero is 1', () => {
    expect(derivativeAt(Math.exp, 0)).toBeCloseTo(1, 5)
  })
})
