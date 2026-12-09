import { useMemo } from 'react'
import { exerciseStats, fmtDate, fmtKg, num } from './logic.js'

export default function Progress({ state, onOpen }) {
  const rows = useMemo(() => state.exercises
    .map((e) => ({ e, st: exerciseStats(state.workouts, e.id) }))
    .filter((r) => r.st.sessions.length)
    .sort((a, b) => (a.st.sessions[0].date < b.st.sessions[0].date ? 1 : -1)),
  [state])

  return (
    <>
      <div className="topbar"><h1>Progress</h1></div>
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
                  <td>{fmtKg(st.bestE.value)}</td>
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
        <div><b>{fmtKg(st.bestE.value)}</b><span>best e1RM kg</span><small>{fmtKg(num(st.bestE.kg))}×{fmtKg(num(st.bestE.reps))} · {fmtDate(st.bestE.date)}</small></div>
        <div><b>{fmtKg(num(st.bestKg.kg))}</b><span>heaviest kg</span><small>×{fmtKg(num(st.bestKg.reps))} · {fmtDate(st.bestKg.date)}</small></div>
        <div><b>{st.sessions.length}</b><span>sessions</span><small>{st.totalSets} sets</small></div>
      </div>
      {chrono.length > 1 && <Spark values={chrono.map((s) => s.e1rm)} />}
      <table className="grid">
        <thead><tr><th>Date</th><th>Sets</th><th>e1RM</th><th>Vol</th></tr></thead>
        <tbody>
          {st.sessions.map((s, i) => (
            <tr key={i}>
              <td className="small">{fmtDate(s.date)}</td>
              <td className="small">{s.sets.map((x) => `${fmtKg(num(x.kg))}×${fmtKg(num(x.reps))}`).join('  ')}</td>
              <td>{fmtKg(s.e1rm)}</td>
              <td className="muted small">{Math.round(s.volume)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function Spark({ values }) {
  const W = 320, H = 80, P = 6
  const min = Math.min(...values), max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => [
    P + (i * (W - 2 * P)) / (values.length - 1),
    H - P - ((v - min) * (H - 2 * P)) / span,
  ])
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-label="Estimated 1RM trend">
      <polyline points={pts.map((p) => p.join(',')).join(' ')} />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.5" />)}
    </svg>
  )
}
