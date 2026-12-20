import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../../../../scripts/macomisyon-visits.mjs', import.meta.url))
const token = 'simulated-admin-token'
const input = {
  id: 'simulated-config', reason: 'Campagne simulée', place: 'bank', startAt: '2026-03-01T12:15:00Z',
  websiteId: '843431ff-54a3-4b20-bcd6-00d495adc690', hostname: 'memebank.marvinl.com', paths: ['/'],
}

// Use a real child process and a simulated local admin API, with no inherited credentials.
function run(args, url, credential = token) {
  const env = { MACOMISYON_ADMIN_URL: url, MACOMISYON_ADMIN_TOKEN: credential }
  return new Promise(resolve => {
    execFile(process.execPath, [script, ...args], { env, timeout: 5000 }, (error, stdout, stderr) => {
      resolve({ code: error ? error.code : 0, stdout, stderr })
    })
  })
}

async function simulatedAdmin(t, reply) {
  const requests = []
  const server = createServer(async (req, res) => {
    let data = ''
    for await (const chunk of req) data += chunk
    requests.push({ path: req.url, method: req.method, bearer: req.headers.authorization, body: JSON.parse(data) })
    reply(res, requests.length)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  return { requests, url: 'http://127.0.0.1:' + server.address().port }
}

function failure({ code, stdout, stderr }) {
  assert.equal(code, 1)
  assert.equal(stdout, '')
  assert.equal(stderr.includes(token), false)
  const result = JSON.parse(stderr)
  assert.ok(result.error)
  return result
}

test('visits CLI sends only the declared request and prints the simulated API result', async t => {
  const { requests, url } = await simulatedAdmin(t, res => res.end('{"ok":true}'))
  const dir = await mkdtemp(join(tmpdir(), 'macomisyon-visits-cli-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'operation.json')
  await writeFile(file, JSON.stringify(input))
  for (const action of ['state', 'journal', 'sync', 'configure']) {
    for (const dryRun of ['state', 'journal'].includes(action) ? [false] : [false, true]) {
      const args = [action]
      const body = { action, dryRun }
      if (action === 'configure') {
        args.push(file)
        body.input = input
      }
      if (dryRun) args.push('--dry-run')
      assert.deepEqual(await run(args, url), { code: 0, stdout: '{"ok":true}\n', stderr: '' })
      assert.deepEqual(requests.splice(0), [{
        path: '/api/macomisyon/admin/visits', method: 'POST', bearer: 'Bearer ' + token, body,
      }])
    }
  }
})

test('visits CLI refuses malformed inputs before sending credentials', async t => {
  const { requests, url } = await simulatedAdmin(t, res => res.end('{}'))
  const dir = await mkdtemp(join(tmpdir(), 'macomisyon-visits-cli-invalid-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'invalid.json')
  for (const data of ['[]', 'null', token, JSON.stringify({ ...input, websiteId: 'unknown' }),
    JSON.stringify({ ...input, paths: ['/', '/other'] }), JSON.stringify({ ...input, campaign: '' })]) {
    await writeFile(file, data)
    failure(await run(['configure', file], url))
  }
  for (const args of [[], ['unrecognized'], ['configure'], ['state', file], ['sync', '--dry-rnu'], ['sync', '--dry-run', '--dry-run']]) {
    failure(await run(args, url))
  }
  for (const origin of ['', 'http://example.invalid', url + '/nested', url + '?token=' + token, url.replace('://', '://' + token + '@')]) {
    assert.equal(failure(await run(['state'], origin)).error, 'invalid_MACOMISYON_ADMIN_URL')
  }
  failure(await run(['sync'], url, ''))
  assert.equal(requests.length, 0)
})

test('visits CLI blocks redirects and does not print simulated error details or reflected credentials', async t => {
  const { requests, url } = await simulatedAdmin(t, (res, n) => {
    if (n === 1) res.writeHead(307, { location: '/elsewhere' })
    if (n === 2) res.writeHead(503)
    res.end(JSON.stringify({ diagnostic: token }))
  })
  failure(await run(['sync'], url))
  assert.equal(requests.length, 1)
  assert.deepEqual(failure(await run(['sync'], url)), { error: 'admin_request_failed', statusCode: 503 })
  assert.equal(failure(await run(['state'], url)).error, 'unsafe_admin_response')
})
