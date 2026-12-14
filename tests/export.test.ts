import { describe, expect, test } from 'vitest'
import { buildCsv } from '@/lib/export'
import { createViewport } from '@/plot/viewport'

const viewport = createViewport(800)

describe('CSV export', () => {
  test('exports a header and sampled x/y values across the viewport', () => {
    const csv = buildCsv(
      [{ expr: 'sin(x)', fn: Math.sin }],
      viewport,
      800,
      400,
      2,
    )
    const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\n')
    expect(lines[0]).toBe('x,sin(x)')
    expect(lines).toHaveLength(4)
    expect(lines[1]).toBe('-10,0.54402111')
    expect(lines[2]).toBe('0,0')
    expect(lines[3]).toBe('10,-0.54402111')
  })

  test('uses empty cells for non-finite values', () => {
    const csv = buildCsv(
      [{ expr: '1/x', fn: (x) => 1 / x }],
      viewport,
      800,
      400,
      2,
    )
    const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\n')
    expect(lines[2]).toBe('0,')
  })

  test('disambiguates duplicate expression headers', () => {
    const csv = buildCsv(
      [
        { expr: 'sin(x)', fn: Math.sin },
        { expr: 'sin(x)', fn: (x) => -Math.sin(x) },
      ],
      viewport,
      800,
      400,
      1,
    )
    expect(csv.replace(/^\uFEFF/, '').split('\n')[0]).toBe(
      'x,sin(x),sin(x) (2)',
    )
  })

  test('neutralizes CSV formula injection in headers', () => {
    const csv = buildCsv(
      [{ expr: '-x', fn: (x) => -x }],
      viewport,
      800,
      400,
      1,
    )
    expect(csv.replace(/^\uFEFF/, '').split('\n')[0]).toBe("x,'-x")
  })

  test('escapes commas and quotes in headers', () => {
    const csv = buildCsv(
      [{ expr: 'x,"quoted"', fn: (x) => x }],
      viewport,
      800,
      400,
      1,
    )
    expect(csv.replace(/^\uFEFF/, '').split('\n')[0]).toBe(
      'x,"x,""quoted"""',
    )
  })

  test('caps the sample count', () => {
    const csv = buildCsv(
      [{ expr: 'x', fn: (x) => x }],
      viewport,
      800,
      400,
      5000,
    )
    const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\n')
    expect(lines).toHaveLength(1002)
  })
})
