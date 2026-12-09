import { useRef } from 'react'
import { toCSV, uid, validateBackup } from './logic.js'
import { shareTextFile } from './platform.js'

export default function Settings({ state, setState, showToast }) {
  const fileRef = useRef()
  const used = new Set(state.workouts.flatMap((w) => w.items.map((it) => it.exId)))
  const exName = (id) => state.exercises.find((e) => e.id === id)?.name ?? '?'
  const stamp = () => new Date().toISOString().slice(0, 10)

  const exportJSON = async () => {
    try {
      await shareTextFile(`liftlog-backup-${stamp()}.json`, JSON.stringify(state, null, 1), 'application/json')
    } catch (e) { if (!String(e).includes('cancel')) alert('Export failed: ' + e.message) }
  }
  const exportCSV = async () => {
    try {
      await shareTextFile(`liftlog-${stamp()}.csv`, toCSV(state), 'text/csv')
    } catch (e) { if (!String(e).includes('cancel')) alert('Export failed: ' + e.message) }
  }
  const importJSON = async (file) => {
    if (!file) return
    try {
      const next = validateBackup(JSON.parse(await file.text()))
      if (!confirm(`Replace all current data with this backup (${next.workouts.length} workouts)?`)) return
      setState(next)
      showToast('Backup restored')
    } catch (e) {
      alert('Couldn’t import: ' + e.message)
    } finally {
      fileRef.current.value = ''
    }
  }

  const renameTemplate = (t) => {
    const name = prompt('Rename template', t.name)
    if (name?.trim()) setState((s) => ({ ...s, templates: s.templates.map((x) => (x.id === t.id ? { ...x, name: name.trim() } : x)) }))
  }
  const deleteTemplate = (t) => {
    if (confirm(`Delete template “${t.name}”?`)) setState((s) => ({ ...s, templates: s.templates.filter((x) => x.id !== t.id) }))
  }
  const addExercise = () => {
    const name = prompt('New exercise name')
    if (!name?.trim()) return
    if (state.exercises.some((e) => e.name.toLowerCase() === name.trim().toLowerCase())) return alert('That exercise already exists.')
    setState((s) => ({ ...s, exercises: [...s.exercises, { id: uid(), name: name.trim() }] }))
  }
  const renameExercise = (e) => {
    const name = prompt('Rename exercise', e.name)
    if (name?.trim()) setState((s) => ({ ...s, exercises: s.exercises.map((x) => (x.id === e.id ? { ...x, name: name.trim() } : x)) }))
  }
  const deleteExercise = (e) => {
    if (!confirm(`Delete “${e.name}”?`)) return
    setState((s) => ({
      ...s,
      exercises: s.exercises.filter((x) => x.id !== e.id),
      templates: s.templates.map((t) => ({ ...t, exIds: t.exIds.filter((id) => id !== e.id) })),
    }))
  }

  return (
    <>
      <div className="topbar"><h1>Settings</h1></div>

      <section className="panel">
        <h3>Templates</h3>
        {state.templates.length === 0 && <p className="muted small">Make one from any workout: tap ⋯ on its sheet → Save as template.</p>}
        {state.templates.map((t) => (
          <div key={t.id} className="list-row">
            <div><div>{t.name}</div><div className="muted small">{t.exIds.map(exName).join(', ') || 'No exercises'}</div></div>
            <div className="row-actions">
              <button className="btn sm" onClick={() => renameTemplate(t)}>Rename</button>
              <button className="btn sm danger" onClick={() => deleteTemplate(t)}>Delete</button>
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
