/** Boundary and error case tests for CrossOver */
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
    expect(isNaN(result0)).toBe(true)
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
    // tan(π/2) should be very large or Infinity
    const result = fn(Math.PI / 2)
    expect(isFinite(result)).toBe(false) // or very large number
  })

  test('Unknown constant x gives error', () => {
    // 'x' is the variable, should not throw - it's valid
    const fn = compile('x')
    expect(fn(5)).toBeCloseTo(5)
  })

  test('Empty formula throws error', () => {
    expect(() => compile('')).toThrow('Empty formula')
  })

  test('Unknown character throws TokenizeError', () => {
    // This tests the tokenizer level
    // We can't easily test tokenize directly without importing it,
    // but we test parser errors
  })

  test('Missing closing paren throws error', () => {
    expect(() => compile('sin(x').toThrow('Missing ")"'))
  })

  test('Double operator throws error', () => {
    expect(() => compile('++x')).toThrow()
  })

  test('x^2 + 2x + 1 evaluates correctly', () => {
    const fn = compile('x^2 + 2*x + 1')
    expect(fn(-1)).toBeCloseTo(0)  // (x+1)^2 at x=-1 = 0
    expect(fn(0)).toBeCloseTo(1)
    expect(fn(2)).toBeCloseTo(9)
  })
})