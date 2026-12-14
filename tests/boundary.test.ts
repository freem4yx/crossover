/** Boundary and error case tests for CrossOver */
import { describe, expect, test } from 'vitest'
import { compile } from '@/math/parser'

describe('Math Parser - Boundary Cases', () => {
  test('sqrt(x) only defined for x >= 0', () => {
    const fn = compile('sqrt(x)')
    // Should not crash, result will be NaN for negative
    const result = fn(-1)
    expect(isNaN(result)).toBe(true)
  })

  test('ln(x) only defined for x > 0', () => {
    const fn = compile('ln(x)')
    const result = fn(-1)
    expect(isNaN(result)).toBe(true)
    const result0 = fn(0)
    expect(result0).toBe(-Infinity)
  })

  test('1/x breaks at x = 0', () => {
    const fn = compile('1/x')
    // Should throw or return Infinity
    const result = fn(0)
    // May be Infinity or -Infinity depending on implementation
    expect(isFinite(result)).toBe(false)
  })

  test('tan(x) has asymptotes near ±π/2', () => {
    const fn = compile('tan(x)')
    // Math.tan(π/2) is a huge finite number in JavaScript, not Infinity
    const result = fn(Math.PI / 2)
    expect(Math.abs(result)).toBeGreaterThan(1e15)
  })

  test('x is a valid variable', () => {
    const fn = compile('x')
    expect(fn(5)).toBeCloseTo(5)
  })

  test('Empty formula throws error', () => {
    expect(() => compile('')).toThrow('Empty formula')
  })

  test('Unknown character throws an error', () => {
    expect(() => compile('x@')).toThrow('Unknown character "@"')
  })

  test('Missing closing paren throws error', () => {
    expect(() => compile('sin(x')).toThrow('Missing ")"')
  })

  test('Trailing operator throws error', () => {
    expect(() => compile('sin(x) +')).toThrow('Formula ends unexpectedly')
  })

  test('x^2 + 2x + 1 evaluates correctly', () => {
    const fn = compile('x^2 + 2*x + 1')
    expect(fn(-1)).toBeCloseTo(0) // (x+1)^2 at x=-1 = 0
    expect(fn(0)).toBeCloseTo(1)
    expect(fn(2)).toBeCloseTo(9)
  })

  test('asin and acos are defined only on [-1, 1]', () => {
    const asin = compile('asin(x)')
    const acos = compile('acos(x)')
    expect(isNaN(asin(2))).toBe(true)
    expect(isNaN(acos(-2))).toBe(true)
    expect(asin(1)).toBeCloseTo(Math.PI / 2)
    expect(acos(-1)).toBeCloseTo(Math.PI)
  })

  test('log is base 10 and undefined for non-positive values', () => {
    const fn = compile('log(x)')
    expect(fn(1000)).toBeCloseTo(3)
    expect(fn(0)).toBe(-Infinity)
    expect(isNaN(fn(-1))).toBe(true)
  })
})
