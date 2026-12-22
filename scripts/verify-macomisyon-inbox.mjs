import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { access, mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import test from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createClient } from '@libsql/client'
import { administerDepot, initializeStore } from '../server/utils/macomisyon-store.mjs'

const entrypoint = fileURLToPath(new URL('../.output/server/index.mjs', import.meta.url))

test('compiled Nitro receives a signed QLO contribution once and rejects invalid requests', { timeout: 45000 }, async t => {
  await access(entrypoint)
  const dir = await mkdtemp(join(tmpdir(), 'macomisyon-http-test-'))
  const databaseUrl = 'file:' + join(dir, 'inbox.db')
  const db = createClient({ url: databaseUrl })
  const secret = randomBytes(32).toString('hex')
  let child
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exit = once(child, 'exit')
      child.kill()
      const force = setTimeout(() => child.kill('SIGKILL'), 2000)
      try { await exit } finally { clearTimeout(force) }
    }
    db.close()
    await rm(dir, { recursive: true, force: true })
  })
  await initializeStore(db)
  const startAt = '2026-01-01T04:00:00.123Z'
  await administerDepot(db, 'activate', {
    id: 'http-qa', actor: 'node-test', reason: 'Isolated receiver smoke test',
    baseline: { inscrits: 16, boutiques: 20, retours: 12 },
    startAt,
  })

  const listener = createServer()
  listener.listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const { port } = listener.address()
  await new Promise(resolve => listener.close(resolve))
  child = spawn(process.execPath, [entrypoint], {
    cwd: dir, stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      PATH: process.env.PATH, NODE_ENV: 'production', NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port),
      MACOMISYON_DB_URL: databaseUrl, MACOMISYON_QUILIVREOU_SECRET: secret,
    },
  })
  let output = ''
  const capture = chunk => { output = (output + chunk.toString()).slice(-4096) }
  child.stdout.on('data', capture)
  child.stderr.on('data', capture)
  const base = `http://127.0.0.1:${port}/api/macomisyon`
  for (let attempt = 0; !output.includes('Listening on'); attempt++) {
    if (child.exitCode !== null || child.signalCode || attempt >= 200) throw new Error('Nitro startup failed: ' + output)
    await wait(100)
  }
  const read = async () => {
    const response = await fetch(base + '/depot-q')
    assert.equal(response.status, 200)
    return response.json()
  }
  assert.deepEqual((await read()).counts, { inscrits: 0, boutiques: 0, retours: 0 })
  assert.deepEqual((await read()).goals, { inscrits: 10, boutiques: 3, retours: 5 })

  const event = {
    schemaVersion: 1, id: 'qa:shop-created:1', source: 'quilivreou', type: 'shop.created',
    occurredAt: startAt, actorId: 'qlo:user:1', subjectId: 'qlo:shop:1',
    data: { deliveryStatus: 'ships', hasInitialReview: true, territoryCount: 2 },
  }
  const raw = JSON.stringify(event)
  async function send(body, valid = true, chunked = false, id = event.id) {
    const timestamp = String(Math.floor(Date.now() / 1000))
    const digest = createHmac('sha256', valid ? secret : 'invalid-test-key').update(timestamp + '.').update(body).digest('hex')
    return fetch(base + '/events/quilivreou', {
      method: 'POST', headers: {
        'content-type': 'application/json', 'idempotency-key': id,
        'x-business-events-timestamp': timestamp, 'x-business-events-signature': 'v1=' + digest,
      },
      body: chunked ? Readable.from([body.slice(0, 4096), body.slice(4096)]) : body,
      ...(chunked && { duplex: 'half' }),
    })
  }

  assert.equal((await send(raw, false)).status, 401)
  const old = { ...event, id: 'qa:shop-created:0', subjectId: 'qlo:shop:2', occurredAt: '2026-01-01T04:00:00.122Z' }
  const ignored = await send(JSON.stringify(old), true, false, old.id)
  assert.equal(ignored.status, 200)
  assert.deepEqual(await ignored.json(), { duplicate: false, projected: false })
  assert.equal((await read()).counts.boutiques, 0)
  const first = await send(raw)
  assert.equal(first.status, 200)
  assert.deepEqual(await first.json(), { duplicate: false, projected: true })
  const replay = await send(raw)
  assert.equal(replay.status, 200)
  assert.deepEqual(await replay.json(), { duplicate: true, projected: true })
  assert.equal((await send(JSON.stringify({ ...event, subjectId: 'qlo:shop:2' }))).status, 409)
  const oversized = ' '.repeat(8193)
  assert.equal((await send(oversized)).status, 413)
  assert.equal((await send(oversized, true, true)).status, 413)
  const state = await read()
  assert.deepEqual(state.counts, { inscrits: 0, boutiques: 1, retours: 0 })
  assert.deepEqual(state.completed, [])
  assert.deepEqual((await db.execute('SELECT decision FROM depot_q_inbox ORDER BY rowid')).rows.map(row => row.decision),
    ['before_activation', 'projected'])
})
