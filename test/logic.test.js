import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanWorkout, e1rm, exerciseStats, isValidSet, lastSessionSets, num, prSetIds, toCSV, validateBackup } from '../src/logic.js'

const S = (id, kg, reps) => ({ id, kg, reps })
const W = (id, date, items, finished = true) => ({ id, date, title: '', finished, items })

const workouts = [
  W('w1', '2026-12-01T10:00:00', [{ id: 'i1', exId: 'bench', sets: [S('a', '80', '5'), S('b', '80', '5'), S('c', '', '')] }]),
  W('w2', '2026-12-04T10:00:00', [{ id: 'i2', exId: 'bench', sets: [S('d', '82.5', '5'), S('e', '75', '8')] }]),
  W('w3', '2026-12-08T10:00:00', [{ id: 'i3', exId: 'squat', sets: [S('f', '100', '5')] }]),
]

test('num handles commas, blanks and junk', () => {
  assert.equal(num('82,5'), 82.5)
  assert.equal(num(''), null)
  assert.equal(num('abc'), null)
  assert.equal(num(0), 0)
})

test('valid sets need reps > 0 and a weight', () => {
  assert.ok(isValidSet(S('x', '0', '10')))
  assert.ok(!isValidSet(S('x', '50', '0')))
  assert.ok(!isValidSet(S('x', '', '5')))
})

test('Epley e1RM', () => {
  assert.equal(e1rm(100, 1), 100)
  assert.ok(Math.abs(e1rm(100, 5) - 116.6667) < 1e-3)
})

test('last session skips other exercises and the current workout', () => {
  const last = lastSessionSets(workouts, 'bench', 'w3')
  assert.equal(last.date, '2026-12-04T10:00:00')
  assert.equal(last.sets.length, 2)
  assert.equal(lastSessionSets(workouts, 'bench', 'w2', '2026-12-04T10:00:00').date, '2026-12-01T10:00:00')
  assert.equal(lastSessionSets(workouts, 'deadlift'), null)
})

test('PRs: beat history, none on first session', () => {
  assert.deepEqual([...prSetIds(workouts, workouts[0])], [])
  // w2: 82.5x5 beats 80x5 on both weight and e1RM; 75x8 e1RM=95 < 82.5x5 e1RM=96.25
  assert.deepEqual([...prSetIds(workouts, workouts[1])], ['d'])
})

test('exercise stats', () => {
  const st = exerciseStats(workouts, 'bench')
  assert.equal(st.sessions.length, 2)
  assert.equal(st.totalSets, 4)
  assert.equal(num(st.bestKg.kg), 82.5)
  assert.equal(st.sessions[0].top.id, 'd')
})

test('cleanWorkout drops blank sets and empty exercises', () => {
  const w = cleanWorkout(W('x', '2026-12-09T00:00:00', [
    { id: 'p', exId: 'bench', sets: [S('1', '', '')] },
    { id: 'q', exId: 'squat', sets: [S('2', '60', '5'), S('3', '60', '')] },
  ]))
  assert.equal(w.items.length, 1)
  assert.equal(w.items[0].sets.length, 1)
})

test('CSV export and backup validation', () => {
  const state = { exercises: [{ id: 'bench', name: 'Bench "Press"' }, { id: 'squat', name: 'Squat' }], workouts, templates: [] }
  const csv = toCSV(state).split('\n')
  assert.equal(csv.length, 1 + 2 + 2 + 1)
  assert.match(csv[1], /^2026-12-01,"","Workout","Bench ""Press""",1,80,5,93.3$/)
  assert.throws(() => validateBackup({ exercises: [] }))
  assert.equal(validateBackup(state).workouts.length, 3)
})

test('sample data: 3 monthly Logs of PPL ending yesterday, 3 saved workouts, all valid', async () => {
  const { sampleState, exerciseStats: st } = await import('../src/logic.js')
  const s = sampleState(new Date(2026, 11, 9, 12))
  assert.deepEqual(s.logs.map((l) => l.name), ['October 26', 'November 26', 'December 26'])
  assert.equal(s.currentLogId, s.logs[2].id)
  assert.ok(s.workouts.length >= 30, `got ${s.workouts.length} workouts`)
  assert.deepEqual(s.templates.map((t) => t.name), ['Push Day', 'Pull Day', 'Leg Day'])
  const dates = s.workouts.map((w) => w.date)
  assert.ok(dates.every((d, i) => i === 0 || d > dates[i - 1]), 'chronological')
  assert.equal(dates.at(-1).slice(0, 10), '2026-12-08')
  assert.ok(dates[0] >= '2026-10-01')
  for (const w of s.workouts) {
    assert.equal(s.logs.find((l) => l.id === w.logId).name.slice(0, 3), new Date(w.date).toLocaleDateString('en-GB', { month: 'long' }).slice(0, 3))
    for (const it of w.items) { assert.ok(it.exId); assert.ok(it.sets.every(isValidSet)) }
  }
  const bench = s.exercises.find((e) => e.name === 'Bench Press').id
  const ses = st(s.workouts, bench).sessions
  assert.ok(ses[0].maxKg > ses.at(-1).maxKg, 'bench goes up over time')
  // early-month edge case still gives 3 Logs
  assert.equal(sampleState(new Date(2026, 11, 1, 12)).logs.length, 3)
})

test('normalizeState puts pre-logs data into one log', async () => {
  const { normalizeState, logSummary } = await import('../src/logic.js')
  const st = normalizeState({ exercises: [], templates: [], workouts: [{ id: 'a', date: '2026-01-01T00:00:00', finished: true, items: [] }] })
  assert.equal(st.logs.length, 1)
  assert.equal(st.workouts[0].logId, st.currentLogId)
  assert.equal(logSummary(st.workouts, st.currentLogId).count, 1)
  const kept = normalizeState({ ...st, logs: [...st.logs, { id: 'x', name: 'B' }], currentLogId: 'x' })
  assert.equal(kept.currentLogId, 'x')
  assert.equal(kept.workouts[0].logId, st.logs[0].id)
})
