import { useState } from 'react'
import Picker from './Picker.jsx'
import { uid } from './logic.js'

/**
 * Create/edit a workout-day template: name + ordered exercises with a set count each.
 * template: existing template or null for new.
 */
export default function TemplateEditor({ template, exercises, recentOrder, exName, onCreateExercise, onSave, onDelete }) {
  const [name, setName] = useState(template?.name ?? '')
  const [items, setItems] = useState(() =>
    (template?.items ?? []).map((it) => ({ key: uid(), exId: it.exId, sets: it.sets ?? 3 })))
  const [picking, setPicking] = useState(false)
  const isNew = !template?.id

  const add = (exId) => {
    setItems((xs) => [...xs, { key: uid(), exId, sets: 3 }])
    setPicking(false)
  }
  const patch = (key, fn) => setItems((xs) => xs.map((x) => (x.key === key ? fn(x) : x)))
  const move = (i, d) => setItems((xs) => {
    const j = i + d
    if (j < 0 || j >= xs.length) return xs
    const n = [...xs];
    [n[i], n[j]] = [n[j], n[i]]
    return n
  })

  if (picking) {
    return (
      <Picker
        exercises={exercises} recentOrder={recentOrder}
        onPick={add} onCreate={(n) => add(onCreateExercise(n))} onBack={() => setPicking(false)}
      />
    )
  }

  const save = () => onSave({
    id: template?.id ?? uid(),
    name: name.trim(),
    items: items.map(({ exId, sets }) => ({ exId, sets })),
  })

  return (
    <>
      <h2>{isNew ? 'New saved workout' : 'Edit saved workout'}</h2>
      <input
        className="search" placeholder="Name, e.g. Push Day" value={name}
        autoFocus={isNew && !name} onChange={(e) => setName(e.target.value)}
      />

      <div className="tpl-list">
        {items.length === 0 && <p className="muted small">No exercises yet.</p>}
        {items.map((it, i) => (
          <div key={it.key} className="tpl-row">
            <div className="tpl-move">
              <button className="btn icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
              <button className="btn icon" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>▼</button>
            </div>
            <div className="tpl-name">{exName(it.exId)}</div>
            <div className="stepper" aria-label="Sets">
              <button aria-label="Fewer sets" disabled={it.sets <= 1} onClick={() => patch(it.key, (x) => ({ ...x, sets: x.sets - 1 }))}>−</button>
              <span>{it.sets}<small> sets</small></span>
              <button aria-label="More sets" disabled={it.sets >= 10} onClick={() => patch(it.key, (x) => ({ ...x, sets: x.sets + 1 }))}>+</button>
            </div>
            <button className="btn icon" aria-label="Remove" onClick={() => setItems((xs) => xs.filter((x) => x.key !== it.key))}>×</button>
          </div>
        ))}
      </div>
      <button className="btn ghost wide" onClick={() => setPicking(true)}>+ Add exercise</button>

      <div className="dialog-actions">
        {!isNew && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => onDelete(template)}>Delete</button>}
        <button className="btn primary" disabled={!name.trim() || !items.length} onClick={save}>Save</button>
      </div>
    </>
  )
}
