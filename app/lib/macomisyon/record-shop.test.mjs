import test from 'node:test'
import assert from 'node:assert/strict'
import { binPosition, crate, lights, milestone } from './record-shop/model.js'
import { describePlaces, journalPlace } from './places.js'

test('the record shop disappears from the journal interiors when closed', () => {
  assert.equal(journalPlace(describePlaces({}), 'disquaire'), undefined)
  assert.equal(journalPlace(describePlaces({ recordShopOpen: true }), 'disquaire').name, 'Le disquaire')
})

test('the marquee reflects the server goal and never lights up for an unknown count', () => {
  for (const goal of [10, 25]) {
    const progress = count => lights({ newsletter: { count }, stages: [{ goal }] })
    assert.equal(progress(null), null)
    assert.equal(progress(0), 0)
    assert.equal(progress(5), 5 / goal)
    assert.equal(progress(goal), 1)
    assert.equal(progress(goal + 1), 1)
  }
})

test('the crate wraps in either direction without showing duplicate covers', () => {
  // Fictional releases. Only the current release and its neighbours need artwork.
  const items = ['A', 'B', 'C', 'D']
  assert.deepEqual(crate([], 0), [])
  assert.deepEqual(crate(['A'], 0), ['A', null, null])
  assert.deepEqual(crate(['A', 'B'], 1), ['B', 'A', null])
  assert.deepEqual(crate(items, 0), ['A', 'B', 'D'])
  assert.deepEqual(crate(items, 3), ['D', 'A', 'C'])
  assert.deepEqual(Array.from({ length: 60 }, (_, i) => milestone(i)).filter(Boolean), ['vinyl-1', 'vinyl-5', 'vinyl-10', 'vinyl-25'])
})

test('24 unique bins start at the entrance and turn at the ends of the aisles', () => {
  const bins = Array.from({ length: 24 }, (_, i) => binPosition(i))
  assert.equal(new Set(bins.map(({ x, z }) => x + '/' + z)).size, 24)
  for (const [i, bin] of bins.entries()) {
    assert.ok(Math.abs(bin.x) > 1.5 && Math.abs(bin.x) < 5)
    if (!i) continue
    const previous = bins[i - 1]
    if (i % 6 === 0) {
      assert.equal(bin.x, previous.x)
      assert.ok(bin.z < previous.z)
    } else {
      assert.equal(bin.z, previous.z)
      assert.equal(Math.sign(bin.x - previous.x), Math.floor(i / 6) % 2 ? -1 : 1)
    }
  }
})
