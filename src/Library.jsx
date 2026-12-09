import { useState } from 'react'
import Exercises from './Exercises.jsx'

function load() { try { return localStorage.getItem('liftlog.lib.view') || 'workouts' } catch { return 'workouts' } }
function store(v) { try { localStorage.setItem('liftlog.lib.view', v) } catch { /* ignore */ } }

/** "Workouts/Exercises" tab: saved workouts and the exercise library. */
export default function Library({ state, setState, exName, canStart, onStart, onEditTemplate, onOpenExercise }) {
  const [view, setView] = useState(load)
  const pick = (v) => { setView(v); store(v) }
  const templates = [...state.templates].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <>
      <div className="topbar"><h1>Workouts &amp; Exercises</h1></div>
      <div className="seg lib-seg" role="tablist">
        <button className={view === 'workouts' ? 'on' : ''} onClick={() => pick('workouts')}>Saved workouts <span className="count">{state.templates.length}</span></button>
        <button className={view === 'exercises' ? 'on' : ''} onClick={() => pick('exercises')}>Exercises <span className="count">{state.exercises.length}</span></button>
      </div>

      {view === 'workouts' ? (
        <>
          <button className="btn ghost wide lib-new" onClick={() => onEditTemplate(null)}>+ New saved workout</button>
          <section className="panel ex-panel">
            {templates.length === 0 && (
              <p className="muted small">Create days like “Push Day”, then start them from <b>Saved workout</b> on the Log tab. You can also save any logged workout from its ⋯ menu.</p>
            )}
            {templates.map((t) => (
              <div key={t.id} className="list-row">
                <button className="ex-open" onClick={() => onEditTemplate(t)}>
                  <span>{t.name}</span>
                  <span className="muted small">
                    {t.items.length ? t.items.map((it) => exName(it.exId)).join(', ') : 'No exercises'}
                  </span>
                  <span className="muted small">{t.items.length} exercise{t.items.length === 1 ? '' : 's'} · {t.items.reduce((n, it) => n + (it.sets ?? 3), 0)} sets</span>
                </button>
                <div className="row-actions">
                  <button className="btn sm" onClick={() => onEditTemplate(t)}>Edit</button>
                  <button className="btn sm primary" disabled={!canStart} onClick={() => onStart(t)}
                    title={canStart ? '' : 'Finish your current workout first'}>Start</button>
                </div>
              </div>
            ))}
          </section>
          {!canStart && templates.length > 0 && <p className="muted small note">Finish your current workout to start another.</p>}
        </>
      ) : (
        <Exercises state={state} setState={setState} onOpen={onOpenExercise} />
      )}
    </>
  )
}
