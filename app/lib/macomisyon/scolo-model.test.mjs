import assert from 'node:assert/strict'
import test from 'node:test'
import { createScoloStore, encountersSince, scoloStateFromEncounters, weapons } from './scolo/model.js'
import { scoloHouse } from './scolo/interior.js'

function browserStorage() {
  const values = new Map()
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }
}

test('weapons are validated in any order, once each, and the third readies the move', () => {
  const storage = browserStorage()
  const store = createScoloStore({ storage })
  assert.deepEqual(weapons.map(weapon => weapon.id), ['sandale', 'coutelas', 'digrain'])
  assert.deepEqual(store.getState(), { completed: [], ready: false })
  for (const invalid of [null, 'unknown', '__proto__']) store.validate(invalid)
  assert.equal(storage.values.size, 0)
  assert.deepEqual(store.validate('digrain'), { completed: ['digrain'], ready: false })
  assert.deepEqual(store.validate('digrain'), { completed: ['digrain'], ready: false })
  assert.deepEqual(store.validate('sandale'), { completed: ['sandale', 'digrain'], ready: false }, 'Completed weapons keep the room order')
  assert.deepEqual(store.validate('coutelas'), { completed: ['sandale', 'coutelas', 'digrain'], ready: true })
  assert.deepEqual(createScoloStore({ storage }).getState(), store.getState())
})

test('two tabs share validated weapons through storage', () => {
  const storage = browserStorage()
  const first = createScoloStore({ storage })
  const second = createScoloStore({ storage })
  first.validate('coutelas')
  assert.deepEqual(second.validate('sandale').completed, ['sandale', 'coutelas'])
  storage.setItem('macomisyon-scolo-v2:digrain', 'broken')
  assert.equal(createScoloStore({ storage }).getState().completed.includes('digrain'), false)
})

test('blocked reads and writes leave the house usable in memory', () => {
  const denied = () => { throw new Error('Storage unavailable') }
  for (const storage of [null, { getItem: denied, setItem: denied, removeItem: denied }]) {
    const store = createScoloStore({ storage })
    for (const weapon of weapons) store.validate(weapon.id)
    assert.deepEqual(store.getState(), { completed: ['sandale', 'coutelas', 'digrain'], ready: true })
  }
})

test('the development reset forgets every validated weapon on this device', () => {
  const storage = browserStorage()
  const store = createScoloStore({ storage })
  for (const weapon of weapons) store.validate(weapon.id)
  assert.deepEqual(store.reset(), { completed: [], ready: false })
  assert.equal(storage.values.size, 0)
  assert.deepEqual(createScoloStore({ storage }).getState(), { completed: [], ready: false })
})

test('live encounters count each known weapon once, only for dated encounters', () => {
  const occurredAt = '2026-10-10T12:34:56Z'
  const state = scoloStateFromEncounters([
    { weapon: 'coutelas', occurredAt },
    { weapon: 'coutelas', occurredAt },
    { weapon: 'sandale', occurredAt: 'invalid' },
    { weapon: 'unknown', occurredAt },
    null,
  ])
  assert.deepEqual(state, { completed: ['coutelas'], ready: false })
  const { missions, situation } = scoloHouse(state)
  assert.match(situation, /Une pièce/)
  assert.deepEqual(missions.map(m => m.status), ['upcoming', 'completed', 'upcoming'])
  assert.match(missions[1].description, /cuisine respire/)
  assert.match(missions[1].effect, /mini-jeu est sorti/)
  assert.match(missions[2].effect, /prochaine élimination au Digrain/)
})

test('the house moves only after all three weapons, independently for each request', () => {
  const full = scoloStateFromEncounters(weapons.map(({ id }) => ({ weapon: id, occurredAt: '2026-10-10' })))
  assert.equal(full.ready, true)
  assert.equal(scoloHouse(full).title, 'Ça suffit !')
  assert.deepEqual(scoloStateFromEncounters([]), { completed: [], ready: false })
  for (const invalid of [undefined, null, {}, '']) assert.equal(scoloStateFromEncounters(invalid), null)
})

test('unavailable encounters do not mark the rooms as occupied or cleared', () => {
  const house = scoloHouse(null)
  assert.match(house.title, /indisponibles/)
  assert.equal(house.situation, undefined)
  assert.deepEqual(house.missions.map(m => m.title), weapons.map(w => w.label))
  for (const mission of house.missions) {
    assert.equal(mission.status, null)
    assert.equal(mission.description, undefined)
    assert.equal(mission.effect, undefined)
  }
})

test('a campaign start keeps only weapons used since that instant', () => {
  const feed = [
    { weapon: 'coutelas', occurredAt: '2026-12-13T09:08:00.000Z' },
    { weapon: 'digrain', occurredAt: '2025-12-09T02:41:48.000Z' },
    { weapon: 'sandale', occurredAt: '2026-11-03T17:43:00.000Z' },
  ]
  const start = '2026-10-28T00:00:00-04:00'
  assert.deepEqual(encountersSince(feed, start).map(e => e.weapon), ['coutelas', 'sandale'])
  assert.deepEqual(scoloStateFromEncounters(encountersSince(feed, start)), { completed: ['sandale', 'coutelas'], ready: false })
  assert.equal(encountersSince(feed, '').length, 3, 'No start keeps the whole history')
  assert.equal(encountersSince(feed, 'not a date').length, 3, 'An invalid start is ignored')
  assert.equal(encountersSince(undefined, start), undefined, 'A missing feed stays missing')
})
