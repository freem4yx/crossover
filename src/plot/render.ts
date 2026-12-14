/** Рисование сцены на canvas: сетка, оси, кривые, перекрестие. */
import type { Expr } from '../math/parser'
import { sampleCurve } from './sampler'
import type { Bounds, Viewport } from './viewport'
import { bounds, formatTick, niceStep, screenToWorld, worldToScreen } from './viewport'

export type Curve = {
  color: string
  expr: string
  fn: Expr
  /** Индекс строки, к которой относится кривая. */
  row: number
  /** Кривая активной строки: рисуется ярче и толще, остальные приглушаются. */
  active?: boolean
  /** Оператор сравнения: '=' — обычная кривая, '<=' — область ниже, '>=' — область выше. */
  op?: '=' | '<=' | '>='
}

export type Tangent = {
  x: number
  y: number
  slope: number
  color: string
}

export type Scene = {
  vp: Viewport
  w: number
  h: number
  curves: Curve[]
  hover: { px: number; py: number } | null
  /** Индексы строк, чьи области закрашиваются. Если null — все области. */
  selectedRowIndices?: number[] | null
  /** Касательная к активной кривой в точке под курсором. */
  tangent?: Tangent | null
}

const GRID_COLOR = getComputedStyle(document.documentElement)
  .getPropertyValue('--chart-grid')
  .trim() || '#1e293b'
const AXIS_COLOR = getComputedStyle(document.documentElement)
  .getPropertyValue('--chart-axis')
  .trim() || '#334155'
const LABEL_COLOR = getComputedStyle(document.documentElement)
  .getPropertyValue('--chart-label')
  .trim() || '#64748b'
const CROSSHAIR_COLOR = getComputedStyle(document.documentElement)
  .getPropertyValue('--chart-crosshair')
  .trim() || 'rgba(248 250 252 / 0.28)'
const BACKGROUND_COLOR = getComputedStyle(document.documentElement)
  .getPropertyValue('--background')
  .trim() || '#0f172a'
const FONT =
  '11px "IBM Plex Sans Variable", "IBM Plex Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

function tickValues(min: number, max: number, step: number): number[] {
  const values: number[] = []
  const start = Math.ceil(min / step) * step
  for (let i = 0; i < 500; i += 1) {
    const value = start + i * step
    if (value > max + step * 1e-9) break
    values.push(value)
  }
  return values
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  w: number,
  h: number,
  range: Bounds,
  step: number,
): void {
  ctx.strokeStyle = GRID_COLOR
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const x of tickValues(range.xMin, range.xMax, step)) {
    const { sx } = worldToScreen(vp, w, h, x, 0)
    ctx.moveTo(sx, 0)
    ctx.lineTo(sx, h)
  }
  for (const y of tickValues(range.yMin, range.yMax, step)) {
    const { sy } = worldToScreen(vp, w, h, 0, y)
    ctx.moveTo(0, sy)
    ctx.lineTo(w, sy)
  }
  ctx.stroke()
}

function drawAxes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  origin: { sx: number; sy: number },
): void {
  ctx.strokeStyle = AXIS_COLOR
  ctx.lineWidth = 1.5
  ctx.beginPath()
  if (origin.sy >= 0 && origin.sy <= h) {
    ctx.moveTo(0, origin.sy)
    ctx.lineTo(w, origin.sy)
  }
  if (origin.sx >= 0 && origin.sx <= w) {
    ctx.moveTo(origin.sx, 0)
    ctx.lineTo(origin.sx, h)
  }
  ctx.stroke()
}

function drawLabels(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  w: number,
  h: number,
  origin: { sx: number; sy: number },
  range: Bounds,
  step: number,
): void {
  ctx.fillStyle = LABEL_COLOR
  ctx.font = FONT

  const axisXVisible = origin.sx >= 0 && origin.sx <= w
  const axisYVisible = origin.sy >= 0 && origin.sy <= h

  // Подписи по X — под осью X, прижатoй к экрану.
  const labelY =
    origin.sy < 0 ? 2 : origin.sy > h ? h - 16 : Math.min(origin.sy + 6, h - 16)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  for (const x of tickValues(range.xMin, range.xMax, step)) {
    if (Math.abs(x) < step * 1e-6) continue
    const { sx } = worldToScreen(vp, w, h, x, 0)
    if (sx < 20 || sx > w - 20) continue
    ctx.fillText(formatTick(x, step), sx, labelY)
  }

  // Подписи по Y — слева от оси Y.
  ctx.textAlign = axisXVisible ? 'right' : 'left'
  ctx.textBaseline = 'middle'
  const labelX = axisXVisible ? Math.max(origin.sx - 6, 34) : 6
  for (const y of tickValues(range.yMin, range.yMax, step)) {
    if (Math.abs(y) < step * 1e-6) continue
    const { sy } = worldToScreen(vp, w, h, 0, y)
    if (sy < 10 || sy > h - 10) continue
    ctx.fillText(formatTick(y, step), labelX, sy)
  }

  if (axisXVisible && axisYVisible) {
    ctx.textAlign = 'right'
    ctx.textBaseline = 'top'
    ctx.fillText('0', origin.sx - 6, origin.sy + 6)
  }
}

/** Отрисовывает fill для одной неравенственной кривой (от кривой до края canvas). */
function drawSingleFill(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  w: number,
  h: number,
  curve: Curve,
): void {
  if (curve.op === '=') return
  const segments = sampleCurve(curve.fn, vp, w, h)
  if (segments.length === 0) return

  const yTop = vp.cy + 3 * h * vp.scale
  const yBottom = vp.cy - 3 * h * vp.scale

  ctx.beginPath()
  let hasPath = false

  for (const segment of segments) {
    if (segment.length === 0) continue
    const points = segment.map((p) => {
      const { sx, sy } = worldToScreen(
        vp,
        w,
        h,
        p.x,
        clamp(p.y, yBottom, yTop),
      )
      return { sx, sy }
    })

    // Каждый сегмент — новая подтраектория (разрывы не соединяются).
    if (curve.op === '<=') {
      // Область ниже кривой: от низа вверх к кривой, по кривой, потом вниз к низу.
      ctx.moveTo(points[0].sx, h)
      ctx.lineTo(points[0].sx, points[0].sy)
      for (let i = 1; i < points.length; i += 1) {
        ctx.lineTo(points[i].sx, points[i].sy)
      }
      ctx.lineTo(points[points.length - 1].sx, h)
    } else if (curve.op === '>=') {
      // Область выше кривой: от верха вниз к кривой, по кривой, потом вверх к верху.
      ctx.moveTo(points[0].sx, 0)
      ctx.lineTo(points[0].sx, points[0].sy)
      for (let i = 1; i < points.length; i += 1) {
        ctx.lineTo(points[i].sx, points[i].sy)
      }
      ctx.lineTo(points[points.length - 1].sx, 0)
    }

    hasPath = true
  }

  if (hasPath) {
    ctx.fill()
  }
}

/**
 * Отрисовывает закраску области(ей).
 * - Если selectedRowIndices null — все неравенственные области независимо.
 * - Если задан — только пересечение выбранных областей (через source-in).
 */
function drawAreaFill(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  w: number,
  h: number,
  curves: Curve[],
  selectedRowIndices: number[] | null,
): void {
  const relevant = curves.filter((c) => c.op !== '=')
  if (relevant.length === 0) return

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()

  if (!selectedRowIndices || selectedRowIndices.length === 0) {
    // Все области независимо.
    ctx.globalCompositeOperation = 'source-over'
    relevant.forEach((curve) => {
      ctx.fillStyle = curve.color
      ctx.globalAlpha = 0.15
      drawSingleFill(ctx, vp, w, h, curve)
    })
  } else {
    // Только кривые из выбранной области.
    const selected = relevant.filter((c) => selectedRowIndices.includes(c.row))
    if (selected.length === 0) {
      ctx.restore()
      return
    }

    // Пересечение областей рисуем на отскрин-канвасе с прозрачным фоном.
    // На главном холсте фон непрозрачный, и source-in не смог бы отличить
    // «пустое» место от фона — оставались бы артефакты вне первой области.
    const offscreen = document.createElement('canvas')
    offscreen.width = Math.max(1, Math.round(w))
    offscreen.height = Math.max(1, Math.round(h))
    const octx = offscreen.getContext('2d')
    if (!octx) {
      ctx.restore()
      return
    }

    // Первая область — основа, полная непрозрачность.
    octx.fillStyle = selected[0].color
    octx.globalAlpha = 1
    drawSingleFill(octx, vp, w, h, selected[0])

    // Каждая Subsequent обрезает текущий результат (пересечение областей).
    for (let i = 1; i < selected.length; i += 1) {
      octx.globalCompositeOperation = 'source-in'
      octx.fillStyle = selected[i].color
      octx.globalAlpha = 1
      drawSingleFill(octx, vp, w, h, selected[i])
    }

    // Переносим результат на главный холст поверх всего остального.
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.drawImage(offscreen, 0, 0)
  }

  ctx.restore()
}

function drawCurves(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  w: number,
  h: number,
  curves: Curve[],
): void {
  if (curves.length === 0) return

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()

  const limit = 3 * h * vp.scale
  const yTop = vp.cy + limit
  const yBottom = vp.cy - limit

  const hasActive = curves.some((curve) => curve.active)
  // Активная кривая рисуется последней, поверх приглушённых.
  const ordered = hasActive
    ? [...curves].sort((a, b) => Number(Boolean(a.active)) - Number(Boolean(b.active)))
    : curves

  for (const curve of ordered) {
    const emphasized = Boolean(curve.active)
    const segments = sampleCurve(curve.fn, vp, w, h)
    ctx.globalAlpha = hasActive && !emphasized ? 0.38 : 1
    ctx.strokeStyle = curve.color
    ctx.fillStyle = curve.color
    ctx.lineWidth = emphasized ? 3.4 : 2
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'

    for (const segment of segments) {
      if (segment.length === 1) {
        // Изолированная точка области определения (например, край sqrt).
        const point = segment[0]
        const { sx, sy } = worldToScreen(
          vp,
          w,
          h,
          point.x,
          clamp(point.y, yBottom, yTop),
        )
        ctx.beginPath()
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2)
        ctx.fill()
        continue
      }

      ctx.beginPath()
      for (let i = 0; i < segment.length; i += 1) {
        const point = segment[i]
        const { sx, sy } = worldToScreen(
          vp,
          w,
          h,
          point.x,
          clamp(point.y, yBottom, yTop),
        )
        if (i === 0) ctx.moveTo(sx, sy)
        else ctx.lineTo(sx, sy)
      }
      ctx.stroke()
    }
  }

  ctx.restore()
}

function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  w: number,
  h: number,
  curves: Curve[],
  hover: { px: number; py: number },
): void {
  const { px, py } = hover

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()

  ctx.setLineDash([4, 4])
  ctx.strokeStyle = CROSSHAIR_COLOR
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px, 0)
  ctx.lineTo(px, h)
  ctx.moveTo(0, py)
  ctx.lineTo(w, py)
  ctx.stroke()
  ctx.setLineDash([])

  const worldX = screenToWorld(vp, w, h, px, py).x
  const hasActive = curves.some((curve) => curve.active)
  for (const curve of curves) {
    const y = curve.fn(worldX)
    if (!Number.isFinite(y)) continue
    const { sy } = worldToScreen(vp, w, h, worldX, y)
    if (sy < -20 || sy > h + 20) continue
    const emphasized = Boolean(curve.active)
    ctx.globalAlpha = hasActive && !emphasized ? 0.45 : 1
    ctx.beginPath()
    ctx.arc(px, sy, emphasized ? 4.5 : 3.5, 0, Math.PI * 2)
    ctx.fillStyle = curve.color
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = BACKGROUND_COLOR
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  ctx.restore()
}

function drawTangent(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  w: number,
  h: number,
  tangent: Tangent,
): void {
  const range = bounds(vp, w, h)
  const y1 = tangent.y + tangent.slope * (range.xMin - tangent.x)
  const y2 = tangent.y + tangent.slope * (range.xMax - tangent.x)
  const start = worldToScreen(vp, w, h, range.xMin, y1)
  const end = worldToScreen(vp, w, h, range.xMax, y2)

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()
  ctx.globalAlpha = 0.85
  ctx.strokeStyle = tangent.color
  ctx.lineWidth = 1.5
  ctx.setLineDash([6, 4])
  ctx.beginPath()
  ctx.moveTo(start.sx, start.sy)
  ctx.lineTo(end.sx, end.sy)
  ctx.stroke()
  ctx.restore()
}

export function renderScene(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { vp, w, h, curves, hover, selectedRowIndices, tangent } = scene

  ctx.fillStyle = BACKGROUND_COLOR
  ctx.fillRect(0, 0, w, h)

  const range = bounds(vp, w, h)
  const step = niceStep(70 * vp.scale)
  const origin = worldToScreen(vp, w, h, 0, 0)

  drawGrid(ctx, vp, w, h, range, step)
  drawAxes(ctx, w, h, origin)
  drawLabels(ctx, vp, w, h, origin, range, step)
  drawAreaFill(ctx, vp, w, h, curves, selectedRowIndices ?? null)
  drawCurves(ctx, vp, w, h, curves)
  if (tangent) drawTangent(ctx, vp, w, h, tangent)
  if (hover) drawCrosshair(ctx, vp, w, h, curves, hover)
}
