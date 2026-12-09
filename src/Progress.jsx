import { useMemo, useState } from 'react'
import LineChart from './Chart.jsx'
import { exerciseStats, fmt1, fmtDate, fmtKg, num } from './logic.js'

export default function Progress({ state, onOpen, scope, setScope, logName, multipleLogs }) {
  const rows = useMemo(() => state.exercises
    .map((e) => ({ e, st: exerciseStats(state.workouts, e.id) }))
    .filter((r) => r.st.sessions.length)
    .sort((a, b) => (a.st.sessions[0].date < b.st.sessions[0].date ? 1 : -1)),
  [state])

  return (
    <>
      <div className="topbar"><h1>Progress</h1></div>
      {multipleLogs && (
        <div className="seg scope-seg" role="tablist" aria-label="Which Logs">
          <button className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>All Logs</button>
          <button className={scope === 'log' ? 'on' : ''} onClick={() => setScope('log')}>{logName}</button>
        </div>
      )}
      {rows.length === 0 ? (
        <div className="empty"><p className="muted">Finish a workout and your exercises will show up here with personal records.</p></div>
      ) : (
        <section className="sheet">
          <table className="grid">
            <thead>
              <tr>
                <th className="c-ex">Exercise</th>
                <th>Best set</th>
                <th>e1RM</th>
                <th>Last</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ e, st }) => (
                <tr key={e.id} className="tap" onClick={() => onOpen(e.id)}>
                  <td className="c-ex">{e.name}</td>
                  <td>{fmtKg(num(st.bestE.kg))}×{fmtKg(num(st.bestE.reps))}</td>
                  <td>{fmt1(st.bestE.value)}</td>
                  <td className="muted small">{fmtDate(st.sessions[0].date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <p className="muted small note">e1RM = estimated one-rep max (Epley: kg × (1 + reps/30)). Tap an exercise for its full history.</p>
    </>
  )
}

export function ExerciseDetail({ state, exId, name }) {
  const st = useMemo(() => exerciseStats(state.workouts, exId), [state.workouts, exId])
  if (!st.sessions.length) return (<><h2>{name}</h2><p className="muted">No completed sets yet.</p></>)

  const chrono = [...st.sessions].reverse()
  return (
    <>
      <h2>{name}</h2>
      <div className="stats">
        <div><b>{fmt1(st.bestE.value)}</b><span>best e1RM kg</span><small>{fmtKg(num(st.bestE.kg))}×{fmtKg(num(st.bestE.reps))} · {fmtDate(st.bestE.date)}</small></div>
        <div><b>{fmtKg(num(st.bestKg.kg))}</b><span>heaviest kg</span><small>×{fmtKg(num(st.bestKg.reps))} · {fmtDate(st.bestKg.date)}</small></div>
        <div><b>{st.sessions.length}</b><span>sessions</span><small>{st.totalSets} sets</small></div>
      </div>
      <ProgressChart chrono={chrono} />
      <table className="grid">
        <thead><tr><th>Date</th><th>Sets</th><th>e1RM</th><th>Vol</th></tr></thead>
        <tbody>
          {st.sessions.map((s, i) => (
            <tr key={i}>
              <td className="small">{fmtDate(s.date)}</td>
              <td className="small">{s.sets.map((x) => `${fmtKg(num(x.kg))}×${fmtKg(num(x.reps))}`).join('  ')}</td>
              <td>{fmt1(s.e1rm)}</td>
              <td className="muted small">{Math.round(s.volume)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

const METRICS = {
  heavy: { name: 'Heaviest', unit: 'kg', get: (s) => s.maxKg, label: (s) => `top set ${fmtKg(num(s.heavy.kg))}×${fmtKg(num(s.heavy.reps))}` },
  volume: { name: 'Volume', unit: 'kg', get: (s) => s.volume, label: (s) => `${s.sets.length} sets, kg × reps summed` },
  e1rm: { name: 'Est. 1RM', unit: 'kg', get: (s) => s.e1rm, label: (s) => `from ${fmtKg(num(s.top.kg))}×${fmtKg(num(s.top.reps))}` },
}
const RANGES = [['3M', 91], ['6M', 182], ['1Y', 365], ['All', null]]
const DAY = 86400000

function load(key, fallback) {
  try { return localStorage.getItem(key) || fallback } catch { return fallback }
}
function store(key, v) {
  try { localStorage.setItem(key, v) } catch { /* ignore */ }
}

function ProgressChart({ chrono }) {
  const [metric, setMetric] = useState(() => (METRICS[load('liftlog.chart.metric')] ? load('liftlog.chart.metric') : 'heavy'))
  const [range, setRange] = useState(() => load('liftlog.chart.range', 'All'))
  const m = METRICS[metric]

  const points = useMemo(() => {
    const days = RANGES.find(([k]) => k === range)?.[1]
    const cutoff = days ? Date.now() - days * DAY : -Infinity
    return chrono
      .map((s) => ({ t: new Date(s.date).getTime(), y: m.get(s), label: m.label(s) }))
      .filter((p) => p.t >= cutoff)
  }, [chrono, metric, range])

  const change = points.length > 1 ? points[points.length - 1].y - points[0].y : null

  return (
    <div className="chart-box">
      <div className="seg-row">
        <div className="seg" role="tablist" aria-label="Metric">
          {Object.entries(METRICS).map(([k, v]) => (
            <button key={k} className={k === metric ? 'on' : ''} onClick={() => { setMetric(k); store('liftlog.chart.metric', k) }}>{v.name}</button>
          ))}
        </div>
        <div className="seg small-seg" role="tablist" aria-label="Range">
          {RANGES.map(([k]) => (
            <button key={k} className={k === range ? 'on' : ''} onClick={() => { setRange(k); store('liftlog.chart.range', k) }}>{k}</button>
          ))}
        </div>
      </div>
      {change !== null && (
        <div className="chart-change">
          <span className={change > 0 ? 'up' : change < 0 ? 'down' : ''}>{change > 0 ? '+' : ''}{metric === 'heavy' ? fmtKg(change) : fmt1(change)} kg</span>
          <span className="muted small"> over {points.length} sessions in range</span>
        </div>
      )}
      <LineChart points={points} unit={m.unit} fmt={metric === 'heavy' ? fmtKg : fmt1} />
    </div>
  )
}
