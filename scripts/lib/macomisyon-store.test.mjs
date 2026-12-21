import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createClient } from '@libsql/client'
import { acceptEvent, administerDepot, initializeStore, readState } from '../../server/utils/macomisyon-store.mjs'

const activation = {
  id: 'qa-activation', actor: 'QA', reason: 'Test campaign',
  baseline: { inscrits: 17, boutiques: 34, retours: 39 },
  goals: { inscrits: 1, boutiques: 2, retours: 1 },
  requires: { inscrits: null, boutiques: null, retours: 'boutiques' },
}

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'macomisyon-store-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const url = 'file:' + join(dir, 'world.db')
  const open = () => {
    const db = createClient({ url })
    t.after(() => db.close())
    return db
  }
  const db = open()
  await initializeStore(db)
  return { db, open, dir, url }
}

function event(id, type, source = 'quilivreou') {
  return { id, type, source, occurredAt: new Date().toISOString() }
}

test('activation excludes historical and inactive receipts; other sources and edits stay journal-only', async t => {
  const { db } = await setup(t)
  assert.deepEqual(await readState(db), { active: false })
  const inactive = event('u0', 'user.registered')
  assert.deepEqual(await acceptEvent(db, inactive, 'hash'), { duplicate: false, projected: false })
  await administerDepot(db, 'activate', activation)
  assert.deepEqual((await readState(db)).counts, { inscrits: 0, boutiques: 0, retours: 0 })
  assert.deepEqual(await acceptEvent(db, inactive, 'hash'), { duplicate: true, projected: false })
  const old = { ...inactive, id: 'old', occurredAt: '2000-01-01T00:00:00.000Z' }
  await acceptEvent(db, old, 'hash')
  await acceptEvent(db, event('same', 'shop.created', 'other'), 'other-hash')
  await acceptEvent(db, event('same', 'shop.created'), 'qlo-hash')
  await acceptEvent(db, event('updated', 'review.updated'), 'update-hash')
  assert.deepEqual((await readState(db)).counts, { inscrits: 0, boutiques: 1, retours: 0 })
  assert.deepEqual((await db.execute('SELECT decision FROM depot_q_inbox ORDER BY rowid')).rows.map(r => r.decision),
    ['inactive', 'before_activation', 'journal_only', 'projected', 'journal_only'])
})

test('two connections ingest retries concurrently; conflicting bodies, failure and restart preserve one contribution', async t => {
  const { db, open } = await setup(t)
  const db2 = open()
  await administerDepot(db, 'activate', activation)
  const one = event('first', 'shop.created')
  const two = event('second', 'shop.created')
  const responses = await Promise.all([acceptEvent(db, one, 'first'), acceptEvent(db2, one, 'first'), acceptEvent(db2, two, 'second')])
  assert.equal(responses.filter(x => x.duplicate).length, 1)
  await assert.rejects(acceptEvent(db, one, 'changed'), { code: 'EVENT_CONFLICT' })
  assert.equal((await readState(open())).counts.boutiques, 2)
  await db.execute("CREATE TRIGGER fail_projection BEFORE UPDATE OF count ON depot_q_missions BEGIN SELECT RAISE(ABORT, 'injected failure'); END")
  const retry = event('retry', 'review.created')
  await assert.rejects(acceptEvent(db, retry, 'retry'), /injected failure/)
  assert.equal((await db.execute("SELECT count(*) AS n FROM depot_q_inbox WHERE id='retry'")).rows[0].n, 0)
  await db.execute('DROP TRIGGER fail_projection')
  assert.equal((await acceptEvent(db, retry, 'retry')).duplicate, false)
  assert.equal((await readState(db)).counts.retours, 1)
})

test('locked progress survives until prerequisite; repair and editorial revelation remain durable after corrections', async t => {
  const { db } = await setup(t)
  await administerDepot(db, 'activate', activation)
  const operation = (id, extra) => ({ id, actor: 'QA', reason: 'Test', ...extra })
  const reveal = operation('publish', {})
  await assert.rejects(administerDepot(db, 'reveal', reveal), /not repaired/)
  await acceptEvent(db, event('r', 'review.created'), 'r')
  await acceptEvent(db, event('u', 'user.registered'), 'u')
  assert.deepEqual((await readState(db)).completed, ['inscrits'])
  await acceptEvent(db, event('s', 'shop.created'), 's')
  const change = operation('new-quotas', { goals: { ...activation.goals, boutiques: 1 }, requires: activation.requires })
  await administerDepot(db, 'configure', change)
  const earned = await readState(db)
  assert.deepEqual(earned.completed, ['inscrits', 'boutiques', 'retours'])
  assert.equal(earned.repaired, true)
  assert.equal(earned.revealed, false)
  await administerDepot(db, 'reveal', reveal)
  const correction = operation('correct-count', { mission: 'boutiques', delta: -1 })
  await administerDepot(db, 'correct', correction)
  assert.deepEqual(await administerDepot(db, 'correct', correction), { duplicate: true })
  await assert.rejects(administerDepot(db, 'correct', { ...correction, delta: 1 }), /already used/)
  await assert.rejects(administerDepot(db, 'correct', { ...correction, id: 'negative' }))
  assert.equal((await readState(db)).counts.boutiques, 0)
  assert.equal((await readState(db)).repaired, true)
  assert.equal((await readState(db)).revealed, true)
  assert.equal((await db.execute('SELECT count(*) AS n FROM depot_q_operations')).rows[0].n, 4)
})

test('invalid quotas, dependency cycles and repeat activation cannot change state', async t => {
  const { db } = await setup(t)
  await assert.rejects(administerDepot(db, 'activate', { ...activation, goals: { ...activation.goals, boutiques: 0 } }), /goal/)
  await assert.rejects(administerDepot(db, 'activate', { ...activation, requires: { ...activation.requires, boutiques: 'retours' } }), /Cyclic/)
  assert.deepEqual(await readState(db), { active: false })
  await administerDepot(db, 'activate', activation)
  await assert.rejects(administerDepot(db, 'activate', { ...activation, id: 'reinitialize' }), /already activated/)
  assert.deepEqual(await administerDepot(db, 'activate', activation), { duplicate: true })
})

const cli = fileURLToPath(new URL('../macomisyon-depot.mjs', import.meta.url))
function runCli(url, ...args) {
  return spawnSync(process.execPath, [cli, ...args], {
    env: { MACOMISYON_DB_URL: url }, encoding: 'utf8',
  })
}

test('depot CLI rolls back every dry run, then commits the same operation exactly once', async t => {
  const { db, dir, url } = await setup(t)
  const file = join(dir, 'operation.json')
  const snapshot = async () => Promise.all(['campaign', 'missions', 'operations'].map(async table =>
    (await db.execute('SELECT * FROM depot_q_' + table + ' ORDER BY rowid')).rows))
  const run = (action, ...flags) => {
    const result = runCli(url, action, file, ...flags)
    assert.equal(result.status, 0, result.stderr)
    return JSON.parse(result.stdout)
  }
  async function check(action, input) {
    await writeFile(file, JSON.stringify(input))
    const before = await snapshot()
    const preview = run(action, '--dry-run')
    assert.deepEqual(await snapshot(), before)
    assert.equal(preview.dryRun, true)
    assert.equal(preview.duplicate, false)
    assert.equal(run(action).duplicate, false)
    const after = await snapshot()
    assert.equal(after[2].length, before[2].length + 1)
    assert.deepEqual(await readState(db), preview.state)
    assert.equal(run(action).duplicate, true)
    assert.deepEqual(await snapshot(), after)
  }
  await check('activate', activation)
  const op = { actor: 'QA', reason: 'CLI test' }
  await writeFile(file, JSON.stringify({ ...op, id: 'early' }))
  const early = runCli(url, 'reveal', file, '--dry-run')
  assert.equal(early.status, 1)
  assert.ok(JSON.parse(early.stderr).error)
  await check('correct', { ...op, id: 'adjust', mission: 'inscrits', delta: 1 })
  await acceptEvent(db, event('r', 'review.created'), 'r')
  await acceptEvent(db, event('s', 'shop.created'), 's')
  await check('configure', { ...op, id: 'goals', goals: { ...activation.goals, boutiques: 1 }, requires: activation.requires })
  await check('reveal', { ...op, id: 'publish' })
  assert.equal((await readState(db)).revealed, true)
})

test('depot CLI rejects unsupported arguments before opening SQLite', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'macomisyon-args-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'activation.json')
  await writeFile(file, JSON.stringify(activation))
  const database = join(dir, 'unexpected.db')
  for (const args of [
    ['init', '--dry-run'], ['state', file], ['journal', '--dry-run'], ['activate'],
    ['activate', file, '--dryrun'], ['correct', file, '--dry-run', 'extra'],
    ['configure', '--dry-run'], ['reveal', file, '--dry-run', '--dry-run'], ['unknown', file],
  ]) {
    const result = runCli('file:' + database, ...args)
    assert.equal(result.status, 1, args.join(' '))
    assert.equal(JSON.parse(result.stderr).error, 'invalid_arguments')
  }
  assert.deepEqual(await readdir(dir), ['activation.json'])
})
