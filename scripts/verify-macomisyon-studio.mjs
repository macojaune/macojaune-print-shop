import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { devAction, expectNoSimulationInProduct } from './lib/macomisyon-dev.mjs'

const site = process.env.SITE_URL || 'http://127.0.0.1:3000'
const at = path => new URL(path, site).href
const projectLink = href => {
  const url = new URL(href)
  if (!url.searchParams.has('utm_source')) url.searchParams.set('utm_source', 'macomisyon')
  return url.href
}
const scene = at('/macomisyon?lieu=studio')
const journal = at('/macomisyon/sans-carte?lieu=studio')
const { MACOMISYON_DEV_USER: username, MACOMISYON_DEV_PASSWORD: password } = process.env
const origin = new URL(site).origin
const httpCredentials = origin === 'https://dev.macojaune.com' && username && password ? { origin, username, password } : undefined
const output = process.env.STUDIO_REVIEW_DIR || '/tmp/macomisyon-studio'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errors = []
async function pageFor(width, height, options = {}) {
  const mobile = width < 700
  const page = await browser.newPage({ httpCredentials, viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, ...options })
  page.setDefaultTimeout(60000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (/hydration|mismatch/i.test(message.text())) errors.push(message.text()) })
  return page
}
const noOverflow = async page => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
const settled = page => page.waitForTimeout(2100)

try {
  const probe = await pageFor(390, 844)
  const response = await probe.request.get(at('/api/macomisyon/studio'))
  assert.equal(response.status(), 200)
  const feed = await response.json()

  if (!feed.open) {
    assert.deepEqual(feed, { open: false })
    assert.equal((await probe.request.get(at('/api/macomisyon/studio/photo/maison-victoire'))).status(), 404)
    const seen = []
    probe.on('response', async item => {
      if (new URL(item.url()).origin === origin && /javascript|json|html/.test(item.headers()['content-type'] || '')) seen.push([item.url(), await item.text().catch(() => '')])
    })
    await probe.goto(scene)
    await probe.locator('.project-dock').getByText('La porte est encore fermée').waitFor()
    assert.equal(new URL(probe.url()).search, '')
    assert.equal(await probe.locator('.studio-house, .enter-depot').count(), 0)
    await probe.locator('.closed-place').waitFor()
    await probe.waitForLoadState('networkidle')
    await probe.screenshot({ path: output + '/ferme-390.png' })
    for (const [url, body] of seen) assert.doesNotMatch(body, /ShootAreas|shootareas\.marvinl/, url)
    await probe.goto(journal)
    assert.equal(await probe.locator('.leaf li').count(), 10)
    assert.doesNotMatch(await probe.content(), /ShootAreas|shootareas\.marvinl/)
    assert.match(await probe.locator('#camera').innerText(), /encore fermée/)
    assert.equal(await probe.locator('#camera a').count(), 0)
    console.log('PASS porte fermée,', seen.length, 'réponses contrôlées')
  } else {
    const known = new Map(feed.photos.map(photo => [photo.title.toLowerCase(), photo]))
    const more = await probe.request.get(at(`/api/macomisyon/studio/photos?seed=${feed.seed}&offset=${feed.photos.length}`))
    assert.equal((await more.json()).photos.length, 12)
    assert.equal((await probe.request.get(at('/api/macomisyon/studio/photos?seed=x&offset=-1'))).status(), 400)
    for (const { photo: path } of feed.photos) {
      const photo = await probe.request.get(at(path))
      assert.equal(photo.status(), 200)
      assert.match(photo.headers()['content-type'], /^image\//)
    }
    assert.equal((await probe.request.get(at('/api/macomisyon/studio/photo/inconnu'))).status(), 404)

    for (const [width, height] of [[390, 844], [320, 568], [1440, 900]]) {
      const reduced = width === 320
      const page = await pageFor(width, height, { reducedMotion: reduced ? 'reduce' : 'no-preference' })
      page.on('response', async item => {
        if (!/\/api\/macomisyon\/studio(?:\/photos\?|$)/.test(item.url())) return
        for (const photo of (await item.json().catch(() => ({}))).photos ?? []) known.set(photo.title.toLowerCase(), photo)
      })
      await page.goto(scene)
      const house = page.locator('.studio-house')
      const button = name => house.getByRole('button', { name, exact: true })
      const title = house.locator('#studio-panel-title')
      await house.locator('.studio-marker').first().waitFor()
      await settled(page)
      const markers = house.locator('.studio-marker')
      assert.equal(await markers.count(), feed.stages.length + 1)
      const boxes = await markers.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
      for (const [i, a] of boxes.entries()) {
        assert.ok(a.width >= 44 && a.height >= 44 && a.left >= 0 && a.right <= width, 'repère hors écran')
        for (const b of boxes.slice(i + 1)) assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, 'repères superposés')
      }
      for (const box of await house.locator('.depot-dock button').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))) {
        assert.ok(box.height >= 44 && box.left >= 0 && box.right <= width && box.bottom <= height, 'commande hors écran')
      }
      await noOverflow(page)
      await expectNoSimulationInProduct(page)
      await page.screenshot({ path: `${output}/studio-${width}.png` })

      // The main gesture, with the button then on the camera itself.
      const before = await house.locator('.latest').innerText()
      if (width === 1440) { await button('Prendre une photo').focus(); await page.keyboard.press('Enter') } else await button('Prendre une photo').tap()
      if (reduced) assert.equal(await house.locator('.flash').isVisible(), false)
      assert.equal(await house.getAttribute('data-shots'), '1')
      assert.notEqual(await house.locator('.latest').innerText(), before)
      await settled(page)
      for (let shot = 2; shot <= 9; shot++) { await button('Prendre une photo').click(); await page.waitForTimeout(1000) }
      await settled(page)
      await page.screenshot({ path: `${output}/tirages-${width}.png` })

      await house.locator('.latest').click()
      const name = await title.innerText()
      const spot = known.get(name.toLowerCase())
      assert.ok(spot, name)
      assert.equal(await house.locator('.studio-spot > a').getAttribute('href'), projectLink(spot.url))
      if (spot.creditUrl) assert.equal(await house.locator('figcaption a').getAttribute('href'), spot.creditUrl)
      assert.match(await house.locator('figcaption').innerText(), new RegExp(spot.creditName))
      await page.waitForFunction(() => document.querySelector('.studio-spot img')?.naturalWidth > 0)
      await page.waitForTimeout(300)
      await page.screenshot({ path: `${output}/tirage-${width}.png` })
      await house.getByRole('button', { name: 'Toutes les photos du fil' }).click()
      assert.equal(await house.locator('.depot-inventory button').count(), 6)
      await page.keyboard.press('Escape')
      assert.equal(await house.locator('.depot-panel').count(), 0)
      assert.ok(await house.locator('.latest').evaluate(node => document.activeElement === node), 'focus perdu')

      await button('Le projet').click()
      assert.match(await house.locator('.depot-panel').innerText(), /shootareas/i)
      assert.equal(await house.locator('.depot-panel .depot-action').getAttribute('href'), projectLink(feed.project.url))
      await page.screenshot({ path: `${output}/projet-${width}.png` })
      await page.keyboard.press('Escape')

      await house.locator('#studio-stages').click()
      assert.equal(await house.locator('[data-stage]').count(), feed.stages.length)
      await page.screenshot({ path: `${output}/etapes-${width}.png` })
      for (const stage of feed.stages) {
        await house.locator(`[data-stage="${stage.id}"]`).click()
        assert.equal((await title.innerText()).toLowerCase(), stage.title.toLowerCase())
        assert.equal(await house.locator('.studio-stage > a').getAttribute('href'), projectLink(stage.url))
        if (!feed.counts) assert.match(await house.locator('.studio-stage').innerText(), /À faire[\s\S]*pas encore branché/i)
        await page.waitForTimeout(250)
        await page.screenshot({ path: `${output}/etape-${stage.id}-${width}.png` })
        await house.getByRole('button', { name: 'Toutes les étapes' }).click()
      }
      await page.keyboard.press('Escape')

      if (await page.locator('.maco-dev-toggle').count()) {
        await devAction(page, 'studio:reviews')
        assert.equal(await house.getAttribute('data-completed'), '1')
        await devAction(page, 'studio:ready')
        assert.equal(await house.getAttribute('data-ready'), 'true')
        assert.equal(await house.locator('.studio-marker.done').count(), feed.stages.length)
        await page.waitForTimeout(700)
        await page.screenshot({ path: `${output}/complet-${width}.png` })
        await house.locator('#studio-stages').click()
        await house.getByText('Simulation locale').waitFor()
        await page.keyboard.press('Escape')
        await devAction(page, 'studio:live')
        assert.equal(await house.getAttribute('data-ready'), 'false')
      }
      await page.locator('.world-back').click()
      await page.locator('.place-detail-content').getByText(/un flash vient de partir/).waitFor()
      assert.doesNotMatch(await page.locator('.maco-game').innerText(), /shootareas/i)
      await page.locator('.enter-depot').click()
      await house.waitFor()
      console.log('PASS studio', width)
      await page.close()

      const book = await pageFor(width, height, { javaScriptEnabled: false })
      await book.goto(at('/macomisyon/sans-carte'))
      assert.doesNotMatch(await book.content(), /ShootAreas|shootareas\.marvinl/)
      await book.locator('#camera a').click()
      await book.waitForURL(journal)
      assert.match(await book.locator('main').innerText(), /shootareas/i)
      assert.equal(await book.locator('.journal-project > a.depot-action').getAttribute('href'), projectLink(feed.project.url))
      assert.deepEqual(await book.locator('.studio-stage > a').evaluateAll(links => links.map(link => link.href)), feed.stages.map(stage => projectLink(stage.url)))
      assert.equal(await book.locator('summary').count(), feed.stages.length)
      await book.locator('summary').first().focus()
      await book.keyboard.press('Space')
      await book.locator('.studio-stage').first().waitFor()
      assert.equal(await book.locator('.studio-spot').count(), 6)
      await noOverflow(book)
      await book.locator('.studio-spot').last().scrollIntoViewIfNeeded()
      await book.waitForTimeout(1500)
      await book.screenshot({ fullPage: true, path: `${output}/carnet-${width}.png` })
      console.log('PASS carnet', width)
      await book.close()
    }

    const fallback = await pageFor(390, 844)
    await fallback.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (name, ...args) { return name.includes('webgl') ? null : original.call(this, name, ...args) }
    })
    await fallback.goto(scene)
    await fallback.waitForURL(journal)
    console.log('PASS repli sans WebGL')
  }
  assert.deepEqual(errors, [])
  console.log('Captures :', output)
} finally {
  await browser.close()
}
