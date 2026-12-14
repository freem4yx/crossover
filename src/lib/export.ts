import type { Viewport } from '@/plot/viewport'
import { bounds } from '@/plot/viewport'

export type CsvCurve = {
  expr: string
  fn: (x: number) => number
}

const DEFAULT_SAMPLES = 101

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return ''
  if (value === 0) return '0'
  return String(Number(value.toPrecision(8)))
}

/** Escapes a text cell and neutralizes spreadsheet formula injection. */
function escapeTextCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

function uniqueHeaders(curves: CsvCurve[]): string[] {
  const seen = new Map<string, number>()
  return curves.map((curve) => {
    const base = curve.expr.trim() || 'f(x)'
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return count === 1 ? base : `${base} (${count})`
  })
}

/**
 * Builds a UTF-8 CSV with x values and y values of all valid curves across
 * the currently visible x range. Infinite/NaN values become empty cells.
 */
export function buildCsv(
  curves: CsvCurve[],
  viewport: Viewport,
  width: number,
  height: number,
  samples = DEFAULT_SAMPLES,
): string {
  const { xMin, xMax } = bounds(viewport, width, height)
  const count = Math.max(1, Math.min(1000, Math.round(samples)))
  const header = escapeTextCell('x')
  const lines = [
    [header, ...uniqueHeaders(curves).map(escapeTextCell)].join(','),
  ]

  for (let i = 0; i <= count; i += 1) {
    const x = xMin + (i / count) * (xMax - xMin)
    const cells = [
      formatNumber(x),
      ...curves.map((curve) => formatNumber(curve.fn(x))),
    ]
    lines.push(cells.join(','))
  }

  return `\uFEFF${lines.join('\n')}\n`
}
