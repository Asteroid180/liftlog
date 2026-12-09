import { useState } from 'react'

const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parseYmd = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d) }
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/**
 * Month-grid date picker. value/onPick use "YYYY-MM-DD" (local time).
 * Future dates are disabled. Days that already have a workout get a dot.
 */
export default function Calendar({ value, onPick, marked = new Set() }) {
  const sel = parseYmd(value)
  const today = new Date()
  const todayStr = ymd(today)
  const [view, setView] = useState(new Date(sel.getFullYear(), sel.getMonth(), 1))

  const first = new Date(view.getFullYear(), view.getMonth(), 1)
  const lead = (first.getDay() + 6) % 7 // Monday-first
  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const atCurrentMonth = view.getFullYear() === today.getFullYear() && view.getMonth() === today.getMonth()
  const shift = (n) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1))

  return (
    <div className="cal">
      <div className="cal-head">
        <button className="btn icon" aria-label="Previous month" onClick={() => shift(-1)}>‹</button>
        <b>{view.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b>
        <button className="btn icon" aria-label="Next month" disabled={atCurrentMonth} onClick={() => shift(1)}>›</button>
      </div>
      <div className="cal-grid">
        {DOW.map((d, i) => <span key={i} className="cal-dow">{d}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={i} />
          const s = `${view.getFullYear()}-${pad(view.getMonth() + 1)}-${pad(d)}`
          const cls = ['cal-day']
          if (s === value.slice(0, 10)) cls.push('sel')
          if (s === todayStr) cls.push('today')
          if (marked.has(s)) cls.push('marked')
          return (
            <button key={i} className={cls.join(' ')} disabled={s > todayStr} onClick={() => onPick(s)}>{d}</button>
          )
        })}
      </div>
      <button className="btn wide" onClick={() => onPick(todayStr)}>Today</button>
    </div>
  )
}
