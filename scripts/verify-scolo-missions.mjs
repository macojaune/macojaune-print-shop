import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { devAction, devActionDisabled, expectNoSimulationInProduct } from './lib/macomisyon-dev.mjs'

const site = process.env.SITE_URL || 'http://127.0.0.1:32193'
const scene = new URL('/macomisyon?lieu=scolo', site).href
const journal = new URL('/macomisyon/sans-carte?lieu=maison', site).href
const endpoint = '/api/macomisyon/house'
// Credentials are scoped to this origin, including when a link opens Scolo.
const { MACOMISYON_DEV_USER: username, MACOMISYON_DEV_PASSWORD: password } = process.env
const origin = new URL(site).origin
const httpCredentials = origin === 'https://dev.macojaune.com' && username && password
  ? { origin, username, password } : undefined
const output = process.env.SCOLO_REVIEW_DIR || '/tmp/macomisyon-scolo'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errors = []
function checkPage(page) {
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (/hydration|mismatch/i.test(message.text())) errors.push(message.text()) })
  page.setDefaultTimeout(55000)
}
async function checkLinks(container, game) {
  assert.deepEqual(await container.locator('li').evaluateAll(rows => rows.map(row =>
    Array.from(row.children, cell => cell.textContent))), (game.top || []).map(({ rank, name, score }) => [String(rank), name, String(score)]))
  const urls = await container.locator('a').evaluateAll(links => links.map(link => link.href))
  assert.deepEqual(urls, [game.playUrl, game.rankingUrl].filter(Boolean).map(href => {
    const url = new URL(href)
    if (!url.searchParams.has('utm_source')) url.searchParams.set('utm_source', 'macomisyon')
    return url.href
  }))
}
async function open(page) {
  checkPage(page)
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith(endpoint)),
    page.goto(scene, { waitUntil: 'domcontentloaded' }).then(r => assert.equal(r.status(), 200)),
    page.locator('.scolo-marker').first().waitFor(),
  ])
  return response
}
try {
  for (const [width, height] of [[390, 844], [320, 568], [1440, 900]]) {
    const mobile = width < 700
    const page = await browser.newPage({ httpCredentials, viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: width === 320 ? 'reduce' : 'no-preference' })
    const response = await open(page)
    assert.equal(response.status(), 200)
    const feed = await response.json()
    const house = page.locator('.scolo-house')
    const button = name => house.getByRole('button', { name, exact: true })
    await page.waitForFunction(count => document.querySelector('.scolo-house')?.dataset.completed === String(count), feed.games.length)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running' || animation.effect?.getTiming().iterations === Infinity))
    const hidden = !feed.games.some(item => item.id === 'digrain')
    if (hidden) assert.doesNotMatch(await page.content(), /digrain|[12]\s*\/\s*3\s*armes/i)
    assert.equal(await house.locator('.scolo-marker.unlocked').count(), feed.games.length)
    for (const id of ['sandale', 'coutelas']) {
      const marker = house.locator('[data-station="' + id + '"]')
      assert.equal((await marker.innerText()).trim().toLowerCase(), id)
      const box = await marker.boundingBox()
      assert.ok(box.width > 70 && box.height >= 44 && box.x >= 0 && box.x + box.width <= width)
    }
    const [left, right] = await house.locator('.scolo-marker').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect()))
    assert.ok(left.right < right.left, 'les repères doivent rester distincts')
    const stats = await house.locator('.scoreboard').allTextContents()
    if (feed.lastEncounterAt) {
      const localDate = at => Date.parse(new Date(at).toLocaleDateString('sv-SE', { timeZone: 'America/Guadeloupe' }))
      const days = (localDate(Date.now()) - localDate(feed.lastEncounterAt)) / 86400000
      assert.equal(await house.locator('.day-counter .sr-only').textContent(), days + (days > 1 ? ' jours' : ' jour') + ' sans scolo')
    }
    if (feed.pot !== null) assert.ok(stats.join('').includes(feed.pot.toLocaleString('fr-FR') + ' ZIKAK'))
    if (feed.session) assert.ok(stats.join('').includes(feed.session.status === 'open' ? 'Session ouverte' : 'Session close'))
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    await page.screenshot({ path: output + '/scene-' + width + '.png' })
    const canvas = house.locator('canvas')
    const bounds = await canvas.boundingBox()
    // Project the centipede just in front of the table using the initial camera.
    const unit = Math.min(bounds.width / (mobile ? 11.6 : 14.8), bounds.height / (mobile ? 8.6 : 10.55))
    const x = bounds.x + bounds.width / 2 + .83 * unit
    const y = bounds.y + bounds.height / 2 + 1.65 * unit
    const tap = (x, y) => mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
    await tap(x, y)
    await house.locator('.burst').waitFor({ timeout: 2500 })
    assert.deepEqual(await house.locator('.scoreboard').allTextContents(), stats)
    assert.equal(await house.getAttribute('data-completed'), String(feed.games.length))
    assert.equal(await house.locator('.depot-panel').count(), 0)
    await page.getByRole('button', { name: 'Zoomer dans la maison', exact: true }).click()
    await page.getByRole('button', { name: 'Recentrer la maison' }).click()
    await house.locator('.burst').waitFor({ state: 'detached' })
    for (const game of feed.games) {
      const marker = house.getByRole('button', { name: game.label + ', mini-jeu débloqué' })
      if (mobile) await marker.tap()
      else { await marker.focus(); await page.keyboard.press('Enter') }
      await house.locator('#scolo-panel-title').waitFor()
      await checkLinks(house.locator('.game-info'), game)
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      await page.screenshot({ path: output + '/' + game.id + '-' + width + '.png' })
      await page.keyboard.press('Escape')
      await marker.waitFor()
      if (!mobile) assert.ok(await marker.evaluate(el => document.activeElement === el))
    }
    await button('Le projet').click()
    assert.match(await house.locator('.depot-panel').innerText(), /date de ma prochaine rencontre/)
    assert.equal(await house.locator('.depot-panel a.depot-action').getAttribute('href'), feed.origin + '/?utm_source=macomisyon#jeu')
    await button('Fermer le panneau').click()
    const resources = await page.evaluate(() => performance.getEntriesByType('resource').filter(entry => entry.name.includes('/_nuxt/') && entry.name.endsWith('.js')))
    console.log('PASS', width, 'px', feed.games.map(g => [g.id, g.top?.length, !!g.playUrl]), 'JS page entière (octets encodés)', resources.reduce((sum, item) => sum + item.encodedBodySize, 0))
    if (width === 390 && await page.locator('.maco-dev-toggle').count()) {
      await devAction(page, 'scolo:reset')
      await expectNoSimulationInProduct(page)
      await button('Les mini-jeux').tap()
      await house.locator('[data-mission="sandale"]').tap()
      assert.equal(await house.locator('.game-info a').count(), 0)
      await button('Fermer le panneau').tap()
      for (const id of ['coutelas', 'sandale']) {
        await devAction(page, 'scolo:' + id)
        assert.equal(await devActionDisabled(page, 'scolo:' + id), true)
      }
      await devAction(page, 'scolo:ready')
      assert.equal(await house.getAttribute('data-ready'), 'true')
      await page.locator('.world-back').tap()
      await page.locator('.place-detail-content').getByText(/À louer/).waitFor()
      await page.locator('.enter-depot').tap()
      await house.waitFor()
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.locator('.scolo-house[data-ready="true"]').waitFor()
      await devAction(page, 'scolo:live')
      await page.waitForFunction(count => document.querySelector('.scolo-house')?.dataset.completed === String(count), feed.games.length)
    }
    await page.close()
    const book = await browser.newPage({ httpCredentials, javaScriptEnabled: false, viewport: { width, height } })
    checkPage(book)
    await book.goto(journal)
    assert.equal(await book.locator('.journal-project > a.depot-action').getAttribute('href'), feed.origin + '/?utm_source=macomisyon#jeu')
    if (hidden) assert.doesNotMatch(await book.content(), /digrain/i)
    assert.equal(await book.locator('summary').count(), hidden ? 2 : 3)
    assert.deepEqual(await book.locator('.scoreboard').allTextContents(), stats)
    for (const game of feed.games) {
      const details = book.locator('details').filter({ hasText: game.label })
      await details.locator('summary').focus()
      await book.keyboard.press('Space')
      await details.locator('.game-info').waitFor()
      await checkLinks(details, game)
    }
    assert.equal(await book.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    await book.screenshot({ fullPage: true, path: output + '/carnet-' + width + '.png' })
    await book.close()
  }
  const fallback = await browser.newPage({ httpCredentials })
  checkPage(fallback)
  await fallback.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name.includes('webgl') ? null : original.call(this, name, ...args)
    }
  })
  await fallback.goto(scene, { waitUntil: 'domcontentloaded' })
  await fallback.waitForURL(journal)
  await fallback.locator('.journal-project').waitFor()
  await fallback.close()
  console.log('PASS repli WebGL')
  const offline = await browser.newPage({ httpCredentials })
  await offline.route('**' + endpoint, route => route.fulfill({ status: 502, json: {} }))
  assert.equal((await open(offline)).status(), 502)
  await offline.getByText('Rencontres Scolo indisponibles.').waitFor()
  assert.equal(await offline.locator('.scoreboard, .unlocked').count(), 0)
  await offline.locator('[data-station="sandale"]').click()
  assert.equal(await offline.locator('.game-info a').count(), 0)
  console.log('PASS panne simulée du flux Nuxt')
  assert.deepEqual(errors, [])
} finally { await browser.close() }
