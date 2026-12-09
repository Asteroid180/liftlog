import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { fmtKg } from './logic.js'

const DAY = 86400000

/** "Nice" axis ticks covering [min, max]. */
export function niceTicks(min, max, target = 4) {
  if (min === max) { const pad = Math.max(Math.abs(min) * 0.1, 1); min -= pad; max += pad }
  const raw = (max - min) / target
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6)
  return { lo, hi, ticks }
}

const fmtShort = (t, withYear) =>
  new Date(t).toLocaleDateString('en-GB', withYear ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' })

const fmtAxis = (v) => (v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${fmtKg(v / 1000)}k` : fmtKg(v))

/**
 * Time-series line chart. points: [{t: ms, y: number, label: string}]
 * The x-axis is true time (gaps between sessions are shown to scale).
 */
export default function LineChart({ points, unit, fmt = fmtKg }) {
  const wrap = useRef()
  const [w, setW] = useState(320)
  const [sel, setSel] = useState(null)
  const H = 200
  const M = { l: 44, r: 12, t: 12, b: 26 }

  useLayoutEffect(() => {
    const el = wrap.current
    const ro = new ResizeObserver(() => setW(el.clientWidth || 320))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { setSel(null) }, [points])

  const g = useMemo(() => {
    if (!points.length) return null
    const ys = points.map((p) => p.y)
    const { lo, hi, ticks } = niceTicks(Math.min(...ys), Math.max(...ys))
    let t0 = points[0].t, t1 = points[points.length - 1].t
    if (t1 - t0 < DAY) { t0 -= 3 * DAY; t1 += 3 * DAY }
    const iw = w - M.l - M.r, ih = H - M.t - M.b
    const x = (t) => M.l + ((t - t0) / (t1 - t0)) * iw
    const y = (v) => M.t + ih - ((v - lo) / (hi - lo)) * ih
    const withYear = t1 - t0 > 300 * DAY
    const nx = w < 360 ? 3 : 4
    const xt = Array.from({ length: nx }, (_, i) => t0 + ((t1 - t0) * i) / (nx - 1))
    return { ticks, x, y, xt, withYear, iw, ih }
  }, [points, w])

  if (!g) return <div ref={wrap} className="chart empty-chart">No data in this range.</div>

  const pts = points.map((p) => [g.x(p.t), g.y(p.y)])
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    let best = 0
    pts.forEach(([X], i) => { if (Math.abs(X - px) < Math.abs(pts[best][0] - px)) best = i })
    setSel(best)
  }
  const s = sel !== null ? points[sel] : null

  return (
    <div ref={wrap} className="chart">
      <svg width={w} height={H} onPointerDown={pick} onPointerMove={(e) => e.buttons && pick(e)}>
        {g.ticks.map((v) => (
          <g key={v}>
            <line className="grid-line" x1={M.l} x2={w - M.r} y1={g.y(v)} y2={g.y(v)} />
            <text className="axis" x={M.l - 6} y={g.y(v) + 4} textAnchor="end">{fmtAxis(v)}</text>
          </g>
        ))}
        {g.xt.map((t, i) => (
          <text key={i} className="axis" x={g.x(t)} y={H - 6}
            textAnchor={i === 0 ? 'start' : i === g.xt.length - 1 ? 'end' : 'middle'}>
            {fmtShort(t, g.withYear)}
          </text>
        ))}
        {pts.length > 1 && <polyline className="line" points={pts.map((p) => p.join(',')).join(' ')} />}
        {pts.map(([X, Y], i) => (
          <circle key={i} className={'dot' + (i === sel ? ' on' : '')} cx={X} cy={Y} r={i === sel ? 5 : 3} />
        ))}
        {s && <line className="cursor" x1={pts[sel][0]} x2={pts[sel][0]} y1={M.t} y2={H - M.b} />}
      </svg>
      <div className="chart-readout">
        {s ? (
          <><b>{fmt(s.y)} {unit}</b> <span className="muted">· {new Date(s.t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {s.label}</span></>
        ) : (
          <span className="muted">Tap the chart to inspect a session</span>
        )}
      </div>
    </div>
  )
}
