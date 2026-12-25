import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const site = process.env.SITE_URL || 'http://127.0.0.1:3000'
const map = new URL('/macomisyon', site).href
const journal = map + '/sans-carte'
const api = new URL('/api/macomisyon/record-shop', site).href
const output = process.env.RECORD_SHOP_REVIEW_DIR || '.impeccable/review/disquaire'
const { MACOMISYON_DEV_USER: username, MACOMISYON_DEV_PASSWORD: password } = process.env
const origin = new URL(site).origin
const httpCredentials = origin === 'https://dev.macojaune.com' && username && password ? { origin, username, password } : undefined
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const errors = []
const pageFor = async (width, height, options) => {
  const page = await browser.newPage({ httpCredentials, viewport: { width, height }, hasTouch: width < 700, isMobile: width < 700, reducedMotion: 'reduce', ...options })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (/hydration|mismatch/i.test(message.text())) errors.push(message.text()) })
  page.on('request', request => { if (new URL(request.url()).hostname === 'i.scdn.co') errors.push('Remote artwork exposed') })
  // Keep the automated runs out of the audience statistics.
  await page.route('https://analytics.macojaune.com/api/send', route => route.fulfill({ json: {} }))
  page.setDefaultTimeout(18000)
  return page
}
async function capture(page, name, fullPage = false) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  await page.screenshot({ path: output + '/' + name + '.png', fullPage })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
}
async function checkSubscribers(panel, feed) {
  const { count } = feed.newsletter
  const goal = feed.stages[0].goal
  const label = count === null ? 'Objectif de ' + goal + ' abonnés' : count + ' / ' + goal + ' abonnés'
  assert.ok((await panel.locator('.progress').innerText()).includes(label))
  // The repeated count in the stage list is hidden on small screens.
  assert.ok((await panel.locator('ol li strong').first().textContent()).includes(label))
  const gauge = panel.locator('.depot-gauge span')
  if (count === null) assert.equal(await gauge.count(), 0)
  else assert.equal(await gauge.evaluate(el => el.style.transform), 'scaleX(' + Math.min(count / goal, 1) + ')')
}
async function checkJournal(feed) {
  const page = await pageFor(390, 844, { javaScriptEnabled: false })
  await page.goto(journal)
  assert.doesNotMatch(await page.content(), /stayconnect/i)
  assert.equal(await page.locator('#vinyl h3').innerText(), 'Le disquaire')
  if (feed.open) {
    await page.locator('#vinyl a').click()
    await page.waitForURL(journal + '?lieu=disquaire')
    await page.locator('#shop-newsletter').waitFor()
    assert.equal(await page.locator('#shop-newsletter').getAttribute('href'), feed.project.url)
    assert.equal(await page.locator('.journal-project ul a').count(), feed.releases.length)
    assert.equal(await page.locator('.journal-project ol li').count(), feed.stages.length)
    await checkSubscribers(page.locator('.journal-project'), feed)
    assert.equal(await page.locator('.journal-project ol a, .journal-project ol button, canvas').count(), 0)
    await capture(page, 'carnet-sans-js', true)
    await page.locator('.return').click()
    await page.waitForURL(journal + '#vinyl')
  } else assert.equal(await page.locator('#vinyl a').count(), 0)
  await page.close()
}

async function checkRoom(feed, width, height) {
  const page = await pageFor(width, height)
  const covers = [], sheets = []
  page.on('response', r => { if (r.url().startsWith(api + '/atlas/')) sheets.push(r.status()) })
  page.on('response', r => { if (r.url().startsWith(api + '/cover/')) covers.push(r.status()) })
  await page.goto(map)
  await page.getByRole('button', { name: 'Explorer la carte', exact: true }).click()
  await page.locator('[data-jarry-canvas]').waitFor()
  await capture(page, 'carte-' + width)
  // Pan the shop near the centre before zooming. Keep the actual map buttons
  // and camera projection so the ten-step view is repeatable.
  const canvas = await page.locator('[data-jarry-canvas]').boundingBox()
  const pin = page.locator('[data-project="disquaire"]')
  const pos = () => pin.evaluate(node => {
    const rect = node.getBoundingClientRect()
    return [rect.x + rect.width / 2, rect.bottom + 28]
  })
  const cx = canvas.x + canvas.width / 2, cy = canvas.y + canvas.height / 2
  async function centre() {
    const [x, y] = await pos()
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(2 * cx - x, 2 * cy - y, { steps: 16 })
    await page.mouse.up()
    await page.waitForTimeout(200)
  }
  await centre()
  for (let i = 1; i <= 10; i++) {
    await page.getByRole('button', { name: 'Zoomer', exact: true }).click()
    if (i === 5 || i === 9) await centre()
    if ([6, 10].includes(i)) await capture(page, 'zoom-' + i + '-' + width)
  }
  await pin.waitFor()
  const marker = await pin.boundingBox()
  assert.ok(marker && marker.x > 0 && marker.y > canvas.y)
  const px = marker.x + marker.width / 2, py = marker.y + marker.height + 28 + (width > 700 ? 75 : 22)
  assert.ok(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.hasAttribute('data-jarry-canvas'), [px, py]))
  if (width < 700) await page.touchscreen.tap(px, py)
  else await page.mouse.click(px, py)
  await page.locator('#place-detail-title:focus').waitFor()
  assert.equal(await page.locator('#place-detail-title').innerText(), 'Le disquaire')
  await page.keyboard.press('Escape')
  await page.locator('#project-access').click()
  await page.locator('.place-row').filter({ hasText: 'Le disquaire' }).click()
  await page.locator('#place-detail-title:focus').waitFor()
  await capture(page, 'disquaire-' + width)
  assert.doesNotMatch(await page.locator('main').innerText(), /stayconnect/i)
  assert.equal(covers.length + sheets.length, 0)
  if (!feed.open) {
    assert.equal(await page.locator('.enter-depot').count(), 0)
    await page.close()
    return
  }
  const sheet = feed.atlas && page.waitForResponse(r => r.url().startsWith(api + '/atlas/'))
  await page.locator('.enter-depot').click()
  await page.locator('.record-shop:not([inert]) #shop-newsletter').waitFor()
  assert.equal(await page.locator('#shop-newsletter').getAttribute('href'), feed.project.url)
  assert.equal(await page.locator('audio,video').count(), 0)
  if (sheet) assert.equal(await (await sheet).finished(), null)
  await capture(page, 'boutique-' + width)
  assert.equal(covers.length, 0)
  assert.deepEqual(sheets, feed.atlas ? [200] : [])
  const signup = await page.locator('#shop-newsletter').boundingBox()
  assert.ok(signup.y + signup.height <= height, 'The call to action is in view')
  const shop = page.locator('.record-shop')
  const scene = page.locator('.shop-scene canvas')
  const home = page.locator('.back-shop')
  const action = shop.locator('button.record-action')
  const release = shop.locator('a.release')
  const next = shop.locator('[aria-label="Pochette suivante"]')
  const title = shop.locator('.credit strong')
  const waitForView = view => page.locator('.record-shop[data-view="' + view + '"]').waitFor()
  await waitForView('shop')
  if (feed.releases.length) {
    const first = feed.releases[0].cover
    const cover = first && page.waitForResponse(r => r.url() === origin + first)
    // Hit the first jacket directly with a finger. Exercise the cashier too.
    if (width === 390) {
      const box = await scene.boundingBox()
      await page.touchscreen.tap(box.x + 42, box.y + box.height * .74)
    } else await action.press('Enter')
    await waitForView('bin')
    assert.equal(await title.innerText(), feed.releases[0].title)
    assert.equal(await shop.locator('.credit time').getAttribute('datetime'), feed.releases[0].date)
    assert.ok((await release.getAttribute('href')).startsWith(feed.releases[0].url))
    if (cover) assert.equal(await (await cover).finished(), null)
    await capture(page, 'bac-' + width)
    assert.ok(covers.length <= 3 && covers.every(status => status === 200))
    console.log({ width, sheets, covers, view: await shop.getAttribute('data-view') })
    if (feed.releases.length > 1) {
      await next.focus()
      await page.keyboard.press('ArrowRight')
      assert.equal(await title.innerText(), feed.releases[1].title)
      await page.keyboard.press('ArrowLeft')
      assert.equal(await title.innerText(), feed.releases[0].title)
      const area = await scene.boundingBox()
      const midX = area.x + area.width / 2, midY = area.y + area.height * .55
      if (width < 700) {
        const session = await page.context().newCDPSession(page)
        const touch = (type, x) => session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: midY }] : [] })
        await touch('touchStart', midX + 65)
        for (let n = 6; n >= -6; n--) await touch('touchMove', midX + n * 10)
        await touch('touchEnd')
      } else {
        await page.mouse.move(midX + 90, midY)
        await page.mouse.down()
        await page.mouse.move(midX - 90, midY, { steps: 12 })
        await page.mouse.up()
      }
      assert.equal(await title.innerText(), feed.releases[1].title)
    }
    await action.press('Enter')
    await waitForView('deck')
    await shop.locator('a.release:focus').waitFor()
    await capture(page, 'platine-' + width)
    await action.click()
    await waitForView('bin')
    await home.click()
    await waitForView('shop')
  }
  if (width === 390) {
    const box = await scene.boundingBox()
    await page.touchscreen.tap(box.x + 134, box.y + box.height * .29)
  } else await page.getByRole('button', { name: 'Les étapes' }).click()
  await waitForView('counter')
  await page.locator('#shop-stages:focus').waitFor()
  assert.equal(await shop.locator('ol li').count(), feed.stages.length)
  await checkSubscribers(shop, feed)
  assert.equal(await shop.locator('ol li :is(a,button)').count(), 0)
  assert.equal(await page.locator('#shop-newsletter').getAttribute('href'), feed.project.url)
  await capture(page, 'comptoir-' + width)
  await page.keyboard.press('Escape')
  await page.locator('.depot-project-button:focus').waitFor()
  if (width === 390 && feed.releases.length) {
    await page.setViewportSize({ width: height, height: width })
    await capture(page, 'paysage-' + height)
    for (const selector of ['#shop-newsletter', '.record-action']) {
      const button = await page.locator(selector).boundingBox()
      const room = await shop.boundingBox()
      assert.ok(button.y + button.height <= room.y + room.height, 'Landscape actions are in view')
    }
    await page.setViewportSize({ width, height })
  }
  await page.locator('.world-back').click()
  await page.locator('.enter-depot:focus').waitFor()
  assert.equal(await page.locator('.shop-scene canvas').count(), 0)
  assert.equal(await page.locator('#place-detail-title').innerText(), 'Le disquaire')
  await page.close()
}

try {
  const probe = await pageFor(390, 844)
  const response = await probe.request.get(api)
  assert.equal(response.status(), 200)
  const feed = await response.json()
  assert.deepEqual(await (await probe.request.get(api + '?door=1')).json(), { open: feed.open })
  assert.equal((await probe.request.get(api + '/cover/inconnue')).status(), 404)
  assert.equal((await probe.request.get(api + '/atlas/' + '0'.repeat(64))).status(), 404)
  if (!feed.open) assert.deepEqual(feed, { open: false })
  await probe.close()
  await checkJournal(feed)
  for (const [width, height] of [[390, 844], [1440, 900], [320, 640]]) await checkRoom(feed, width, height)
  assert.deepEqual(errors, [])
  console.log('PASS', { open: feed.open, releases: feed.releases?.length, newsletter: feed.newsletter?.count })
} finally { await browser.close() }
