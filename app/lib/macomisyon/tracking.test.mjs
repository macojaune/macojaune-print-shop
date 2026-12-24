import assert from 'node:assert/strict'
import test from 'node:test'
import { createMacomisyonTracking, loadBucket, projectUrl } from './tracking.js'

function visit(view = 'map') {
  const events = []
  let time = 0
  const tracker = createMacomisyonTracking({
    view, now: () => time, simulated: id => id === 'memebank',
    send: (name, data) => events.push({ name, ...data }),
  })
  return { ...tracker, events, advance(ms) { time += ms } }
}

test('project links retain the path, game query and hash, and respect an existing source', () => {
  const game = 'https://example.net/jeu?mode=solo#start'
  const tagged = 'https://example.net/jeu?mode=solo&utm_source=macomisyon#start'
  assert.equal(projectUrl(game), tagged)
  assert.equal(projectUrl(tagged), tagged)
  const existing = 'https://example.net/?utm_source=original#contact'
  assert.equal(projectUrl(existing), existing)
  assert.equal(projectUrl('https://memebank.marvinl.com/'), 'https://memebank.marvinl.com/?utm_source=macomisyon')
  assert.equal(projectUrl('/inside'), '/inside')
})

test('only visible time counts and repeated ready or leave signals are idempotent', () => {
  const v = visit()
  v.enter('scolo', 'direct')
  v.advance(8000)
  v.visible(false)
  v.advance(300000)
  v.visible(true)
  v.enter('scolo', 'direct')
  v.advance(2500)
  v.leave('world')
  v.leave()
  assert.deepEqual(v.events, [
    { name: 'mm_enter', view: 'map', place: 'scolo', source: 'direct' },
    { name: 'mm_leave', view: 'map', place: 'scolo', reason: 'world', duration: '10_30s' },
  ])
  assert.deepEqual([0, 1000, 3000, 8000].map(loadBucket), ['lt_1s', '1_3s', '3_8s', '8s_plus'])
})

test('milestones are per visit and action, including re-entry, while each outbound click counts', () => {
  const v = visit()
  v.enter('shootareas', 'card')
  for (let i = 0; i < 10; i++) v.interact('photo')
  v.leave('world')
  v.enter('shootareas', 'history')
  for (let i = 0; i < 30; i++) v.interact('photo')
  v.interact('step', 'accounts')
  const link = v.projectLink('https://example.net/private', 'stage', 'accounts')
  link.onClick()
  link.onClick()
  link.onAuxclick({ button: 1 })
  link.onAuxclick({ button: 2 })
  assert.deepEqual(v.events.filter(e => e.name === 'mm_action').map(e => [e.action, e.count]),
    [['photo', 1], ['photo', 5], ['photo', 20], ['step', 1]])
  const exits = v.events.filter(e => e.name === 'mm_project')
  assert.equal(exits.length, 3)
  assert.deepEqual(exits[0], { name: 'mm_project', view: 'map', project: 'shootareas', place: 'shootareas', button: 'stage', step: 'accounts' })
})

test('the journal marks simulated visits and never sends raw input or destinations', () => {
  const v = visit('journal')
  v.enter('private', 'direct')
  v.placeOpen('private', 'list')
  v.placeOpen('scolo', 'private')
  v.interact('private')
  assert.equal(v.events.length, 0)
  v.enter('memebank', 'list')
  v.interact('step', 'private')
  v.interact('step', 'newsletter')
  v.projectLink('https://example.net/private', 'project', 'private').onClick()
  v.leave()
  assert.deepEqual(v.events.map(e => e.name), ['mm_enter', 'mm_action', 'mm_project', 'mm_leave'])
  assert.ok(v.events.every(e => e.simulation && e.view === 'journal'))
  assert.doesNotMatch(JSON.stringify(v.events), /private/)
})
