import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createClient } from '@libsql/client'
import { initializeStore } from '../../server/utils/macomisyon-store.mjs'
import { fetchCampaignStats } from '../../server/utils/umami-visits.mjs'
import { configureVisits, syncVisits, visitCampaign, visitJournal, visitProgress, visitSettings } from '../../server/utils/macomisyon-visits.mjs'
import { administerVisits, visitsActor } from '../../server/utils/visits-admin.mjs'

const input = {
  id: 'simulation-1', place: 'bank', hostname: 'example.test', paths: ['/simulation'],
  campaign: 'simulated', startAt: '2026-03-01T12:15:00Z', reason: 'Campagne simulée',
}
const now = Date.parse(input.startAt) + 3600000
const token = 'simulated-token'
const env = { MACOMISYON_VISITS_ENABLED: 'true', MACOMISYON_UMAMI_TOKEN: token }
const simulated = (visitors, pageviews = visitors) => async () => Response.json({
  pageviews, visitors, visits: pageviews, comparison: { visitors: 100 },
})

async function setup(t, configure = true) {
  const dir = await mkdtemp(join(tmpdir(), 'macomisyon-visits-test-'))
  const db = createClient({ url: 'file:' + join(dir, 'world.db') })
  t.after(async () => { db.close(); await rm(dir, { recursive: true, force: true }) })
  await initializeStore(db)
  if (configure) await configureVisits(db, 'test', input, false)
  return db
}

test('simulated Umami v3 request filters views by exact campaign, host, path and complete period', async () => {
  const metrics = await fetchCampaignStats(input, now, token, async (url, options) => {
    assert.equal(url.origin, 'https://analytics.macojaune.com')
    assert.equal(url.pathname, '/api/websites/0b0e019d-fed5-4e0d-aa0b-01c8811b7a53/stats')
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      startAt: String(Date.parse(input.startAt)), endAt: String(now),
      hostname: 'eq.example.test', path: 'eq./simulation', eventType: '1', query: 'eq.utm_campaign=simulated',
    })
    assert.equal(options.headers.Authorization, 'Bearer ' + token)
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal)
    return simulated(24, 80)()
  })
  assert.equal(metrics.visitors, 24)
  assert.equal(metrics.pageviews, 80)
  for (const result of [{ visitors: { value: 25 }, pageviews: { value: 80 } }, {}, { visitors: 1.1, pageviews: 3 },
    { visitors: -1, pageviews: 1 }, { visitors: 25, pageviews: 22 }]) {
    await assert.rejects(fetchCampaignStats(input, now, token, async () => Response.json(result)))
  }
})

test('multiple aliases count sessions only once and reject traffic outside the selected paths', async () => {
  const settings = { ...input, paths: ['/a', '/b'] }
  const request = total => url => url.searchParams.has('path') ? simulated(15, 20)() : simulated(23, total)()
  const metrics = await fetchCampaignStats(settings, now, token, request(40))
  assert.equal(metrics.visitors, 23)
  assert.deepEqual(metrics.paths.map(item => item.visitors), [15, 15])
  await assert.rejects(fetchCampaignStats(settings, now, token, request(41)))
})

test('admin requires an identified token, rejects revoked tokens and never returns credentials', async t => {
  const hash = createHash('sha256').update(token).digest('hex')
  const hashes = JSON.stringify({ test: hash })
  for (const header of [undefined, '', 'Basic ' + token, 'Bearer other']) assert.equal(visitsActor(header, hashes), null)
  for (const config of [undefined, '', '{}', '[]', 'not JSON', '{"test":"malformed"}']) {
    assert.equal(visitsActor('Bearer ' + token, config), null)
  }
  assert.equal(visitsActor('Bearer ' + token, hashes), 'test')
  const client = await setup(t, false)
  const run = (action, dryRun = false, extra = {}) => administerVisits(client, 'test', { action, dryRun, ...extra }, env)
  assert.deepEqual(await run('state'), { enabled: true, credentialsConfigured: true, campaign: null })
  await assert.rejects(run('sync'), { statusCode: 409 })
  await assert.rejects(run('other'), { statusCode: 400 })
  await assert.rejects(run('state', true), { statusCode: 400 })
  await assert.rejects(run('configure', false, { actor: 'someone', input }), { statusCode: 400 })
  await assert.rejects(run('configure', 'false', { input }), { statusCode: 400 })
  await run('configure', true, { input })
  assert.equal(await visitCampaign(client), null)
  assert.equal((await run('configure', false, { input })).duplicate, false)
  assert.equal((await run('configure', false, { input })).duplicate, true)
  await assert.rejects(run('configure', false, { input: { ...input, campaign: 'new' } }), { statusCode: 409 })
  await assert.rejects(administerVisits(client, 'test', { action: 'sync', dryRun: false }, {}), { statusCode: 409 })
  assert.deepEqual(await run('journal'), [])
})

test('invalid configurations fail closed and future campaigns never query Umami early', async t => {
  for (const change of [{ hostname: 'https://example.test' }, { place: 'unknown' }, { campaign: '' }, { paths: [] },
    { paths: ['/a', '/a'] }, { paths: ['/a?x=3'] }, { startAt: '2026-03-01' }, { startAt: '2026-02-31T12:00:00Z' }]) {
    assert.throws(() => visitSettings({ ...input, ...change }), { statusCode: 400 })
  }
  const client = await setup(t)
  const result = await syncVisits(client, { token, now: Date.parse(input.startAt) - 1, request: simulated(25) })
  assert.equal(result.decision, 'scheduled')
  assert.deepEqual(await visitJournal(client), [])
})

test('snapshot is absolute, cached across reads and failures, never leaks individual or campaign data', async t => {
  const client = await setup(t)
  let calls = 0
  const request = async () => { calls++; return simulated(24, 100)() }
  const sync = (offset, opts = {}) => syncVisits(client, { token, now: now + offset, request, ...opts })
  const preview = await sync(0, { dryRun: true })
  assert.equal(preview.metrics.visitors, 24)
  assert.equal((await visitCampaign(client)).visitors, null)
  assert.deepEqual(await visitJournal(client), [])
  const first = await Promise.all([sync(1), sync(2)])
  assert.equal(calls, 2)
  assert.deepEqual(visitProgress(first[0].campaign), { active: true, status: 'ready', curiosity: 24 })
  assert.equal((await sync(20000)).decision, 'cached')
  assert.equal((await sync(60003)).decision, 'unchanged')
  assert.equal((await sync(60004, { force: true, request: simulated(25, 110) })).campaign.visitors, 25)
  await initializeStore(client)
  const error = await sync(130000, { request: async () => new Response(token, { status: 401 }) })
  assert.deepEqual(visitProgress(error.campaign), { active: true, status: 'unavailable', curiosity: 25 })
  assert.equal(error.campaign.synced_at, now + 60004)
  assert.equal((await sync(140000)).decision, 'cached')
  assert.equal((await sync(200000, { request: simulated(26) })).campaign.visitors, 26)
  const journal = await visitJournal(client)
  assert.equal(JSON.stringify(journal).includes(token), false)
  assert.equal(journal[1].failure, 'access_denied')
  assert.deepEqual(journal.map(item => item.decision), ['projected', 'unavailable', 'projected', 'unchanged', 'projected'])
})

test('stale responses never undo a newer observation or repopulate another campaign', async t => {
  const client = await setup(t)
  await syncVisits(client, { now, token, request: simulated(30) })
  const old = await syncVisits(client, { now: now - 1, force: true, token, request: simulated(10) })
  assert.equal(old.decision, 'superseded')
  assert.equal(old.campaign.visitors, 30)
  const reset = await syncVisits(client, { now: now + 1, force: true, token, request: async () => {
    await configureVisits(client, 'test', { ...input, id: 'simulation-2', campaign: 'another' }, false)
    return simulated(35)()
  } })
  assert.equal(reset.decision, 'superseded')
  assert.deepEqual(visitProgress(reset.campaign), { active: true, status: 'unavailable', curiosity: null })
  assert.equal((await configureVisits(client, 'test', input, false)).duplicate, true)
  assert.equal((await visitCampaign(client)).id, 'simulation-2')
})
