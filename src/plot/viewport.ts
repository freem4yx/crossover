/** Окно просмотра: центр в мировых координатах + масштаб (мировых единиц на CSS-пиксель). */
export type Viewport = {
  cx: number
  cy: number
  scale: number
}

export type Bounds = {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}

export const MIN_SCALE = 1e-6
export const MAX_SCALE = 1e6
export const MAX_CENTER = 1e7

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

export function createViewport(width: number, span = 20): Viewport {
  return { cx: 0, cy: 0, scale: span / Math.max(width, 1) }
}

export function bounds(vp: Viewport, w: number, h: number): Bounds {
  const halfW = (w * vp.scale) / 2
  const halfH = (h * vp.scale) / 2
  return {
    xMin: vp.cx - halfW,
    xMax: vp.cx + halfW,
    yMin: vp.cy - halfH,
    yMax: vp.cy + halfH,
  }
}

export function worldToScreen(
  vp: Viewport,
  w: number,
  h: number,
  x: number,
  y: number,
): { sx: number; sy: number } {
  return {
    sx: w / 2 + (x - vp.cx) / vp.scale,
    sy: h / 2 - (y - vp.cy) / vp.scale,
  }
}

export function screenToWorld(
  vp: Viewport,
  w: number,
  h: number,
  sx: number,
  sy: number,
): { x: number; y: number } {
  return {
    x: vp.cx + (sx - w / 2) * vp.scale,
    y: vp.cy - (sy - h / 2) * vp.scale,
  }
}

/** Зум с якорем в точке (sx, sy): мировая точка под курсором остаётся на месте. */
export function zoomAt(
  vp: Viewport,
  w: number,
  h: number,
  sx: number,
  sy: number,
  factor: number,
): Viewport {
  const scale = clamp(vp.scale * factor, MIN_SCALE, MAX_SCALE)
  const anchor = screenToWorld(vp, w, h, sx, sy)
  return {
    cx: clamp(anchor.x - (sx - w / 2) * scale, -MAX_CENTER, MAX_CENTER),
    cy: clamp(anchor.y + (sy - h / 2) * scale, -MAX_CENTER, MAX_CENTER),
    scale,
  }
}

/** Сдвиг изображения на dx, dy пикселей. */
export function panBy(vp: Viewport, dx: number, dy: number): Viewport {
  return {
    cx: clamp(vp.cx - dx * vp.scale, -MAX_CENTER, MAX_CENTER),
    cy: clamp(vp.cy + dy * vp.scale, -MAX_CENTER, MAX_CENTER),
    scale: vp.scale,
  }
}

/** «Красивый» шаг сетки: 1, 2 или 5 на степень десятки. */
export function niceStep(target: number): number {
  if (!Number.isFinite(target) || target <= 0) return 1
  const power = Math.pow(10, Math.floor(Math.log10(target)))
  const fraction = target / power
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10
  return nice * power
}

/** Компактное число для подсказок: 4 значащие цифры. */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (value === 0) return '0'
  const abs = Math.abs(value)
  if (abs >= 1e6 || abs < 1e-4) return value.toExponential(3)
  return String(Number(value.toPrecision(4)))
}

/** Подпись деления: точность зависит от шага сетки. */
export function formatTick(value: number, step: number): string {
  if (Math.abs(value) < step * 1e-6) return '0'
  const decimals = Math.max(0, Math.min(12, Math.ceil(-Math.log10(step))))
  return formatNumber(Number(value.toFixed(decimals)))
}
