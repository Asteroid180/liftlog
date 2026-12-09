import { useMemo } from 'react'
import { fmtDate, fmtKg, isValidSet, lastSessionSets, num, prSetIds, uid } from './logic.js'

/**
 * One workout rendered as a spreadsheet-style table.
 * editable: inputs + Prev column; otherwise a compact read-only table.
 */
export default function Sheet({ workout, workouts, exName, editable, isActive, update, actions }) {
  const prs = useMemo(() => prSetIds(workouts, workout), [workouts, workout])

  // Previous session per exercise (relative to this workout's date)
  const prev = useMemo(() => {
    const m = {}
    for (const it of workout.items)
      m[it.exId] = lastSessionSets(workouts, it.exId, workout.id, workout.date)
    return m
  }, [workouts, workout])

  const setField = (itemId, setId, field, value) =>
    update((w) => ({
      ...w,
      items: w.items.map((it) => it.id !== itemId ? it : {
        ...it, sets: it.sets.map((s) => (s.id === setId ? { ...s, [field]: value } : s)),
      }),
    }))

  const copyPrev = (itemId, setId, p) => {
    if (!p) return
    update((w) => ({
      ...w,
      items: w.items.map((it) => it.id !== itemId ? it : {
        ...it, sets: it.sets.map((s) => (s.id === setId ? { ...s, kg: fmtKg(num(p.kg)), reps: fmtKg(num(p.reps)) } : s)),
      }),
    }))
  }

  const addSet = (itemId) =>
    update((w) => ({
      ...w,
      items: w.items.map((it) => {
        if (it.id !== itemId) return it
        const last = it.sets[it.sets.length - 1]
        return { ...it, sets: [...it.sets, { id: uid(), kg: last?.kg ?? '', reps: last?.reps ?? '' }] }
      }),
    }))

  const validSets = workout.items.reduce((n, it) => n + it.sets.filter(isValidSet).length, 0)
  const volume = workout.items.reduce(
    (v, it) => v + it.sets.filter(isValidSet).reduce((a, s) => a + num(s.kg) * num(s.reps), 0), 0)

  return (
    <section className={'sheet' + (editable ? ' editing' : '') + (isActive ? ' active' : '')}>
      <header className="sheet-head">
        <div className="sheet-title">
          {editable ? (
            <button className="sheet-date date-btn" onClick={actions.pickDate}>{fmtDate(workout.date)} <span className="caret">▾</span></button>
          ) : (
            <span className="sheet-date">{fmtDate(workout.date)}</span>
          )}
          {editable ? (
            <input
              className="title-input"
              value={workout.title}
              placeholder="Workout"
              onChange={(e) => update((w) => ({ ...w, title: e.target.value }))}
            />
          ) : (
            <span className="sheet-name">{workout.title || 'Workout'}</span>
          )}
        </div>
        <div className="sheet-actions">
          {isActive && <button className="btn primary sm" onClick={actions.finish}>Finish</button>}
          {editable && !isActive && <button className="btn sm" onClick={actions.doneEditing}>Done</button>}
          <button className="btn icon" aria-label="More" onClick={actions.menu}>⋯</button>
        </div>
      </header>

      {workout.items.length === 0 ? (
        <p className="empty-sheet">{editable ? 'Add your first exercise below.' : 'No sets logged.'}</p>
      ) : (
        <table className="grid">
          <thead>
            <tr>
              <th className="c-ex">Exercise</th>
              <th className="c-n">#</th>
              <th className="c-kg">kg</th>
              <th className="c-r">Reps</th>
              {editable && <th className="c-p">Prev</th>}
            </tr>
          </thead>
          {workout.items.map((it) => {
            const p = prev[it.exId]
            const sets = editable ? it.sets : it.sets.filter(isValidSet)
            if (!sets.length && !editable) return null
            const span = sets.length + (editable ? 1 : 0)
            return (
              <tbody key={it.id} className="group">
                {sets.map((s, i) => {
                  const ps = p?.sets[i]
                  return (
                    <tr key={s.id}>
                      {i === 0 && (
                        <td className="c-ex" rowSpan={span}>
                          {editable ? (
                            <button className="ex-btn" onClick={() => actions.exMenu(it.id)}>
                              {exName(it.exId)} <span className="caret">▾</span>
                            </button>
                          ) : exName(it.exId)}
                        </td>
                      )}
                      <td className="c-n">{i + 1}</td>
                      {editable ? (
                        <>
                          <td className="c-kg">
                            <input
                              inputMode="decimal"
                              value={s.kg}
                              placeholder={ps ? fmtKg(num(ps.kg)) : ''}
                              onChange={(e) => setField(it.id, s.id, 'kg', e.target.value)}
                            />
                          </td>
                          <td className="c-r">
                            <input
                              inputMode="numeric"
                              value={s.reps}
                              placeholder={ps ? fmtKg(num(ps.reps)) : ''}
                              onChange={(e) => setField(it.id, s.id, 'reps', e.target.value)}
                            />
                            {prs.has(s.id) && <span className="pr">PR</span>}
                          </td>
                          <td className="c-p">
                            {ps ? (
                              <button className="prev-btn" onClick={() => copyPrev(it.id, s.id, ps)} title="Copy">
                                {fmtKg(num(ps.kg))}×{fmtKg(num(ps.reps))}
                              </button>
                            ) : <span className="muted">–</span>}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="c-kg">{fmtKg(num(s.kg))}</td>
                          <td className="c-r">
                            {fmtKg(num(s.reps))}
                            {prs.has(s.id) && <span className="pr">PR</span>}
                          </td>
                        </>
                      )}
                    </tr>
                  )
                })}
                {editable && (
                  <tr className="add-row">
                    {sets.length === 0 && (
                      <td className="c-ex">
                        <button className="ex-btn" onClick={() => actions.exMenu(it.id)}>
                          {exName(it.exId)} <span className="caret">▾</span>
                        </button>
                      </td>
                    )}
                    <td colSpan={4}>
                      <button className="add-set" onClick={() => addSet(it.id)}>+ set</button>
                    </td>
                  </tr>
                )}
              </tbody>
            )
          })}
        </table>
      )}

      {editable ? (
        <button className="btn ghost wide" onClick={actions.addExercise}>+ Add exercise</button>
      ) : (
        <footer className="sheet-foot">
          {plural(workout.items.filter((it) => it.sets.some(isValidSet)).length, 'exercise')} · {plural(validSets, 'set')} · {Math.round(volume).toLocaleString('en-GB')} kg volume
        </footer>
      )}
    </section>
  )
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
