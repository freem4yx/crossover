/**
 * Shareable graph links.
 *
 * State is stored in the URL fragment (after `#graph=`), so it never reaches
 * the server and works for static hosting. Everything read back from the link
 * is validated and capped before it can reach the app state.
 */
import { MAX_EXPR_LENGTH, MAX_ROWS } from '@/lib/limits'
import { MAX_CENTER, MAX_SCALE, MIN_SCALE } from '@/plot/viewport'
import type { Viewport } from '@/plot/viewport'

export type RowOp = '=' | '<=' | '>='
export type SharedRow = { expr: string; op: RowOp }
export type SharedState = {
  rows: SharedRow[]
  active: number
  emphasis: number | null
  viewport: Viewport | null
}

const HASH_PREFIX = '#graph='
const VERSION = 1

export function isValidViewport(value: unknown): value is Viewport {
  if (typeof value !== 'object' || value === null) return false
  const raw = value as Record<string, unknown>
  return (
    typeof raw.cx === 'number' &&
    Number.isFinite(raw.cx) &&
    Math.abs(raw.cx) <= MAX_CENTER &&
    typeof raw.cy === 'number' &&
    Number.isFinite(raw.cy) &&
    Math.abs(raw.cy) <= MAX_CENTER &&
    typeof raw.scale === 'number' &&
    Number.isFinite(raw.scale) &&
    raw.scale >= MIN_SCALE &&
    raw.scale <= MAX_SCALE
  )
}

export function encodeShareState(state: SharedState): string {
  const payload = {
    v: VERSION,
    rows: state.rows.slice(0, MAX_ROWS).map((row) => ({
      expr: row.expr.slice(0, MAX_EXPR_LENGTH),
      op: row.op,
    })),
    active: state.active,
    emphasis: state.emphasis,
    viewport: state.viewport,
  }
  return `${HASH_PREFIX}${encodeURIComponent(JSON.stringify(payload))}`
}

function parseIndex(value: unknown, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return 0
  }
  return Math.min(value, max)
}

function isRowOp(value: unknown): value is RowOp {
  return value === '=' || value === '<=' || value === '>='
}

/** Parses the URL fragment. Returns null for a missing or malformed share link. */
export function parseShareState(hash: string): SharedState | null {
  if (!hash.startsWith(HASH_PREFIX)) return null

  let payload: unknown
  try {
    payload = JSON.parse(decodeURIComponent(hash.slice(HASH_PREFIX.length)))
  } catch {
    return null
  }

  if (typeof payload !== 'object' || payload === null) return null
  const raw = payload as Record<string, unknown>
  if (raw.v !== VERSION || !Array.isArray(raw.rows)) return null

  const rows: SharedRow[] = []
  for (const item of raw.rows) {
    if (rows.length >= MAX_ROWS) break
    if (typeof item !== 'object' || item === null) continue
    const row = item as Record<string, unknown>
    if (typeof row.expr !== 'string' || !isRowOp(row.op)) continue
    rows.push({ expr: row.expr.slice(0, MAX_EXPR_LENGTH), op: row.op })
  }
  if (rows.length === 0) return null

  const active = parseIndex(raw.active, rows.length - 1)
  let emphasis: number | null
  if (raw.emphasis === null) {
    emphasis = null
  } else if (
    typeof raw.emphasis === 'number' &&
    Number.isInteger(raw.emphasis) &&
    raw.emphasis >= 0
  ) {
    emphasis = Math.min(raw.emphasis, rows.length - 1)
  } else {
    emphasis = 0
  }

  return {
    rows,
    active,
    emphasis,
    viewport: isValidViewport(raw.viewport) ? raw.viewport : null,
  }
}
