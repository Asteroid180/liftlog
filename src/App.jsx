import { useEffect, useMemo, useRef, useState } from 'react'
import Sheet from './Sheet.jsx'
import Progress, { ExerciseDetail } from './Progress.jsx'
import Settings from './Settings.jsx'
import Calendar from './Calendar.jsx'
import { byDateDesc, cleanWorkout, lastSessionSets, nowISO, uid } from './logic.js'
import { loadState, onBack, saveState, tap } from './platform.js'
import { DialogHost, ask, closeDialog, promptText } from './dialog.jsx'

export default function App() {
  const [state, setState] = useState(loadState)
  const [tab, setTab] = useState('log')
  const [editingId, setEditingId] = useState(null)
  const [modal, setModal] = useState(null) // {type, ...}
  const [toast, setToast] = useState(null)

  useEffect(() => { saveState(state) }, [state])

  // Hardware back: close modal → leave edit mode → go to Log tab → minimise
  const backRef = useRef(() => false)
  useEffect(() => {
    backRef.current = () => {
      if (closeDialog()) return true
      if (modal) { setModal(null); return true }
      if (editingId) { setEditingId(null); return true }
      if (tab !== 'log') { setTab('log'); return true }
      return false
    }
  }, [modal, editingId, tab])
  useEffect(() => onBack(() => backRef.current()), [])

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2500)
  }

  const exById = useMemo(() => Object.fromEntries(state.exercises.map((e) => [e.id, e])), [state.exercises])
  const exName = (id) => exById[id]?.name ?? 'Unknown'
  const workouts = useMemo(() => [...state.workouts].sort(byDateDesc), [state.workouts])
  const active = workouts.find((w) => !w.finished)
  const past = workouts.filter((w) => w.finished)

  // ---- mutations ----
  const updateWorkout = (id) => (fn) =>
    setState((s) => ({ ...s, workouts: s.workouts.map((w) => (w.id === id ? fn(w) : w)) }))

  const newItem = (exId, workoutsList) => {
    const last = lastSessionSets(workoutsList, exId)
    const n = last ? last.sets.length : 3
    return { id: uid(), exId, sets: Array.from({ length: n }, () => ({ id: uid(), kg: '', reps: '' })) }
  }

  const startWorkout = (template) => {
    setState((s) => {
      const w = {
        id: uid(), date: nowISO(), title: template?.name ?? '', finished: false,
        items: (template?.exIds ?? []).filter((id) => s.exercises.some((e) => e.id === id))
          .map((exId) => newItem(exId, s.workouts)),
      }
      return { ...s, workouts: [...s.workouts, w] }
    })
    setModal(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    tap()
  }

  const finishWorkout = async (id) => {
    const w = state.workouts.find((x) => x.id === id)
    const cleaned = cleanWorkout(w)
    if (!cleaned.items.length) {
      if (await ask('None of the sets have both kg and reps filled in.', { title: 'Discard this workout?', ok: 'Discard', danger: true }))
        setState((s) => ({ ...s, workouts: s.workouts.filter((x) => x.id !== id) }))
      return
    }
    setState((s) => ({ ...s, workouts: s.workouts.map((x) => (x.id === id ? { ...cleaned, finished: true } : x)) }))
    tap()
    showToast('Workout saved 💪')
  }

  const doneEditing = (id) => {
    setState((s) => ({ ...s, workouts: s.workouts.map((x) => (x.id === id ? cleanWorkout(x) : x)) }))
    setEditingId(null)
  }

  const deleteWorkout = async (id) => {
    setModal(null)
    if (!(await ask('This can’t be undone.', { title: 'Delete this workout?', ok: 'Delete', danger: true }))) return
    setState((s) => ({ ...s, workouts: s.workouts.filter((x) => x.id !== id) }))
    if (editingId === id) setEditingId(null)
    setModal(null)
  }

  const saveAsTemplate = async (w) => {
    setModal(null)
    const name = await promptText('Template name', w.title || 'My workout')
    if (!name) return
    const exIds = [...new Set(w.items.map((it) => it.exId))]
    setState((s) => ({ ...s, templates: [...s.templates, { id: uid(), name: name.trim(), exIds }] }))
    setModal(null)
    showToast(`Saved template “${name.trim()}”`)
  }

  const addExerciseTo = (workoutId, exId) => {
    updateWorkout(workoutId)((w) => ({ ...w, items: [...w.items, newItem(exId, state.workouts.filter((x) => x.id !== workoutId))] }))
    setModal(null)
  }

  const createExercise = (name) => {
    const ex = { id: uid(), name: name.trim() }
    setState((s) => ({ ...s, exercises: [...s.exercises, ex] }))
    return ex.id
  }

  const itemAction = (workoutId, itemId, action) => {
    updateWorkout(workoutId)((w) => {
      const idx = w.items.findIndex((it) => it.id === itemId)
      const items = [...w.items]
      const it = items[idx]
      if (action === 'addSet') {
        const last = it.sets[it.sets.length - 1]
        items[idx] = { ...it, sets: [...it.sets, { id: uid(), kg: last?.kg ?? '', reps: last?.reps ?? '' }] }
      } else if (action === 'removeSet') {
        items[idx] = { ...it, sets: it.sets.slice(0, -1) }
      } else if (action === 'up' && idx > 0) {
        [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]]
      } else if (action === 'down' && idx < items.length - 1) {
        [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]]
      } else if (action === 'remove') {
        items.splice(idx, 1)
      }
      return { ...w, items }
    })
    if (action === 'remove' || action === 'up' || action === 'down') setModal(null)
  }

  const sheetActions = (w, isActive) => ({
    finish: () => finishWorkout(w.id),
    doneEditing: () => doneEditing(w.id),
    menu: () => setModal({ type: 'sheetMenu', workoutId: w.id, isActive }),
    exMenu: (itemId) => setModal({ type: 'exMenu', workoutId: w.id, itemId }),
    addExercise: () => setModal({ type: 'picker', workoutId: w.id }),
    pickDate: () => setModal({ type: 'date', workoutId: w.id }),
  })

  // Recently-used exercises float to the top of the picker
  const recentOrder = useMemo(() => {
    const order = {}
    workouts.forEach((w, i) => w.items.forEach((it) => { if (!(it.exId in order)) order[it.exId] = i }))
    return order
  }, [workouts])

  return (
    <div className="app">
      <main className="content">
        {tab === 'log' && (
          <>
            <div className="topbar">
              <h1>LiftLog</h1>
              {!active && (
                <button className="btn primary" onClick={() => (state.templates.length ? setModal({ type: 'start' }) : startWorkout())}>
                  + New workout
                </button>
              )}
            </div>

            {active && (
              <Sheet
                key={active.id}
                workout={active} workouts={state.workouts} exName={exName}
                editable isActive update={updateWorkout(active.id)} actions={sheetActions(active, true)}
              />
            )}

            {past.length === 0 && !active && (
              <div className="empty">
                <p>No workouts yet.</p>
                <p className="muted">Tap <b>New workout</b> to start your first sheet. Past sessions will stack up underneath so you can always see what you did last time.</p>
              </div>
            )}

            {past.map((w) => (
              <Sheet
                key={w.id}
                workout={w} workouts={state.workouts} exName={exName}
                editable={editingId === w.id} isActive={false}
                update={updateWorkout(w.id)} actions={sheetActions(w, false)}
              />
            ))}
          </>
        )}

        {tab === 'progress' && (
          <Progress state={state} onOpen={(exId) => setModal({ type: 'exDetail', exId })} />
        )}

        {tab === 'settings' && (
          <Settings state={state} setState={setState} showToast={showToast} />
        )}
      </main>

      <nav className="tabs">
        {[['log', 'Log', '▤'], ['progress', 'Progress', '↗'], ['settings', 'Settings', '⚙']].map(([id, label, icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <span className="tab-icon">{icon}</span>{label}
          </button>
        ))}
      </nav>

      {toast && <div className="toast">{toast}</div>}
      <DialogHost />

      {modal && (
        <div className="backdrop" onClick={() => setModal(null)}>
          <div className={'modal' + (modal.type === 'exDetail' ? ' tall' : '')} onClick={(e) => e.stopPropagation()}>
            {modal.type === 'start' && (
              <>
                <h2>Start workout</h2>
                <button className="row-btn" onClick={() => startWorkout()}>Empty workout</button>
                {state.templates.map((t) => (
                  <button key={t.id} className="row-btn" onClick={() => startWorkout(t)}>
                    {t.name}
                    <span className="muted small">{t.exIds.map(exName).join(', ')}</span>
                  </button>
                ))}
              </>
            )}

            {modal.type === 'picker' && (
              <Picker
                exercises={state.exercises} recentOrder={recentOrder}
                onPick={(exId) => addExerciseTo(modal.workoutId, exId)}
                onCreate={(name) => addExerciseTo(modal.workoutId, createExercise(name))}
              />
            )}

            {modal.type === 'exMenu' && (() => {
              const w = state.workouts.find((x) => x.id === modal.workoutId)
              const it = w?.items.find((x) => x.id === modal.itemId)
              if (!it) return null
              const act = (a) => itemAction(modal.workoutId, modal.itemId, a)
              return (
                <>
                  <h2>{exName(it.exId)}</h2>
                  <button className="row-btn" onClick={() => act('addSet')}>Add set</button>
                  <button className="row-btn" disabled={!it.sets.length} onClick={() => act('removeSet')}>Remove last set</button>
                  <button className="row-btn" onClick={() => act('up')}>Move up</button>
                  <button className="row-btn" onClick={() => act('down')}>Move down</button>
                  <button className="row-btn" onClick={() => setModal({ type: 'exDetail', exId: it.exId })}>View history</button>
                  <button className="row-btn danger" onClick={() => act('remove')}>Remove exercise</button>
                </>
              )
            })()}

            {modal.type === 'sheetMenu' && (() => {
              const w = state.workouts.find((x) => x.id === modal.workoutId)
              if (!w) return null
              return (
                <>
                  <h2>{w.title || 'Workout'}</h2>
                  {!modal.isActive && editingId !== w.id && (
                    <button className="row-btn" onClick={() => { setEditingId(w.id); setModal(null) }}>Edit</button>
                  )}
                  <button className="row-btn" disabled={!w.items.length} onClick={() => saveAsTemplate(w)}>Save as template</button>
                  <button className="row-btn danger" onClick={() => deleteWorkout(w.id)}>
                    {modal.isActive ? 'Discard workout' : 'Delete workout'}
                  </button>
                </>
              )
            })()}

            {modal.type === 'date' && (() => {
              const w = state.workouts.find((x) => x.id === modal.workoutId)
              if (!w) return null
              const marked = new Set(state.workouts.filter((x) => x.id !== w.id).map((x) => x.date.slice(0, 10)))
              return (
                <>
                  <h2>Workout date</h2>
                  <Calendar
                    value={w.date} marked={marked}
                    onPick={(day) => {
                      // keep the original time of day so same-day workouts stay in order
                      updateWorkout(w.id)((x) => ({ ...x, date: day + x.date.slice(10) }))
                      setModal(null)
                    }}
                  />
                </>
              )
            })()}

            {modal.type === 'exDetail' && (
              <ExerciseDetail state={state} exId={modal.exId} name={exName(modal.exId)} />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Picker({ exercises, recentOrder, onPick, onCreate }) {
  const [q, setQ] = useState('')
  const query = q.trim().toLowerCase()
  const list = exercises
    .filter((e) => e.name.toLowerCase().includes(query))
    .sort((a, b) => (recentOrder[a.id] ?? 1e9) - (recentOrder[b.id] ?? 1e9) || a.name.localeCompare(b.name))
  const exact = exercises.some((e) => e.name.toLowerCase() === query)
  return (
    <>
      <h2>Add exercise</h2>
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
