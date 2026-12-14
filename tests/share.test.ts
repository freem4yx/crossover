import { describe, expect, test } from 'vitest'
import { MAX_EXPR_LENGTH, MAX_ROWS } from '@/lib/limits'
import { encodeShareState, isValidViewport, parseShareState } from '@/lib/share'
import { createViewport, MAX_CENTER, MAX_SCALE, MIN_SCALE } from '@/plot/viewport'
import type { SharedState } from '@/lib/share'

const state: SharedState = {
  rows: [
    { expr: 'sin(x)', op: '=' },
    { expr: 'x^2', op: '<=' },
  ],
  active: 1,
  emphasis: 0,
  viewport: createViewport(800),
}

describe('Shareable graph links', () => {
  test('round-trips formulas, operators, active row and viewport', () => {
    const link = encodeShareState(state)
    expect(link.startsWith('#graph=')).toBe(true)
    expect(parseShareState(link)).toEqual(state)
  })

  test('round-trips unicode formulas', () => {
    const unicodeState: SharedState = {
      rows: [{ expr: 'sin(πx)', op: '>=' }],
      active: 0,
      emphasis: null,
      viewport: null,
    }
    expect(parseShareState(encodeShareState(unicodeState))).toEqual(unicodeState)
  })

  test('rejects a missing, malformed or wrong-version link', () => {
    expect(parseShareState('')).toBeNull()
    expect(parseShareState('#other=abc')).toBeNull()
    expect(parseShareState('#graph=%')).toBeNull()
    expect(parseShareState('#graph=not-json')).toBeNull()
    expect(parseShareState('#graph=%7B%22v%22%3A2%7D')).toBeNull()
    expect(
      parseShareState('#graph=' + encodeURIComponent(JSON.stringify({ v: 1, rows: 'x' }))),
    ).toBeNull()
  })

  test('drops invalid rows and rejects a link without valid rows', () => {
    const payload = {
      v: 1,
      rows: [
        { expr: 'sin(x)', op: '=' },
        { expr: 'bad', op: '<' },
        { expr: 42, op: '=' },
        null,
      ],
    }
    const link =
      '#graph=' + encodeURIComponent(JSON.stringify(payload))
    expect(parseShareState(link)).toEqual({
      rows: [{ expr: 'sin(x)', op: '=' }],
      active: 0,
      emphasis: 0,
      viewport: null,
    })
    expect(
      parseShareState(
        '#graph=' + encodeURIComponent(JSON.stringify({ v: 1, rows: [] })),
      ),
    ).toBeNull()
  })

  test('caps the number of rows and formula length', () => {
    const hugeState: SharedState = {
      rows: Array.from({ length: MAX_ROWS + 5 }, () => ({
        expr: 'x'.repeat(MAX_EXPR_LENGTH + 100),
        op: '=' as const,
      })),
      active: 0,
      emphasis: 0,
      viewport: null,
    }
    const parsed = parseShareState(encodeShareState(hugeState))
    expect(parsed?.rows).toHaveLength(MAX_ROWS)
    expect(parsed?.rows[0].expr).toHaveLength(MAX_EXPR_LENGTH)
  })

  test('clamps active and emphasis indices to the row count', () => {
    const payload = {
      v: 1,
      rows: [
        { expr: 'x', op: '=' },
        { expr: 'x^2', op: '=' },
      ],
      active: 99,
      emphasis: 99,
      viewport: null,
    }
    const parsed = parseShareState(
      '#graph=' + encodeURIComponent(JSON.stringify(payload)),
    )
    expect(parsed?.active).toBe(1)
    expect(parsed?.emphasis).toBe(1)

    const noEmphasis = {
      ...payload,
      active: -1,
      emphasis: null,
    }
    const parsedNoEmphasis = parseShareState(
      '#graph=' + encodeURIComponent(JSON.stringify(noEmphasis)),
    )
    expect(parsedNoEmphasis?.active).toBe(0)
    expect(parsedNoEmphasis?.emphasis).toBeNull()
  })

  test('validates viewport bounds', () => {
    expect(isValidViewport({ cx: 0, cy: 0, scale: 0.01 })).toBe(true)
    expect(isValidViewport({ cx: MAX_CENTER, cy: -MAX_CENTER, scale: MAX_SCALE })).toBe(true)
    expect(isValidViewport({ cx: 0, cy: 0, scale: MIN_SCALE })).toBe(true)
    expect(isValidViewport({ cx: 0, cy: 0, scale: 0 })).toBe(false)
    expect(isValidViewport({ cx: 0, cy: 0, scale: MAX_SCALE * 2 })).toBe(false)
    expect(isValidViewport({ cx: MAX_CENTER * 2, cy: 0, scale: 0.01 })).toBe(false)
    expect(isValidViewport({ cx: 0, cy: 0, scale: Number.NaN })).toBe(false)
    expect(isValidViewport(null)).toBe(false)
  })

  test('ignores an invalid viewport instead of rejecting valid rows', () => {
    const payload = {
      v: 1,
      rows: [{ expr: 'x', op: '=' }],
      active: 0,
      emphasis: 0,
      viewport: { cx: 0, cy: 0, scale: -1 },
    }
    const parsed = parseShareState(
      '#graph=' + encodeURIComponent(JSON.stringify(payload)),
    )
    expect(parsed?.rows).toHaveLength(1)
    expect(parsed?.viewport).toBeNull()
  })
})
