import assert from 'node:assert/strict'
import test from 'node:test'
import { createStudioSimulation, studioReady, studioStages } from './model.js'
import { describePlaces, journalPlace, journalUrl, places } from '../places.js'

const stages = [{ id: 'visits', goal: 100 }, { id: 'spots', goal: 5 }]

test('a missing counter stays unknown and never completes a stage', () => {
  assert.deepEqual(studioStages(stages, null).map(({ count, completed }) => [count, completed]), [[null, false], [null, false]])
  const [visits, spots] = studioStages(stages, { visits: 120 })
  assert.deepEqual([visits.count, visits.completed, spots.count, spots.completed], [120, true, null, false])
})

test('the studio is ready only when every stage reached its goal', () => {
  assert.equal(studioReady([]), false)
  assert.equal(studioReady(studioStages(stages, { visits: 100, spots: 4 })), false)
  assert.equal(studioReady(studioStages(stages, { visits: 100, spots: 5 })), true)
})

test('the simulation survives a reload, a full storage and corrupted data', () => {
  const data = new Map()
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) }
  createStudioSimulation({ storage }).replace({ visits: 3, spots: 0 })
  const again = createStudioSimulation({ storage })
  assert.deepEqual(again.getCounts(), { visits: 3, spots: 0 })
  assert.equal(again.clear(), null)
  assert.equal(data.size, 0)
  for (const broken of ['{', '{"visits":-1}', '{"visits":"9"}', '3']) {
    assert.equal(createStudioSimulation({ storage: { ...storage, getItem: () => broken } }).getCounts(), null)
  }
  const full = createStudioSimulation({ storage: { ...storage, setItem() { throw new Error('full') } } })
  assert.deepEqual(full.replace({ visits: 1 }), { visits: 1 })
  assert.equal(createStudioSimulation({ storage: null }).getCounts(), null)
})

test('closed, the house keeps its clue and has no address; open, it can be entered', () => {
  const original = places.find(place => place.id === 'shootareas')
  const closed = describePlaces({})
  assert.equal(closed.find(place => place.id === 'shootareas'), original)
  assert.equal(original.interior, undefined)
  assert.equal(journalUrl('studio', closed), '/macomisyon/sans-carte')
  assert.equal(journalPlace(closed, 'studio'), undefined)
  const open = describePlaces({ studioOpen: true })
  const door = journalPlace(open, 'studio')
  assert.equal(door.id, 'shootareas')
  assert.equal(door.available, true)
  assert.equal(journalUrl('studio', open), '/macomisyon/sans-carte?lieu=studio')
  assert.doesNotMatch(door.name + door.description + door.enterLabel, /shoot/i)
})
