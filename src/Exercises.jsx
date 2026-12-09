import { useMemo, useState } from 'react'
import { byDateDesc, fmtDate, isValidSet, uid } from './logic.js'
import { ask, notify, promptText } from './dialog.jsx'

/** Exercise library: search, add, rename, delete (unused only), tap for history. */
export default function Exercises({ state, setState, onOpen }) {
  const [q, setQ] = useState('')

  // Last date and number of sessions per exercise (finished workouts, any Log)
  const usage = useMemo(() => {
    const m = {}
    for (const w of [...state.workouts].sort(byDateDesc)) {
      if (!w.finished) continue
      for (const it of w.items) {
        if (!it.sets.some(isValidSet)) continue
        const u = (m[it.exId] ??= { last: w.date, count: 0 })
        u.count++
      }
    }
    return m
  }, [state.workouts])
  const inUse = useMemo(() => new Set([
    ...state.workouts.flatMap((w) => w.items.map((it) => it.exId)),
  ]), [state.workouts])

  const query = q.trim().toLowerCase()
  const list = [...state.exercises]
    .filter((e) => e.name.toLowerCase().includes(query))
    .sort((a, b) => a.name.localeCompare(b.name))

  const addExercise = async (initial = '') => {
    const name = await promptText('New exercise', initial, { ok: 'Add', placeholder: 'e.g. Cable Fly' })
    if (!name?.trim()) return
    if (state.exercises.some((e) => e.name.toLowerCase() === name.trim().toLowerCase())) return notify('That exercise already exists.')
    setState((s) => ({ ...s, exercises: [...s.exercises, { id: uid(), name: name.trim() }] }))
    setQ('')
  }
  const renameExercise = async (e) => {
    const name = await promptText('Rename exercise', e.name)
    if (!name?.trim() || name.trim() === e.name) return
    if (state.exercises.some((x) => x.id !== e.id && x.name.toLowerCase() === name.trim().toLowerCase())) return notify('That exercise already exists.')
    setState((s) => ({ ...s, exercises: s.exercises.map((x) => (x.id === e.id ? { ...x, name: name.trim() } : x)) }))
  }
  const deleteExercise = async (e) => {
    if (!(await ask('It will also be removed from any saved workouts.', { title: `Delete “${e.name}”?`, ok: 'Delete', danger: true }))) return
    setState((s) => ({
      ...s,
      exercises: s.exercises.filter((x) => x.id !== e.id),
      templates: s.templates.map((t) => ({ ...t, items: t.items.filter((it) => it.exId !== e.id) })),
    }))
  }

  return (
    <>
      <div className="topbar">
        <h1>Exercises</h1>
        <button className="btn primary sm" onClick={() => addExercise()}>+ Add</button>
      </div>
      <input className="search" placeholder={`Search ${state.exercises.length} exercises…`} value={q} onChange={(e) => setQ(e.target.value)} />

      <section className="panel ex-panel">
        {list.length === 0 && (
          <div className="list-row">
            <span className="muted">No match.</span>
            <button className="btn sm" onClick={() => addExercise(q.trim())}>Add “{q.trim()}”</button>
          </div>
        )}
        {list.map((e) => {
          const u = usage[e.id]
          return (
            <div key={e.id} className="list-row">
              <button className="ex-open" onClick={() => onOpen(e.id)}>
                <span>{e.name}</span>
                <span className="muted small">{u ? `${u.count} session${u.count === 1 ? '' : 's'} · last ${fmtDate(u.last)}` : 'Not logged yet'}</span>
              </button>
              <div className="row-actions">
                <button className="btn sm" onClick={() => renameExercise(e)}>Rename</button>
                {!inUse.has(e.id) && <button className="btn sm danger" onClick={() => deleteExercise(e)}>Delete</button>}
              </div>
            </div>
          )
        })}
      </section>
      <p className="muted small note">Tap an exercise for its history and charts. Exercises you’ve logged can be renamed but not deleted, so your history stays intact.</p>
    </>
  )
}
