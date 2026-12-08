import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useElementWidth } from '@/hooks/useElementWidth'
import { formatDate, formatMoney, parseIsoDate } from '@/lib/format'
import { niceTicks } from './ticks'

export interface LinePoint {
  /** YYYY-MM-DD */
  date: string
  value: number
}

const HEIGHT = 240
const MARGIN = { top: 16, right: 16, bottom: 32, left: 64 }
/** Above this many points, individual markers become clutter; show only the last one. */
const MAX_MARKERS = 40

interface LineChartProps {
  points: LinePoint[]
  currency: string
  /** Series name, used for the accessible label and the tooltip. */
  label: string
}

/**
 * Single-series money-over-time chart: 2px line, 10% area wash, ringed markers, recessive grid,
 * crosshair tooltip that snaps to the nearest date, and ←/→ keyboard inspection.
 * Pair it with a table of the same data (the chart is not the only way to read the values).
 */
export function LineChart({ points: input, currency, label }: LineChartProps) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)

  const points = useMemo(
    () =>
      [...input]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((p) => ({ ...p, time: parseIsoDate(p.date).getTime() })),
    [input],
  )

  if (points.length === 0) return null

  const innerWidth = Math.max(width - MARGIN.left - MARGIN.right, 1)
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom
  const baseline = MARGIN.top + innerHeight

  const first = points[0]
  const last = points[points.length - 1]
  const ticks = niceTicks(
    Math.min(...points.map((p) => p.value)),
    Math.max(...points.map((p) => p.value)),
  )
  const yMin = ticks[0]
  const yMax = ticks[ticks.length - 1]

  const x = (time: number) =>
    MARGIN.left +
    (last.time === first.time
      ? innerWidth / 2
      : ((time - first.time) / (last.time - first.time)) * innerWidth)
  const y = (value: number) =>
    MARGIN.top + innerHeight - ((value - yMin) / (yMax - yMin)) * innerHeight

  // Area fills toward zero when it is on the axis, else toward the bottom.
  const areaBase = yMin <= 0 && yMax >= 0 ? y(0) : baseline
  const linePath = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.time)},${y(p.value)}`).join(' ')
  const areaPath = `${linePath} L${x(last.time)},${areaBase} L${x(first.time)},${areaBase} Z`

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    const pointerX = event.clientX - event.currentTarget.getBoundingClientRect().left
    let nearest = 0
    points.forEach((p, i) => {
      if (Math.abs(x(p.time) - pointerX) < Math.abs(x(points[nearest].time) - pointerX)) nearest = i
    })
    setActive(nearest)
  }

  function handleKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const step = event.key === 'ArrowLeft' ? -1 : 1
    setActive((i) => Math.min(points.length - 1, Math.max(0, (i ?? points.length - 1) + step)))
  }

  const activePoint = active !== null ? points[active] : null
  const tooltipLeft = activePoint ? Math.min(Math.max(x(activePoint.time), 80), width - 80) : 0

  return (
    <div ref={containerRef} className="relative" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`${label}: ${points.length} values from ${formatDate(first.date)} to ${formatDate(last.date)}. Use left and right arrow keys to inspect values.`}
          tabIndex={0}
          className="cursor-crosshair touch-pan-y rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive(points.length - 1)}
          onBlur={() => setActive(null)}
          onKeyDown={handleKeyDown}
        >
          {/* Recessive grid + y labels; the zero line is one step stronger. */}
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(tick)}
                y2={y(tick)}
                className={
                  tick === 0 && yMin < 0
                    ? 'stroke-slate-300 dark:stroke-slate-600'
                    : 'stroke-slate-200 dark:stroke-slate-800'
                }
                strokeWidth={1}
              />
              <text
                x={MARGIN.left - 10}
                y={y(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-slate-500 text-[11px] dark:fill-slate-400"
              >
                {formatMoney(tick, currency, { compact: true })}
              </text>
            </g>
          ))}

          {/* First / last date on the x axis */}
          <text
            x={x(first.time)}
            y={HEIGHT - 8}
            textAnchor={points.length === 1 ? 'middle' : 'start'}
            className="fill-slate-500 text-[11px] dark:fill-slate-400"
          >
            {formatDate(first.date)}
          </text>
          {points.length > 1 && (
            <text
              x={x(last.time)}
              y={HEIGHT - 8}
              textAnchor="end"
              className="fill-slate-500 text-[11px] dark:fill-slate-400"
            >
              {formatDate(last.date)}
            </text>
          )}

          {/* Series: brand-600 on light, brand-500 on dark (validated against both card surfaces). */}
          <g className="text-brand-600 dark:text-brand-500">
            <path d={areaPath} fill="currentColor" fillOpacity={0.1} />
            <path
              d={linePath}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {activePoint && (
              <line
                x1={x(activePoint.time)}
                x2={x(activePoint.time)}
                y1={MARGIN.top}
                y2={baseline}
                className="stroke-slate-400 dark:stroke-slate-500"
                strokeWidth={1}
              />
            )}

            {points.map((p, i) =>
              points.length <= MAX_MARKERS || i === points.length - 1 || i === active ? (
                <circle
                  key={p.date}
                  cx={x(p.time)}
                  cy={y(p.value)}
                  r={i === active ? 6 : 4}
                  fill="currentColor"
                  strokeWidth={2}
                  className="stroke-white dark:stroke-slate-900"
                />
              ) : null,
            )}
          </g>
        </svg>
      )}

      {activePoint && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-800"
          style={{ left: tooltipLeft, top: y(activePoint.value) - 12 }}
        >
          <p className="text-slate-500 dark:text-slate-400">{formatDate(activePoint.date)}</p>
          <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
            <span className="h-0.5 w-3 rounded-full bg-brand-600 dark:bg-brand-500" aria-hidden />
            <span className="sr-only">{label}:</span>
            {formatMoney(activePoint.value, currency)}
          </p>
        </div>
      )}
    </div>
  )
}
