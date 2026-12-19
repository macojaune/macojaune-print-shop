import test from 'node:test'
import assert from 'node:assert/strict'
import { createBankStore, bankMissions } from './model.js'
import { bankSteps, admissionsFor, countForStep, statusForStep } from './interior.js'

test('bank desks share the simulation goals and keep counting beyond them', () => {
  const state = createBankStore({ storage: null }).loadScenario('beyond')
  const desks = bankSteps.filter(step => step.id !== 'beta')
  assert.deepEqual(desks.map(step => countForStep(step, state)), [32, 20])
  for (const desk of desks) {
    const mission = bankMissions.find(mission => mission.id === desk.id)
    assert.equal(desk.goal, mission.goal)
    assert.equal(desk.short, mission.title)
    assert.equal(statusForStep(desk, state), 'completed')
  }
})

test('invitations unlock the bank vault step without opening it', () => {
  const store = createBankStore({ storage: null })
  const vault = bankSteps.find(step => step.id === 'beta')
  const ready = store.loadScenario('ready')
  assert.equal(statusForStep(vault, ready), 'blocked')
  const invited = store.invite()
  assert.deepEqual(admissionsFor(invited).map(item => item.count), [5, 3, 1])
  assert.equal(statusForStep(vault, invited), 'active')
  assert.equal(countForStep(vault, invited), 0)
  const open = store.openBeta()
  assert.equal(statusForStep(vault, open), 'completed')
  assert.equal(countForStep(vault, open), 1)
})
