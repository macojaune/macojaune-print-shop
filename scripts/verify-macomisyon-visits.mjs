// Run against the local compiled bundle. Only Umami's HTTPS response is simulated.
// Neither the app nor the CLI has a test switch. No live credentials are inherited.
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { promisify } from 'node:util'
import { chromium } from 'playwright'
import { devAction } from './lib/macomisyon-dev.mjs'

const dir = await mkdtemp(join(tmpdir(), 'macomisyon-simulated-'))
const token = randomBytes(32).toString('hex')
const port = 31000 + Math.floor(Math.random() * 20000)
const origin = 'http://127.0.0.1:' + port
const map = origin + '/macomisyon'
const url = map + '/sans-carte?lieu=bank&demo=rideau'
const env = { MACOMISYON_ADMIN_TOKEN: token, MACOMISYON_ADMIN_URL: origin }
const fixture = join(dir, 'simulated-umami.mjs')
const configuration = join(dir, 'campaign.json')
const stats = join(dir, 'visitors')
const cli = async (...args) => {
  const { stdout } = await promisify(execFile)(process.execPath, ['scripts/macomisyon-visits.mjs', ...args], { env })
  return JSON.parse(stdout)
}
const progress = async () => (await fetch(origin + '/api/macomisyon/bank')).json()
let server, browser
try {
  await writeFile(configuration, JSON.stringify({
    id: 'simulation', place: 'bank', hostname: 'memebank.marvinl.com', paths: ['/'],
    websiteId: '843431ff-54a3-4b20-bcd6-00d495adc690', startAt: '2026-03-01T12:15:00Z', reason: 'Campagne simulée',
  }))
  await writeFile(fixture, `
    import { readFile } from 'node:fs/promises'
    const original = globalThis.fetch
    globalThis.fetch = async (input, options) => {
      if (!String(input).startsWith('https://analytics.macojaune.com/')) return original(input, options)
      const { pathname, searchParams } = new URL(input)
      if (pathname !== '/api/websites/843431ff-54a3-4b20-bcd6-00d495adc690/stats'
        || searchParams.get('hostname') !== 'eq.memebank.marvinl.com'
        || searchParams.get('path') !== 'eq./' || searchParams.has('query')) throw Error('Unexpected filters')
      const value = await readFile(${JSON.stringify(stats)}, 'utf8')
      if (value === 'outage') return new Response('unavailable', { status: 503 })
      return Response.json({ visitors: Number(value), pageviews: 100, visits: 50 })
    }
  `)
  server = spawn(process.execPath, ['--import', fixture, '.output/server/index.mjs'], {
    env: {
      HOST: '127.0.0.1', PORT: String(port), NODE_ENV: 'production',
      NUXT_PUBLIC_MACOMISYON_DEV_TOOLS: 'true', MACOMISYON_VISITS_ENABLED: 'true',
      MACOMISYON_DB_URL: 'file:' + join(dir, 'world.db'), MACOMISYON_UMAMI_TOKEN: 'simulated-umami',
      MACOMISYON_ADMIN_TOKEN_HASHES: JSON.stringify({ simulation: createHash('sha256').update(token).digest('hex') }),
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  for (let i = 0; i < 100 && !server.stdout.readableLength && server.exitCode === null; i++) await wait(100)
  assert.equal(server.exitCode, null)
  assert.ok(server.stdout.readableLength, 'Nitro did not start')
  assert.equal((await fetch(origin + '/api/macomisyon/admin/visits', { method: 'POST' })).status, 401)
  assert.deepEqual(await progress(), { active: true, status: 'unavailable', curiosity: null })
  await cli('configure', configuration, '--dry-run')
  assert.equal((await cli('state')).campaign, null)
  await cli('configure', configuration)
  await writeFile(stats, '24')
  assert.equal((await cli('sync', '--dry-run')).metrics.visitors, 24)
  assert.deepEqual(await cli('journal'), [])
  assert.deepEqual(await progress(), { active: true, status: 'ready', curiosity: 24 })
  const html = await (await fetch(url)).text()
  assert.match(html, /24 \/ 25 visites/)
  assert.doesNotMatch(html, /memebank|simulated-umami|MACOMISYON_ADMIN|843431ff-54a3-4b20-bcd6-00d495adc690/i)
  console.log('PASS Umami simulé · CLI, garde admin, lecture, 24 sessions pour 100 vues, carnet SSR fermé')

  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (/hydration|mismatch/i.test(message.text())) errors.push(message.text()) })
  // Block the public tracker locally. The private stats API must stay server-side.
  await page.route('https://analytics.macojaune.com/**', route => route.fulfill({ status: 403 }))
  page.on('request', req => {
    if (new URL(req.url()).hostname === 'analytics.macojaune.com'
      && (req.url() !== 'https://analytics.macojaune.com/script.js' || req.method() !== 'GET')) errors.push('unexpected browser request to Umami')
  })
  page.setDefaultTimeout(15000)
  await page.addInitScript(() => {
    localStorage.setItem('macomisyon-guide-v1', 'seen')
    localStorage.setItem('macomisyon-bank-demo-v1', JSON.stringify({ version: 1, counts: { curiosity: 50 } }))
  })
  await page.goto(url, { waitUntil: 'networkidle' })
  assert.doesNotMatch(await page.locator('main').innerText(), /memebank/i)
  await page.goto(map + '?lieu=bank')
  await page.locator('.bank-curiosity').filter({ hasText: '24 / 25' }).waitFor()
  assert.equal(await page.locator('.enter-depot').count(), 0)
  assert.equal(await page.locator('a[href*="memebank.marvinl.com"]').count(), 0)
  await devAction(page, 'memebank:visit')
  await page.locator('.enter-depot').waitFor()
  assert.equal((await progress()).curiosity, 24)
  await devAction(page, 'memebank:live')
  await page.locator('.bank-curiosity').filter({ hasText: '24 / 25' }).waitFor()
  await writeFile(stats, '25')
  await cli('sync')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.locator('.bank-curiosity').filter({ hasText: '25 / 25' }).waitFor()
  await page.locator('.enter-depot').click()
  await page.locator('.meme-bank .world-label').first().waitFor()
  assert.match(await page.locator('main').innerText(), /memebank/i)
  await page.locator('.meme-bank .depot-project-button').click()
  assert.equal(await page.locator('.meme-bank .depot-panel a').getAttribute('href'), 'https://memebank.marvinl.com/?utm_source=macomisyon')
  await writeFile(stats, 'outage')
  await assert.rejects(cli('sync'), error => JSON.parse(error.stderr).statusCode === 503)
  assert.deepEqual(await progress(), { active: true, status: 'unavailable', curiosity: 25 })
  await page.goto(url)
  await page.locator('.journal-project').waitFor()
  assert.match(await page.locator('main').innerText(), /25 \/ 25 visites · Actualisation indisponible/)
  assert.match(await page.locator('main').innerText(), /memebank/i)
  assert.equal(await page.locator('.journal-project a.depot-action').getAttribute('href'), 'https://memebank.marvinl.com/?utm_source=macomisyon')
  assert.deepEqual(errors, [])
  console.log('PASS Umami simulé · sauvegarde ignorée, simulation Dev isolée, reprise, carte 3D ouverte à 25, panne et carnet ouvert')
} finally {
  await browser?.close()
  if (server && server.exitCode === null) {
    const stopped = once(server, 'exit')
    server.kill()
    await stopped
  }
  await rm(dir, { recursive: true, force: true })
}
