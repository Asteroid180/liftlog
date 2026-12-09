import { useRef } from 'react'
import { emptyState, sampleState, toCSV, uid, validateBackup } from './logic.js'
import { canShareFiles, shareTextFile } from './platform.js'
import { ask, notify, promptText, showText } from './dialog.jsx'

export default function Settings({ state, setState, showToast, onEditTemplate }) {
  const fileRef = useRef()
  const used = new Set(state.workouts.flatMap((w) => w.items.map((it) => it.exId)))
  const exName = (id) => state.exercises.find((e) => e.id === id)?.name ?? '?'
  const stamp = () => new Date().toISOString().slice(0, 10)

  const doExport = async (filename, text, mime, hint) => {
    if (!canShareFiles()) return showText(filename, text, hint)
    try {
      await shareTextFile(filename, text, mime)
    } catch (e) { if (!String(e).toLowerCase().includes('cancel')) notify(e.message, { title: 'Export failed' }) }
  }
  const exportJSON = () => doExport(`liftlog-backup-${stamp()}.json`, JSON.stringify(state), 'application/json',
    'Copy this and save it somewhere safe, e.g. a note or a .json file.')
  const exportCSV = () => doExport(`liftlog-${stamp()}.csv`, toCSV(state), 'text/csv',
    'Copy this and paste it into cell A1 of an Excel sheet (use Data → Text to Columns if it lands in one column).')
  const importJSON = async (file) => {
    if (!file) return
    try {
      const next = validateBackup(JSON.parse(await file.text()))
      if (!(await ask(`This replaces everything currently in the app with the backup (${next.workouts.length} workouts).`, { title: 'Restore backup?', ok: 'Replace', danger: true }))) return
      setState(next)
      showToast('Backup restored')
    } catch (e) {
      notify(e.message, { title: 'Couldn’t import' })
    } finally {
      fileRef.current.value = ''
    }
  }

  const loadSample = async () => {
    const has = state.workouts.length || state.templates.length
    if (has && !(await ask('This replaces everything currently in the app with 20 sample Push/Pull/Leg workouts and 3 saved workouts. Export a backup first if you want to keep your data.', { title: 'Load sample data?', ok: 'Replace', danger: true }))) return
    setState(sampleState())
    showToast('Sample data loaded')
  }
  const clearAll = async () => {
    if (!(await ask('Deletes every workout, saved workout and custom exercise.', { title: 'Erase all data?', ok: 'Erase', danger: true }))) return
    setState(emptyState())
    showToast('All data erased')
  }

  const addExercise = async () => {
    const name = await promptText('New exercise', '', { ok: 'Add', placeholder: 'e.g. Cable Fly' })
    if (!name?.trim()) return
    if (state.exercises.some((e) => e.name.toLowerCase() === name.trim().toLowerCase())) return notify('That exercise already exists.')
    setState((s) => ({ ...s, exercises: [...s.exercises, { id: uid(), name: name.trim() }] }))
  }
  const renameExercise = async (e) => {
    const name = await promptText('Rename exercise', e.name)
    if (name?.trim()) setState((s) => ({ ...s, exercises: s.exercises.map((x) => (x.id === e.id ? { ...x, name: name.trim() } : x)) }))
  }
  const deleteExercise = async (e) => {
    if (!(await ask('It will also be removed from any templates.', { title: `Delete “${e.name}”?`, ok: 'Delete', danger: true }))) return
    setState((s) => ({
      ...s,
      exercises: s.exercises.filter((x) => x.id !== e.id),
      templates: s.templates.map((t) => ({ ...t, items: t.items.filter((it) => it.exId !== e.id) })),
    }))
  }

  return (
    <>
      <div className="topbar"><h1>Settings</h1></div>

      <section className="panel">
        <div className="panel-head"><h3>Saved workouts</h3><button className="btn sm" onClick={() => onEditTemplate(null)}>+ New</button></div>
        {state.templates.length === 0 && <p className="muted small">Create days like “Push Day”, then load them from Saved workout on the Log screen. You can also save any logged workout from its ⋯ menu.</p>}
        {state.templates.map((t) => (
          <div key={t.id} className="list-row">
            <div><div>{t.name}</div><div className="muted small">{t.items.map((it) => exName(it.exId)).join(', ') || 'No exercises'}</div></div>
            <div className="row-actions">
              <button className="btn sm" onClick={() => onEditTemplate(t)}>Edit</button>
            </div>
          </div>
        ))}
      </section>

      <section className="panel">
        <h3>Your data</h3>
        <p className="muted small">Everything is stored on this phone only — no account, no ads, no tracking. Export a backup now and then (e.g. to Google Drive).</p>
        <button className="btn wide" onClick={exportJSON}>Export backup (.json)</button>
        <button className="btn wide" onClick={exportCSV}>Export for Excel (.csv)</button>
        <button className="btn wide" onClick={() => fileRef.current.click()}>Restore from backup…</button>
        <button className="btn wide" onClick={loadSample}>Load sample data</button>
        <button className="btn wide danger" onClick={clearAll}>Erase all data</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => importJSON(e.target.files[0])} />
      </section>

      <section className="panel">
        <div className="panel-head"><h3>Exercises</h3><button className="btn sm" onClick={addExercise}>+ Add</button></div>
        {[...state.exercises].sort((a, b) => a.name.localeCompare(b.name)).map((e) => (
          <div key={e.id} className="list-row">
            <div>{e.name}</div>
            <div className="row-actions">
              <button className="btn sm" onClick={() => renameExercise(e)}>Rename</button>
              {!used.has(e.id) && <button className="btn sm danger" onClick={() => deleteExercise(e)}>Delete</button>}
            </div>
          </div>
        ))}
      </section>

      <p className="muted small note">LiftLog v{__APP_VERSION__}</p>
    </>
  )
}
