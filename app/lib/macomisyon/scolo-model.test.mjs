import assert from 'node:assert/strict'
import test from 'node:test'
import { createScoloStore, daysWithoutScolo, scoloState } from './scolo/model.js'
import { scoloGames } from './scolo/interior.js'

function browserStorage() {
  const values = new Map()
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }
}

test('weapons are validated in any order, once each, and the third readies the move', () => {
  const storage = browserStorage()
  const store = createScoloStore({ storage })
  assert.deepEqual(store.getState(), { completed: [], ready: false })
  for (const invalid of [null, 'unknown', '__proto__']) store.validate(invalid)
  assert.equal(storage.values.size, 0)
  assert.deepEqual(store.validate('secret'), { completed: ['secret'], ready: false })
  assert.deepEqual(store.validate('secret'), { completed: ['secret'], ready: false })
  assert.deepEqual(store.validate('sandale'), { completed: ['sandale', 'secret'], ready: false }, 'Completed weapons keep the room order')
  assert.deepEqual(store.validate('coutelas'), { completed: ['sandale', 'coutelas', 'secret'], ready: true })
  assert.deepEqual(createScoloStore({ storage }).getState(), store.getState())
})

test('two tabs share validated weapons through storage', () => {
  const storage = browserStorage()
  const first = createScoloStore({ storage })
  const second = createScoloStore({ storage })
  first.validate('coutelas')
  assert.deepEqual(second.validate('sandale').completed, ['sandale', 'coutelas'])
  storage.setItem('macomisyon-scolo-v3:secret', 'broken')
  assert.equal(createScoloStore({ storage }).getState().completed.includes('secret'), false)
})

test('blocked reads and writes leave the house usable in memory', () => {
  const denied = () => { throw new Error('Storage unavailable') }
  for (const storage of [null, { getItem: denied, setItem: denied, removeItem: denied }]) {
    const store = createScoloStore({ storage })
    for (const id of ['sandale', 'coutelas', 'secret']) store.validate(id)
    assert.deepEqual(store.getState(), { completed: ['sandale', 'coutelas', 'secret'], ready: true })
  }
})

test('the development reset forgets every validated weapon on this device', () => {
  const storage = browserStorage()
  const store = createScoloStore({ storage })
  for (const id of ['sandale', 'coutelas', 'secret']) store.validate(id)
  assert.deepEqual(store.reset(), { completed: [], ready: false })
  assert.equal(storage.values.size, 0)
  assert.deepEqual(createScoloStore({ storage }).getState(), { completed: [], ready: false })
})

test('simulated games appear only as unlocked by the feed, independently of local play', () => {
  const feed = { games: [{ id: 'coutelas', label: 'Coutelas', top: [] }] }
  const state = scoloState(feed)
  assert.deepEqual(state, { completed: ['coutelas'], ready: false })
  const items = scoloGames(feed, state)
  assert.deepEqual(items.map(item => [item.label, item.unlocked]), [['Sandale', false], ['Coutelas', true]])
  assert.equal(items[1].play, 'Jouer au coutelas')
  assert.equal(items[1].game, feed.games[0])
  assert.equal(scoloGames(feed, { completed: ['secret'] }).length, 2)
  assert.equal(scoloGames(null, null).every(item => item.unlocked === null), true)
  feed.games.push({ id: 'sandale', label: 'Sandale' })
  assert.equal(scoloState(feed).ready, false)
  assert.equal(scoloGames(feed, scoloState(feed))[0].play, 'Jouer à la sandale')
  feed.games.push({ id: 'digrain', label: 'Digrain' })
  assert.equal(scoloState(feed).ready, true)
  assert.equal(scoloGames(feed, scoloState(feed))[2].label, 'Digrain')
})

test('Guadeloupe calendar days distinguish midnight, a genuine zero and missing dates', () => {
  const midnight = Date.parse('2026-12-22T04:00:00Z')
  assert.equal(daysWithoutScolo('2026-12-22T03:59:59Z', midnight), 1)
  assert.equal(daysWithoutScolo('2026-12-22T04:00:00Z', midnight), 0)
  assert.equal(daysWithoutScolo('2026-12-20T23:59:00-04:00', midnight), 2)
  for (const value of [null, undefined, 'invalid', '2026-12-22T04:01:00Z']) assert.equal(daysWithoutScolo(value, midnight), null)
})
