// Pure data helpers — no React, no Capacitor. Tested in test/logic.test.js.

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

const SEED_EXERCISES = [
  'Bench Press', 'Incline Dumbbell Press', 'Overhead Press', 'Squat', 'Deadlift',
  'Romanian Deadlift', 'Barbell Row', 'Dumbbell Row', 'Pull-up', 'Lat Pulldown',
  'Leg Press', 'Leg Curl', 'Leg Extension', 'Hip Thrust', 'Calf Raise',
  'Bicep Curl', 'Tricep Pushdown', 'Lateral Raise', 'Face Pull', 'Dips',
]

export function emptyState() {
  return {
    v: 1,
    exercises: SEED_EXERCISES.map((name) => ({ id: uid(), name })),
    workouts: [],
    templates: [],
    logs: [{ id: 'log1', name: 'My Log' }],
    settings: { shareHistory: true },
    currentLogId: 'log1',
  }
}

/** Parse a number typed by the user ("82,5" or "82.5"); returns null if blank/invalid. */
export function num(x) {
  if (x === null || x === undefined) return null
  const s = String(x).trim().replace(',', '.')
  if (s === '') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** A set counts once it has reps > 0 and a weight (0 allowed, e.g. bodyweight). */
export function isValidSet(s) {
  const kg = num(s.kg)
  const reps = num(s.reps)
  return kg !== null && kg >= 0 && reps !== null && reps > 0
}

/** Estimated one-rep max, Epley formula. 1 rep = the weight itself. */
export function e1rm(kg, reps) {
  kg = num(kg); reps = num(reps)
  if (kg === null || reps === null || reps <= 0) return 0
  if (reps === 1) return kg
  return kg * (1 + reps / 30)
}

/** Weights as entered: up to 2 dp (e.g. 46.25), no trailing zeros. */
export const fmtKg = (n) => {
  if (n === null || n === undefined) return ''
  return String(Math.round(n * 100) / 100)
}
/** Derived estimates (e1RM, changes): 1 dp. */
export const fmt1 = (n) => {
  if (n === null || n === undefined) return ''
  return String(Math.round(n * 10) / 10)
}

export const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)

/**
 * Valid sets from the most recent workout (other than `excludeId`, and dated
 * on/before `beforeDate` if given) that contains this exercise.
 */
export function lastSessionSets(workouts, exId, excludeId, beforeDate) {
  const sorted = [...workouts].sort(byDateDesc)
  for (const w of sorted) {
    if (w.id === excludeId) continue
    if (beforeDate && w.date > beforeDate) continue
    for (const it of w.items) {
      if (it.exId !== exId) continue
      const sets = it.sets.filter(isValidSet)
      if (sets.length) return { date: w.date, sets }
    }
  }
  return null
}

/** Best e1RM and best weight for an exercise across workouts dated strictly before `date`. */
export function priorBests(workouts, exId, date, excludeId) {
  let bestE = 0, bestKg = -1, any = false
  for (const w of workouts) {
    if (w.id === excludeId || w.date >= date) continue
    for (const it of w.items) {
      if (it.exId !== exId) continue
      for (const s of it.sets) {
        if (!isValidSet(s)) continue
        any = true
        bestE = Math.max(bestE, e1rm(s.kg, s.reps))
        bestKg = Math.max(bestKg, num(s.kg))
      }
    }
  }
  return any ? { bestE, bestKg } : null
}

/**
 * Set IDs in this workout that beat all earlier history for their exercise
 * (by estimated 1RM or by weight). At most one set per exercise per kind.
 * First-ever sessions of an exercise don't earn PRs (everything would be a PR).
 */
export function prSetIds(workouts, workout) {
  const ids = new Set()
  for (const it of workout.items) {
    const prior = priorBests(workouts, it.exId, workout.date, workout.id)
    if (!prior) continue
    let topE = null, topKg = null
    for (const s of it.sets) {
      if (!isValidSet(s)) continue
      if (!topE || e1rm(s.kg, s.reps) > e1rm(topE.kg, topE.reps)) topE = s
      if (!topKg || num(s.kg) > num(topKg.kg)) topKg = s
    }
    if (topE && e1rm(topE.kg, topE.reps) > prior.bestE + 1e-9) ids.add(topE.id)
    if (topKg && num(topKg.kg) > prior.bestKg + 1e-9) ids.add(topKg.id)
  }
  return ids
}

/** Per-exercise history for the Progress screen. */
export function exerciseStats(workouts, exId) {
  const sessions = []
  let bestE = null, bestKg = null, totalSets = 0
  for (const w of [...workouts].sort(byDateDesc)) {
    for (const it of w.items) {
      if (it.exId !== exId) continue
      const sets = it.sets.filter(isValidSet)
      if (!sets.length) continue
      let top = sets[0], heavy = sets[0], volume = 0
      for (const s of sets) {
        volume += num(s.kg) * num(s.reps)
        if (num(s.kg) > num(heavy.kg) || (num(s.kg) === num(heavy.kg) && num(s.reps) > num(heavy.reps))) heavy = s
        if (e1rm(s.kg, s.reps) > e1rm(top.kg, top.reps)) top = s
        if (!bestKg || num(s.kg) > num(bestKg.kg)) bestKg = { ...s, date: w.date }
        if (!bestE || e1rm(s.kg, s.reps) > bestE.value)
          bestE = { value: e1rm(s.kg, s.reps), kg: s.kg, reps: s.reps, date: w.date }
      }
      totalSets += sets.length
      sessions.push({ date: w.date, sets, top, heavy, maxKg: num(heavy.kg), volume, e1rm: e1rm(top.kg, top.reps) })
    }
  }
  return { sessions, bestE, bestKg, totalSets }
}

/** Strip blank sets and empty exercises when a workout is finished. */
export function cleanWorkout(w) {
  return {
    ...w,
    items: w.items
      .map((it) => ({ ...it, sets: it.sets.filter(isValidSet) }))
      .filter((it) => it.sets.length),
  }
}

export function toCSV(state) {
  const names = Object.fromEntries(state.exercises.map((e) => [e.id, e.name]))
  const q = (s) => `"${String(s).replace(/"/g, '""')}"`
  const logNames = Object.fromEntries((state.logs || []).map((l) => [l.id, l.name]))
  const rows = [['Date', 'Log', 'Workout', 'Exercise', 'Set', 'kg', 'Reps', 'e1RM_kg']]
  for (const w of [...state.workouts].sort(byDateDesc).reverse()) {
    for (const it of w.items) {
      it.sets.filter(isValidSet).forEach((s, i) => {
        rows.push([
          w.date.slice(0, 10), q(logNames[w.logId] || ''), q(w.title || 'Workout'), q(names[it.exId] || '?'),
          i + 1, num(s.kg), num(s.reps), Math.round(e1rm(s.kg, s.reps) * 10) / 10,
        ])
      })
    }
  }
  return rows.map((r) => r.join(',')).join('\n')
}

/**
 * Templates are { id, name, items: [{ exId, sets }] }. Older ones stored just
 * exIds; convert those (sets: null = use last session's count, or 3).
 */
export function normalizeState(st) {
  // Logs: named collections of workouts. Data from before logs existed goes into one log.
  const logs = Array.isArray(st.logs) && st.logs.length ? st.logs : [{ id: 'log1', name: 'My Log' }]
  const ids = new Set(logs.map((l) => l.id))
  const currentLogId = ids.has(st.currentLogId) ? st.currentLogId : logs[0].id
  return {
    ...st,
    logs,
    currentLogId,
    settings: { shareHistory: true, ...(st.settings || {}) },
    workouts: (st.workouts || []).map((w) => (ids.has(w.logId) ? w : { ...w, logId: currentLogId })),
    templates: (st.templates || []).map((t) => (t.items ? t : {
      id: t.id, name: t.name, items: (t.exIds || []).map((exId) => ({ exId, sets: null })),
    })),
  }
}

/** Summary for the log switcher: workout count and date range. */
export function logSummary(workouts, logId) {
  const ws = workouts.filter((w) => w.logId === logId && w.finished)
  if (!ws.length) return { count: 0, first: null, last: null }
  const dates = ws.map((w) => w.date).sort()
  return { count: ws.length, first: dates[0], last: dates[dates.length - 1] }
}

/** Basic shape check for imported backups. Throws on bad input. */
export function validateBackup(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('Not a LiftLog backup')
  for (const k of ['exercises', 'workouts', 'templates'])
    if (!Array.isArray(obj[k])) throw new Error(`Backup is missing "${k}"`)
  for (const w of obj.workouts)
    if (!w.id || !w.date || !Array.isArray(w.items)) throw new Error('Backup has a malformed workout')
  return normalizeState({ v: 1, exercises: obj.exercises, workouts: obj.workouts, templates: obj.templates, logs: obj.logs, currentLogId: obj.currentLogId, settings: obj.settings })
}

export function fmtDate(iso) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
}

/** Local-time ISO-ish string, so "today" sorts and displays in the user's timezone. */
export function nowISO() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

// ---------- Sample data (for trying the app out) ----------

const SAMPLE_PLAN = {
  Push: [
    // [exercise, sets, repLo, repHi, startKg, stepKg]
    ['Bench Press', 4, 5, 8, 70, 2.5],
    ['Overhead Press', 3, 6, 8, 40, 1.25],
    ['Incline Dumbbell Press', 3, 8, 10, 22, 2],
    ['Lateral Raise', 3, 12, 15, 8, 1],
    ['Tricep Pushdown', 3, 10, 12, 25, 2.5],
  ],
  Pull: [
    ['Deadlift', 3, 5, 5, 120, 5],
    ['Pull-up', 3, 6, 10, 0, 2.5],
    ['Barbell Row', 4, 6, 8, 60, 2.5],
    ['Face Pull', 3, 15, 15, 15, 1.25],
    ['Bicep Curl', 3, 10, 12, 12, 1],
  ],
  Legs: [
    ['Squat', 4, 5, 5, 90, 2.5],
    ['Romanian Deadlift', 3, 8, 8, 80, 2.5],
    ['Leg Press', 3, 10, 12, 140, 5],
    ['Leg Curl', 3, 12, 12, 35, 2.5],
    ['Calf Raise', 4, 12, 15, 60, 5],
  ],
}

/**
 * Sample data: ~3 months of Push/Pull/Legs ending yesterday, split into one Log
 * per calendar month (e.g. "October 26", "November 26", "December 26"),
 * plus matching saved workouts.
 */
export function sampleState(now = new Date()) {
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const base = emptyState()
  const idOf = Object.fromEntries(base.exercises.map((e) => [e.name, e.id]))
  const days = ['Push', 'Pull', 'Legs']
  const title = { Push: 'Push Day', Pull: 'Pull Day', Legs: 'Leg Day' }
  const round = (kg, step) => Math.round(kg / step) * step

  // Session dates: work backwards from yesterday with 1–3 day gaps,
  // back to the 1st of the month two months before yesterday's month
  const dates = []
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 18, 0, 0)
  const start = new Date(d.getFullYear(), d.getMonth() - 2, 1)
  while (d >= start) {
    dates.unshift(new Date(d))
    d.setDate(d.getDate() - (rand() < 0.5 ? 1 : rand() < 0.7 ? 2 : 3))
    d.setHours(17 + Math.floor(rand() * 3), Math.floor(rand() * 60))
  }

  const p = (n) => String(n).padStart(2, '0')
  const iso = (x) => `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}:00`
  const done = { Push: 0, Pull: 0, Legs: 0 }

  const workouts = dates.map((date, i) => {
    const day = days[i % 3]
    const n = done[day]++
    return {
      id: uid(), date: iso(date), title: title[day], finished: true,
      items: SAMPLE_PLAN[day].map(([name, sets, lo, hi, start, step]) => {
        // Progress roughly every other session, with the odd stall/deload
        const progress = Math.floor(n * (0.6 + rand() * 0.3))
        const kg = round(start + progress * step, step)
        return {
          id: uid(), exId: idOf[name],
          sets: Array.from({ length: sets }, (_, k) => {
            const reps = Math.max(lo - 1, Math.min(hi, hi - k - Math.floor(rand() * 2) + (rand() < 0.15 ? 1 : 0)))
            return { id: uid(), kg: String(kg), reps: String(lo === hi ? lo - (k === sets - 1 && rand() < 0.3 ? 1 : 0) : reps) }
          }),
        }
      }),
    }
  })

  const templates = days.map((day) => ({
    id: uid(), name: title[day],
    items: SAMPLE_PLAN[day].map(([name, sets]) => ({ exId: idOf[name], sets })),
  }))

  // One Log per month
  const logs = []
  const logOf = {}
  for (const w of workouts) {
    const dt = new Date(w.date)
    const key = `${dt.getFullYear()}-${dt.getMonth()}`
    if (!logOf[key]) {
      const name = dt.toLocaleDateString('en-GB', { month: 'long' }) + ' ' + String(dt.getFullYear()).slice(2)
      logOf[key] = { id: uid(), name }
      logs.push(logOf[key])
    }
    w.logId = logOf[key].id
  }
  return { ...base, logs, currentLogId: logs[logs.length - 1].id, workouts, templates }
}
