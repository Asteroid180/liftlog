import { useEffect, useMemo, useRef, useState } from 'react'
import Sheet from './Sheet.jsx'
import Progress, { ExerciseDetail } from './Progress.jsx'
import Settings from './Settings.jsx'
import Calendar from './Calendar.jsx'
import Picker from './Picker.jsx'
import TemplateEditor from './TemplateEditor.jsx'
import { byDateDesc, cleanWorkout, lastSessionSets, nowISO, sampleState, uid } from './logic.js'
import { loadState, onBack, saveState, tap } from './platform.js'
import { DialogHost, ask, closeDialog } from './dialog.jsx'

export default function App() {
  const [state, setState] = useState(loadState)
  const [tab, setTab] = useState('log')
  const [editingId, setEditingId] = useState(null)
  const [modal, setModal] = useState(null) // {type, ...}
  const [toast, setToast] = useState(null)
  const [savedOpen, setSavedOpen] = useState(false)
  const [savedQ, setSavedQ] = useState('')

  useEffect(() => { saveState(state) }, [state])

  // Hardware back: close modal → leave edit mode → go to Log tab → minimise
  const backRef = useRef(() => false)
  useEffect(() => {
    backRef.current = () => {
      if (closeDialog()) return true
      if (savedOpen) { setSavedOpen(false); return true }
      if (modal) { setModal(null); return true }
      if (editingId) { setEditingId(null); return true }
      if (tab !== 'log') { setTab('log'); return true }
      return false
    }
  }, [modal, editingId, tab, savedOpen])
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

  const newItem = (exId, workoutsList, count) => {
    const last = lastSessionSets(workoutsList, exId)
    const n = count ?? (last ? last.sets.length : 3)
    return { id: uid(), exId, sets: Array.from({ length: n }, () => ({ id: uid(), kg: '', reps: '' })) }
  }

  const startWorkout = (template) => {
    setState((s) => {
      const w = {
        id: uid(), date: nowISO(), title: template?.name ?? '', finished: false,
        items: (template?.items ?? []).filter((it) => s.exercises.some((e) => e.id === it.exId))
          .map((it) => newItem(it.exId, s.workouts, it.sets ?? undefined)),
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

  // Opens the template editor pre-filled from a workout
  const saveAsTemplate = (w) => {
    setModal({
      type: 'tplEdit',
      template: { name: w.title || '', items: w.items.map((it) => ({ exId: it.exId, sets: Math.max(1, it.sets.length) })) },
    })
  }

  const saveTemplate = (t) => {
    setState((s) => ({
      ...s,
      templates: s.templates.some((x) => x.id === t.id)
        ? s.templates.map((x) => (x.id === t.id ? t : x))
        : [...s.templates, t],
    }))
    setModal(null)
    showToast(`Saved “${t.name}”`)
  }

  const deleteTemplate = async (t) => {
    setModal(null)
    if (await ask('Your logged workouts aren’t affected.', { title: `Delete “${t.name}”?`, ok: 'Delete', danger: true }))
      setState((s) => ({ ...s, templates: s.templates.filter((x) => x.id !== t.id) }))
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
            </div>

            {!active && (
              <div className="start">
                <button className="start-btn primary" onClick={() => startWorkout()}>+ Blank workout</button>
                <button className={'start-btn' + (savedOpen ? ' open' : '')} onClick={() => { setSavedOpen((o) => !o); setSavedQ('') }}>
                  Saved workout <span className="caret">▾</span>
                </button>
                {savedOpen && (
                  <>
                    <div className="dd-catch" onClick={() => setSavedOpen(false)} />
                    <div className="dropdown" role="menu">
                      {state.templates.length > 6 && (
                        <input className="search dd-search" placeholder="Search saved workouts…" value={savedQ}
                          onChange={(e) => setSavedQ(e.target.value)} />
                      )}
                      <div className="dd-list">
                        {state.templates.length === 0 && (
                          <p className="muted small dd-empty">No saved workouts yet. Create one like “Push Day” to load all its exercises in one tap.</p>
                        )}
                        {[...state.templates]
                          .filter((t) => t.name.toLowerCase().includes(savedQ.trim().toLowerCase()))
                          .sort((a, b) => a.name.localeCompare(b.name))
                          .map((t) => (
                            <button key={t.id} className="dd-item" role="menuitem"
                              onClick={() => { setSavedOpen(false); startWorkout(t) }}>
                              <span>{t.name}</span>
                              <span className="muted small">{t.items.map((it) => exName(it.exId)).join(', ')}</span>
                            </button>
                          ))}
                      </div>
                      <button className="dd-item dd-new" onClick={() => { setSavedOpen(false); setModal({ type: 'tplEdit', template: null }) }}>
                        + Create saved workout
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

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
                <p className="muted">Start a workout above. Past sessions stack up underneath so you can always see what you did last time.</p>
                {state.templates.length === 0 && (
                  <button className="btn" onClick={() => { setState(sampleState()); showToast('Sample data loaded') }}>Try it with sample data</button>
                )}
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
          <Settings state={state} setState={setState} showToast={showToast}
            onEditTemplate={(t) => setModal({ type: 'tplEdit', template: t })} />
        )}
      </main>

      <nav className="tabs">
        {[['log', 'Log', '▤'], ['progress', 'Progress', '↗'], ['settings', 'Settings', '⚙']].map(([id, label, icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setModal(null); setSavedOpen(false) }}>
            <span className="tab-icon">{icon}</span>{label}
          </button>
        ))}
      </nav>

      {toast && <div className="toast">{toast}</div>}
      <DialogHost />

      {modal && (
        <div className="backdrop" onClick={() => setModal(null)}>
          <div className={'modal' + (modal.type === 'exDetail' ? ' tall' : '')} onClick={(e) => e.stopPropagation()}>
            {modal.type === 'tplEdit' && (
              <TemplateEditor
                template={modal.template} exercises={state.exercises} recentOrder={recentOrder} exName={exName}
                onCreateExercise={createExercise} onSave={saveTemplate} onDelete={deleteTemplate}
              />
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
                  <button className="row-btn" disabled={!w.items.length} onClick={() => saveAsTemplate(w)}>Save as a saved workout</button>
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
