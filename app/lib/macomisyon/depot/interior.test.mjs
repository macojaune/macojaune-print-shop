import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore, missionsFor } from './model.js'
import { depotMissionDetails } from './interior.js'

test('a locked demo step shows its clue and pending count, without its effect', () => {
  const state = createStore({ storage: null }).preset('ahead').state
  const mission = missionsFor(state).find(item => item.id === 'retours')
  const locked = depotMissionDetails(mission, state)
  assert.equal(locked.status, 'blocked')
  assert.equal(locked.count, mission.goal)
  assert.equal(locked.description, mission.hint)
  assert.notEqual(locked.title, mission.title)
  assert.match(locked.effect, /compteur est prêt/)
})

test('live mission clues use the campaign prerequisite and preserve corrected milestones', () => {
  const state = {
    active: true,
    counts: { inscrits: 1, boutiques: 0, retours: 0 },
    goals: { inscrits: 4, boutiques: 9, retours: 8 },
    requires: { inscrits: 'boutiques', boutiques: null, retours: 'inscrits' },
    completed: ['retours'],
  }
  const [signup, sites, reviews] = missionsFor(state).map(mission => depotMissionDetails(mission, state))
  assert.equal(signup.status, 'blocked')
  assert.equal(signup.goal, 4)
  assert.ok(signup.description.includes(sites.short))
  assert.equal(signup.effect, '')
  assert.equal(reviews.status, 'completed')
  assert.equal(reviews.count, 0)
})
