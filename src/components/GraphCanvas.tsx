import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { derivativeAt } from '@/math/derivative'
import { buildCsv } from '@/lib/export'
import { renderScene } from '../plot/render'
import type { Curve, Tangent } from '../plot/render'
import {
  createViewport,
  formatNumber,
  panBy,
  screenToWorld,
  worldToScreen,
  zoomAt,
} from '../plot/viewport'
import type { Viewport } from '../plot/viewport'

type Props = {
  curves: Curve[]
  hint: string | null
  onPick: (row: number | null) => void
  /** Начальное окно просмотра из сохранённого состояния (опционально). */
  initialViewport?: Viewport
  /** Сообщает об изменении окна просмотра (зум,パン, сброс). */
  onViewportChange?: (vp: Viewport) => void
  /** Текущее выделение области (индексы строк-границ). */
  selectedArea?: { rowIndices: number[] } | null
  /** Сообщает о выделении области на графике (индексы строк или null для сброса). */
  onAreaSelect?: (rowIndices: number[] | null) => void
  /** Increment to reset the viewport to the default x ∈ [-10, 10]. */
  resetSignal?: number
}

type Size = { w: number; h: number }

export function GraphCanvas({
  curves,
  hint,
  onPick,
  initialViewport,
  onViewportChange,
  selectedArea,
  onAreaSelect,
  resetSignal,
}: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const viewportRef = useRef<Viewport | null>(null)
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null)
  const pressRef = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const pointerTypeRef = useRef('mouse')

  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  const [vp, setVp] = useState<Viewport | null>(null)
  const [hover, setHover] = useState<{ px: number; py: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [showTangent, setShowTangent] = useState(true)
  const resetSignalRef = useRef(resetSignal ?? 0)

  const tangent = useMemo<Tangent | null>(() => {
    if (!showTangent || !hover || !vp) return null
    const activeCurve = curves.find((curve) => curve.active)
    if (!activeCurve) return null
    const worldX = screenToWorld(vp, size.w, size.h, hover.px, hover.py).x
    const y = activeCurve.fn(worldX)
    const slope = derivativeAt(activeCurve.fn, worldX)
    if (
      !Number.isFinite(y) ||
      !Number.isFinite(slope) ||
      Math.abs(slope) > 1e6
    ) {
      return null
    }
    return { x: worldX, y, slope, color: activeCurve.color }
  }, [showTangent, hover, vp, size.w, size.h, curves])

  useEffect(() => {
    if (resetSignal === undefined || size.w <= 0) return
    if (resetSignalRef.current === resetSignal) return
    resetSignalRef.current = resetSignal
    setVp(createViewport(size.w))
  }, [resetSignal, size.w])

  useEffect(() => {
    const element = wrapRef.current
    if (!element) return
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect
      const width = Math.max(1, Math.round(rect.width))
      const height = Math.max(1, Math.round(rect.height))
      setSize({ w: width, h: height })
      // Окно создаётся при первом измерении и дальше живёт само:
      // это позволяет «Сбросу» просто перемонтировать компонент через key.
      setVp((current) => current ?? initialViewport ?? createViewport(width))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [initialViewport])

  useEffect(() => {
    viewportRef.current = vp
    if (vp && onViewportChange) onViewportChange(vp)
  }, [vp, onViewportChange])

  // Колесо мыши: непассивный слушатель, иначе страница будет скроллиться.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (event: WheelEvent) => {
      const current = viewportRef.current
      if (!current) return
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const px = event.clientX - rect.left
      const py = event.clientY - rect.top
      const factor = Math.exp(event.deltaY * 0.0015)
      setVp(zoomAt(current, size.w, size.h, px, py, factor))
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [size.w, size.h])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !vp || size.w === 0 || size.h === 0) return
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    const width = Math.round(size.w * dpr)
    const height = Math.round(size.h * dpr)
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    renderScene(ctx, {
      vp,
      w: size.w,
      h: size.h,
      curves,
      hover,
      selectedRowIndices: selectedArea?.rowIndices ?? null,
      tangent,
    })
  }, [vp, size, curves, hover, selectedArea, tangent])

  const tooltip = useMemo(() => {
    if (!hover || !vp) return null
    const { x } = screenToWorld(vp, size.w, size.h, hover.px, hover.py)
    const values = curves
      .map((curve, index) => ({
        key: String(index),
        color: curve.color,
        expr: curve.expr,
        active: Boolean(curve.active),
        y: curve.fn(x),
      }))
      .filter((item) => Number.isFinite(item.y))
    return { x, values }
  }, [hover, vp, size, curves])

  const hasActive = curves.some((curve) => curve.active)

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return
    pointerTypeRef.current = event.pointerType
    if (event.pointerType !== 'mouse') {
      // На тач-экране касание сразу показывает точку под пальцем.
      const rect = event.currentTarget.getBoundingClientRect()
      setHover({ px: event.clientX - rect.left, py: event.clientY - rect.top })
    }
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
    pressRef.current = { x: event.clientX, y: event.clientY, moved: false }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Синтетические события и некоторые браузеры могут не знать pointerId —
      // захват не критичен, панорамирование продолжит работать.
    }
    setDragging(true)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    setHover({ px: event.clientX - rect.left, py: event.clientY - rect.top })

    const press = pressRef.current
    if (press && !press.moved) {
      const distance = Math.hypot(event.clientX - press.x, event.clientY - press.y)
      if (distance > 4) press.moved = true
    }

    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (dx === 0 && dy === 0) return
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY }
    setVp((current) => (current ? panBy(current, dx, dy) : current))
  }

  /** Клик без протаскивания: попадание в кривую выбирает её. Возвращает true, если кривая найдена. */
  const pickCurve = (event: ReactPointerEvent<HTMLCanvasElement>): boolean => {
    const rect = event.currentTarget.getBoundingClientRect()
    const current = viewportRef.current
    if (!current) return false
    const px = event.clientX - rect.left
    const py = event.clientY - rect.top
    const worldX = screenToWorld(current, rect.width, rect.height, px, py).x
    const tolerance = event.pointerType === 'touch' ? 18 : 8

    let bestRow: number | null = null
    let bestDistance = tolerance
    for (const curve of curves) {
      const y = curve.fn(worldX)
      if (!Number.isFinite(y)) continue
      const { sy } = worldToScreen(current, rect.width, rect.height, worldX, y)
      const distance = Math.abs(sy - py)
      if (distance <= bestDistance) {
        bestDistance = distance
        bestRow = curve.row
      }
    }
    onPick(bestRow)
    return bestRow !== null
  }

  /** Клик по закрашенной области: определяет, какие неравенства выполняются в точке клика. */
  const handleAreaClick = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const current = viewportRef.current
    if (!current || !onAreaSelect) return
    const px = event.clientX - rect.left
    const py = event.clientY - rect.top
    const { x: worldX, y: worldY } = screenToWorld(
      current,
      rect.width,
      rect.height,
      px,
      py,
    )

    const satisfiedRows: number[] = []
    for (const curve of curves) {
      if (curve.op === '=') continue
      const fnY = curve.fn(worldX)
      if (!Number.isFinite(fnY)) continue
      let satisfied = false
      if (curve.op === '<=' && worldY <= fnY) satisfied = true
      if (curve.op === '>=' && worldY >= fnY) satisfied = true
      if (satisfied) satisfiedRows.push(curve.row)
    }
    onAreaSelect(satisfiedRows.length > 0 ? satisfiedRows : null)
  }

  const finishDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    const press = pressRef.current
    pressRef.current = null
    dragRef.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    if (press && !press.moved) {
      if (!pickCurve(event)) {
        // Кривая не попала — пробуем выделить область.
        handleAreaClick(event)
      }
    }
  }

  const handlePointerLeave = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    pointerTypeRef.current = event.pointerType
    // На тач-экране оставляем подсказку «закреплённой» до следующего касания.
    if (event.pointerType === 'mouse' && !dragRef.current) setHover(null)
  }

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const downloadPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'crossover-graph.png')
    }, 'image/png')
  }

  const downloadCsv = () => {
    if (!vp) return
    const csv = buildCsv(curves, vp, size.w, size.h)
    downloadBlob(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      'crossover-values.csv',
    )
  }

  return (
    <div
      className="relative min-h-[300px] flex-1 overflow-hidden rounded-[14px] bg-card ring-1 ring-border/60"
      ref={wrapRef}
    >
      <canvas
        ref={canvasRef}
        className={cn(
          'absolute inset-0 block size-full touch-none',
          dragging ? 'cursor-grabbing' : 'cursor-crosshair',
        )}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onPointerLeave={handlePointerLeave}
      />

      <div className="absolute top-2 right-2 z-10 flex gap-1">
        <Button
          type="button"
          variant={showTangent ? 'secondary' : 'outline'}
          size="sm"
          className="h-7 rounded-md px-2 text-[11px]"
          onClick={() => setShowTangent((value) => !value)}
          aria-pressed={showTangent}
          aria-label="Tangent"
          title="Toggle tangent line"
        >
          Tangent
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 rounded-md bg-[var(--surface-translucent)] px-2 text-[11px]"
          onClick={downloadPng}
          disabled={!vp}
          aria-label="Download PNG"
          title="Download PNG"
        >
          PNG
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 rounded-md bg-[var(--surface-translucent)] px-2 text-[11px]"
          onClick={downloadCsv}
          disabled={!vp || curves.length === 0}
          aria-label="Download CSV"
          title="Download CSV"
        >
          CSV
        </Button>
      </div>

      {hint && (
        <div className="pointer-events-none absolute inset-x-0 top-[12%] flex justify-center px-4 text-center">
          <span className="max-w-[440px] rounded-[10px] border border-border bg-[var(--surface-translucent)] px-3.5 py-2 text-[13.5px] leading-snug text-muted-foreground">
            {hint}
          </span>
        </div>
      )}

      {tooltip && hover && (
        <div
          className="pointer-events-none absolute z-10 min-w-[120px] max-w-[220px] rounded-lg bg-[var(--tooltip-surface)] px-2.5 py-[7px] text-xs leading-[1.45] text-[var(--tooltip-text)] shadow-[0_6px_18px_rgba(17,24,39,0.18)] ring-1 ring-border/40"
          style={{
            left: Math.min(hover.px + 16, Math.max(0, size.w - 210)),
            top: Math.min(hover.py + 16, Math.max(0, size.h - 90)),
          }}
        >
          <div className="mb-0.5 text-xs text-[var(--tooltip-muted)]">
            x = {formatNumber(tooltip.x)}
          </div>
          {tooltip.values.map((value) => (
            <div
              className="flex items-center gap-1.5"
              key={value.key}
              style={{ opacity: hasActive && !value.active ? 0.55 : 1 }}
            >
              <span
                className="size-[7px] shrink-0 rounded-full"
                style={{ background: value.color }}
              />
              <span className="max-w-[110px] overflow-hidden text-ellipsis whitespace-nowrap text-xs opacity-85">
                {value.expr}
              </span>
              <span className="ml-auto tabular-nums">{formatNumber(value.y)}</span>
            </div>
          ))}
          {tangent && (
            <div className="mt-1 border-t border-border/40 pt-1 text-xs text-[var(--tooltip-muted)]">
              slope = {formatNumber(tangent.slope)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
