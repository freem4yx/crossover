/**
 * Семплирование функции по одному значению на пиксель колонки.
 * Возвращает набор непрерывных кусков: на разрывах и вне области
 * определения линия рвётся, а не соединяется через асимптоту.
 */
import type { Expr } from '../math/parser'
import type { Viewport } from './viewport'
import { bounds } from './viewport'

export type Point = { x: number; y: number }

/** Скачок больше стольких высот окна считаем разрывом. */
const JUMP_FACTOR = 6

/** Предел выборки, чтобы не считать лишнего на широких экранах. */
const MAX_SAMPLES = 2000

/** Сколько шагов бисекции тратим на поиск границы области определения. */
const EDGE_STEPS = 48

/**
 * Ищет границу области определения между двумя соседними сэмплами,
 * у которых различается конечность значения. Без этого sqrt(x) начинался
 * бы с первого сэмпла внутри области и не доходил до нуля: зазор зависел
 * бы от ширины canvas и рос при зуме.
 */
function findEdge(fn: Expr, a: number, b: number, aFinite: boolean): Point | null {
  let lo = a
  let hi = b
  for (let i = 0; i < EDGE_STEPS; i += 1) {
    const mid = (lo + hi) / 2
    if (mid === lo || mid === hi) break
    if (Number.isFinite(fn(mid)) === aFinite) lo = mid
    else hi = mid
  }
  const x = aFinite ? lo : hi
  const y = fn(x)
  return Number.isFinite(y) ? { x, y } : null
}

export function sampleCurve(fn: Expr, vp: Viewport, w: number, h: number): Point[][] {
  const { xMin, xMax } = bounds(vp, w, h)
  const viewHeight = h * vp.scale
  const maxJump = JUMP_FACTOR * viewHeight
  // За этой полосой рендер обрезает координаты, так что там можно не рвать.
  const clampBand = 3 * viewHeight
  const samples = Math.max(2, Math.min(Math.round(w), MAX_SAMPLES))

  const segments: Point[][] = []
  let current: Point[] = []
  let prevX: number | null = null
  let prevY: number | null = null

  for (let i = 0; i <= samples; i += 1) {
    const x = xMin + (i / samples) * (xMax - xMin)
    const y = fn(x)

    if (!Number.isFinite(y)) {
      if (current.length > 0) {
        // Закрываем кусок ровно на границе области определения.
        if (prevX !== null && prevY !== null) {
          const edge = findEdge(fn, prevX, x, true)
          if (edge) current.push(edge)
        }
        segments.push(current)
        current = []
      }
      prevX = x
      prevY = null
      continue
    }

    if (prevY === null && prevX !== null) {
      // Входим в область определения — начинаем ровно на границе.
      const edge = findEdge(fn, prevX, x, false)
      if (edge) current.push(edge)
    } else if (prevY !== null && Math.abs(y - prevY) > maxJump) {
      // Если обе точки уже далеко за пределами экрана и лежат по одну
      // сторону, соединять их безопасно: рендер всё равно обрежет линию
      // по границе. Иначе это асимптота — рвём.
      const bothFarOffscreen =
        Math.abs(y) > clampBand &&
        Math.abs(prevY) > clampBand &&
        Math.sign(y) === Math.sign(prevY)
      if (!bothFarOffscreen) {
        if (current.length > 0) segments.push(current)
        current = []
      }
    }

    current.push({ x, y })
    prevX = x
    prevY = y
  }

  if (current.length > 0) segments.push(current)
  return segments
}
