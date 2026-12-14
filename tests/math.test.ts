/** Math parser and function tests for CrossOver */
import { describe, expect, test } from 'vitest'
import { compile } from '@/math/parser'

describe('Math Parser', () => {
  test('compiles sin(x) successfully', () => {
    const fn = compile('sin(x)')
    expect(fn(0)).toBeCloseTo(0)
    expect(fn(Math.PI / 2)).toBeCloseTo(1)
  })

  test('compiles cos(x) successfully', () => {
    const fn = compile('cos(x)')
    expect(fn(0)).toBeCloseTo(1)
    expect(fn(Math.PI)).toBeCloseTo(-1)
  })

  test('compiles tan(x) successfully', () => {
    const fn = compile('tan(x)')
    expect(fn(0)).toBeCloseTo(0)
    // tan(π/4) = 1
    expect(fn(Math.PI / 4)).toBeCloseTo(1, 5)
  })

  test('compiles sqrt(x) successfully', () => {
    const fn = compile('sqrt(x)')
    expect(fn(0)).toBeCloseTo(0)
    expect(fn(4)).toBeCloseTo(2)
  })

  test('compiles abs(x) successfully', () => {
    const fn = compile('abs(x)')
    expect(fn(-5)).toBeCloseTo(5)
    expect(fn(3)).toBeCloseTo(3)
  })

  test('compiles ln(x) successfully', () => {
    const fn = compile('ln(x)')
    expect(fn(Math.E)).toBeCloseTo(1)
  })

  test('compiles x^2 successfully', () => {
    const fn = compile('x^2')
    expect(fn(3)).toBeCloseTo(9)
  })

  test('compiles 2x successfully (implicit multiplication)', () => {
    const fn = compile('2x')
    expect(fn(5)).toBeCloseTo(10)
  })

  test('compiles (x+1)(x-1) successfully', () => {
    const fn = compile('(x+1)(x-1)')
    expect(fn(2)).toBeCloseTo(3)
  })

  test('handles unknown function with error', () => {
    expect(() => compile('sinn(x)')).toThrow(
      'Unknown function or value "sinn"',
    )
  })

  test('handles missing paren with error', () => {
    expect(() => compile('sin(x')).toThrow('Missing ")"')
  })

  test('compiles 1/x successfully', () => {
    const fn = compile('1/x')
    // 1/2 = 0.5, but should not crash
    expect(fn(2)).toBeCloseTo(0.5)
  })

  test('compiles sin(x) + cos(x) successfully', () => {
    const fn = compile('sin(x) + cos(x)')
    expect(fn(0)).toBeCloseTo(1)
  })

  test('compiles -x successfully', () => {
    const fn = compile('-x')
    expect(fn(5)).toBeCloseTo(-5)
  })

  test('compiles 2^-3 successfully', () => {
    const fn = compile('2^-3')
    expect(fn(0)).toBeCloseTo(1 / 8)
  })

  test('reads 2e as 2 * e (implicit multiplication)', () => {
    const fn = compile('2e')
    expect(fn(0)).toBeCloseTo(2 * Math.E)
  })

  test('accepts unicode π and × operators', () => {
    const fn = compile('2×π')
    expect(fn(0)).toBeCloseTo(2 * Math.PI)
  })

  test('compiles inverse trigonometric functions', () => {
    expect(compile('asin(x)')(0.5)).toBeCloseTo(Math.PI / 6)
    expect(compile('acos(x)')(0)).toBeCloseTo(Math.PI / 2)
    expect(compile('atan(x)')(1)).toBeCloseTo(Math.PI / 4)
  })

  test('compiles log (base 10) and exp', () => {
    expect(compile('log(x)')(100)).toBeCloseTo(2)
    expect(compile('ln(x)')(Math.E)).toBeCloseTo(1)
    expect(compile('exp(x)')(1)).toBeCloseTo(Math.E)
  })
})
