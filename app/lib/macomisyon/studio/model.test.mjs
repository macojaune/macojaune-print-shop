import assert from 'node:assert/strict'
import test from 'node:test'
import { createPhotoRoll, createStudioSimulation, studioReady, studioStages } from './model.js'
import { describePlaces, journalPlace, journalUrl, places } from '../places.js'

const stages = [{ id: 'reviews', goal: 100 }, { id: 'spots', goal: 5 }]

test('a missing counter stays unknown and never completes a stage', () => {
  assert.deepEqual(studioStages(stages, null).map(({ count, completed }) => [count, completed]), [[null, false], [null, false]])
  const [reviews, spots] = studioStages(stages, { reviews: 120 })
  assert.deepEqual([reviews.count, reviews.completed, spots.count, spots.completed], [120, true, null, false])
})

test('the studio is ready only when every stage reached its goal', () => {
  assert.equal(studioReady([]), false)
  assert.equal(studioReady(studioStages(stages, { reviews: 100, spots: 4 })), false)
  assert.equal(studioReady(studioStages(stages, { reviews: 100, spots: 5 })), true)
})

test('the simulation survives a reload, a full storage and corrupted data', () => {
  const data = new Map()
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) }
  createStudioSimulation({ storage }).replace({ reviews: 3, spots: 0 })
  const again = createStudioSimulation({ storage })
  assert.deepEqual(again.getCounts(), { reviews: 3, spots: 0 })
  assert.equal(again.clear(), null)
  assert.equal(data.size, 0)
  for (const broken of ['{', '{"reviews":-1}', '{"reviews":"9"}', '3']) {
    assert.equal(createStudioSimulation({ storage: { ...storage, getItem: () => broken } }).getCounts(), null)
  }
  const full = createStudioSimulation({ storage: { ...storage, setItem() { throw new Error('full') } } })
  assert.deepEqual(full.replace({ reviews: 1 }), { reviews: 1 })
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

const photos = (from, count) => Array.from({ length: count }, (_, index) => ({ id: 'p' + (from + index) }))
const settle = () => new Promise(resolve => setImmediate(resolve))

test('the roll asks for more before it runs out, and never stops', async () => {
  const offsets = []
  const roll = createPhotoRoll(photos(0, 12), async offset => { offsets.push(offset); return photos(offset, 12) })
  const line = []
  for (let shot = 0; shot < 200; shot++) {
    const { id } = roll.next(line)
    assert.ok(!line.includes(id), id)
    line[shot % 6] = id
    await settle()
  }
  assert.deepEqual(offsets.slice(0, 3), [12, 24, 36])
  assert.equal(line.at(-1).startsWith('p1'), true)
})

test('a photo still on the line waits for its turn', () => {
  const roll = createPhotoRoll(photos(0, 3))
  assert.equal(roll.peek(['p0']).id, 'p1')
  assert.equal(roll.next(['p0']).id, 'p1')
  assert.equal(roll.next(['p1']).id, 'p0')
})

test('offline, photos already seen come back; a tiny or empty list stays harmless', async () => {
  const roll = createPhotoRoll(photos(0, 8), async () => { throw new Error('offline') })
  const line = []
  for (let shot = 0; shot < 50; shot++) {
    const { id } = roll.next(line)
    assert.ok(!line.includes(id), id)
    line[shot % 6] = id
    await settle()
  }
  const alone = createPhotoRoll(photos(0, 1))
  for (let shot = 0; shot < 5; shot++) assert.equal(alone.next(['p0']).id, 'p0')
  assert.equal(createPhotoRoll([]).next([]), undefined)
})
