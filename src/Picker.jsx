import { useState } from 'react'

/** Searchable exercise list with create-new. */
export default function Picker({ exercises, recentOrder, onPick, onCreate, onBack }) {
  const [q, setQ] = useState('')
  const query = q.trim().toLowerCase()
  const list = exercises
    .filter((e) => e.name.toLowerCase().includes(query))
    .sort((a, b) => (recentOrder[a.id] ?? 1e9) - (recentOrder[b.id] ?? 1e9) || a.name.localeCompare(b.name))
  const exact = exercises.some((e) => e.name.toLowerCase() === query)
  return (
    <>
      <h2>{onBack && <button className="btn icon back" aria-label="Back" onClick={onBack}>‹</button>}Add exercise</h2>
      <input className="search" autoFocus placeholder="Search or create…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="picker-list">
        {query && !exact && (
          <button className="row-btn accent" onClick={() => onCreate(q)}>+ Create “{q.trim()}”</button>
        )}
        {list.map((e) => (
          <button key={e.id} className="row-btn" onClick={() => onPick(e.id)}>{e.name}</button>
        ))}
      </div>
    </>
  )
}
