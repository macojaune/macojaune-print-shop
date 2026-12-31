import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { devAction } from './lib/macomisyon-dev.mjs'
import { mkdir } from 'node:fs/promises'

const map = process.env.DEMO_URL || 'http://127.0.0.1:3000/macomisyon'
const url = map + '/sans-carte'
const bankSite = 'https://memebank.marvinl.com/?utm_source=macomisyon'
const depotLink = new URL(process.env.NUXT_PUBLIC_QUILIVREOU_ORIGIN || 'https://quilivreou.fr')
if (!depotLink.searchParams.has('utm_source')) depotLink.searchParams.set('utm_source', 'macomisyon')
const output = process.env.JOURNAL_REVIEW_DIR || '.impeccable/review/journal'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errors = []
const pageFor = async (width, height, javaScriptEnabled) => {
  const page = await browser.newPage({ viewport: { width, height }, javaScriptEnabled, reducedMotion: 'reduce', hasTouch: width < 1000 })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', entry => { if (/hydration|mismatch/i.test(entry.text())) errors.push(entry.text()) })
  page.setDefaultTimeout(15000)
  return page
}
async function check(page, name) {
  await page.locator('.journal').waitFor()
  assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /noindex/)
  assert.equal(await page.locator('canvas, .maco-dev').count(), 0)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
  assert.deepEqual(await page.locator('main :is(a,summary)').evaluateAll(els => els.filter(el => el.getBoundingClientRect().height < 44).map(el => el.innerText)), [])
  assert.deepEqual(await page.locator('.paper p,.leaf:first-child p').evaluateAll(els => els.filter(el => !el.closest('.depot-status') && getComputedStyle(el).color !== 'rgb(26, 48, 42)').map(el => el.innerText)), [])
  await page.screenshot({ fullPage: true, path: output + '/' + name + '.png' })
}
async function tabTo(page, selector) {
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    if (await page.locator(selector + ':focus-visible').count()) return
  }
  assert.fail('Cible clavier introuvable ' + selector)
}
async function readBank(page) {
  const response = await page.request.get(new URL('/api/macomisyon/bank', map).href)
  assert.equal(response.status(), 200)
  const feed = await response.json()
  assert.deepEqual(Object.keys(feed).sort(), ['active', 'curiosity', 'status'])
  assert.ok(feed.active ? ['ready', 'unavailable'].includes(feed.status) : feed.status === 'disabled')
  return feed
}
function checkCounter(text, feed) {
  if (!feed.active) return assert.match(text, /Curiosité · (0 \/ 10 visites simulées|— \/ 25 visites · Campagne inactive)/)
  assert.ok(text.includes(`Curiosité · ${feed.curiosity ?? '—'} / 25 visites`))
  assert.equal(text.includes('indisponible'), feed.status === 'unavailable')
  assert.doesNotMatch(text, /visites simulées/)
}
try {
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [768, 1024], [1440, 900]]) {
    const page = await pageFor(width, height, false)
    await page.goto(map)
    await tabTo(page, '.journal-access')
    await page.keyboard.press('Enter')
    await page.waitForURL(url)
    assert.equal(await page.locator('.leaf li').count(), 10)
    assert.doesNotMatch(await page.locator('main').innerHTML(), /quilivreou|scolo|shootareas|omasla|kokolo|zikak/i)
    assert.equal(await page.locator('#volcano a').getAttribute('href'), 'https://maggma.studio/?utm_source=macomisyon')
    assert.equal(await page.locator('#billboard h3').innerText(), 'Slop ou Pwòp')
    assert.match(await page.locator('#billboard p').innerText(), /l’IA.*Pwòp.*Slop/)
    const game = page.locator('#billboard a')
    assert.equal(await game.getAttribute('href'), 'https://slop.marvinl.com/?utm_source=macomisyon')
    assert.equal(await game.getAttribute('target'), '_blank')
    assert.match(await game.getAttribute('rel'), /noopener/)
    await check(page, width + '-lieux')
    await tabTo(page, '#billboard a')
    await page.goto(url)
    await tabTo(page, 'a[href$="lieu=depot-q"]')
    await page.keyboard.press('Enter')
    await page.waitForURL(url + '?lieu=depot-q')
    assert.equal(await page.locator('.journal-project a.depot-action').getAttribute('href'), depotLink.href)
    await tabTo(page, 'summary')
    await page.keyboard.press('Space')
    await page.locator('details[open] p').first().waitFor()
    const depot = await (await page.request.get(new URL('/api/macomisyon/depot-q', map).href)).json()
    assert.equal(await page.locator('summary').count(), depot.active ? 3 : 4)
    if (depot.active) {
      for (const [i, id] of ['inscrits', 'boutiques', 'retours'].entries()) {
        assert.equal(await page.locator('.meter b').nth(i).innerText(), depot.counts[id] + ' / ' + depot.goals[id])
      }
    } else assert.match(await page.locator('main').innerText(), /compteurs simulés/)
    await check(page, width + '-depot')
    await page.locator('.return').click()
    await page.locator('a[href$="lieu=maison"]').click()
    await check(page, width + '-maison')
    const feed = await page.request.get(new URL('/api/macomisyon/house', map).href)
    if (feed.ok()) {
      const completed = new Set((await feed.json()).games.map(item => item.id))
      assert.equal(await page.locator('[data-state=completed]').count(), completed.size)
      assert.equal(await page.locator('summary').count(), completed.has('digrain') ? 3 : 2)
      if (!completed.has('digrain')) assert.doesNotMatch(await page.content(), /digrain/i)
    } else {
      assert.match(await page.locator('main').innerText(), /Rencontres Scolo indisponibles/i)
      assert.equal(await page.locator('.depot-repair-count').count(), 0)
    }
    await page.locator('.return').click()
    const bank = await readBank(page)
    const unlocked = bank.active && bank.curiosity >= 25
    checkCounter(await page.locator('#bank').innerText(), bank)
    assert.equal(await page.locator('#bank a[href$="lieu=bank"]').count(), Number(unlocked))
    assert.equal(await page.locator('#bank a[target="_blank"]').getAttribute('href'), bankSite)
    for (const suffix of ['', '&demo=rideau']) {
      await page.goto(url + '?lieu=bank' + suffix)
      checkCounter(await page.locator('.curiosity').innerText(), bank)
      assert.doesNotMatch(await page.content(), /Voir le hall simulé/i)
      if (unlocked) {
        assert.match(await page.locator('.journal-project').innerText(), /memebank/i)
        assert.equal(await page.locator('.journal-project a.depot-action').getAttribute('href'), 'https://memebank.marvinl.com/?utm_source=macomisyon')
      } else {
        assert.equal(await page.getByRole('link', { name: /Visiter Memebank/ }).getAttribute('href'), bankSite)
        assert.match(await page.locator('main').innerText(), /Va d’abord voir le site, puis reviens ici/)
        assert.equal(await page.locator('.journal-project, summary').count(), 0)
      }
    }
    await check(page, width + '-banque')
    console.log('PASS sans JS', width, 'dépôt actif', depot.active, 'rencontres HTTP', feed.status())
    await page.close()
  }
  const fallback = await pageFor(390, 844, true)
  const disableWebGL = () => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return /webgl/i.test(type) ? null : original.call(this, type, ...args)
    }
  }
  await fallback.addInitScript(disableWebGL)
  for (const [from, to] of [['', ''], ['?lieu=depot-q', '?lieu=depot-q'], ['?lieu=scolo', '?lieu=maison']]) {
    await fallback.goto(map + from, { waitUntil: 'domcontentloaded' })
    await fallback.waitForURL(url + to)
    await check(fallback, 'sans-webgl' + (to.split('=')[1] || '-lieux'))
  }
  console.log('PASS bascule WebGL')
  await fallback.close()

  // The exterior still renders when only the next canvas fails.
  const inside = await pageFor(1024, 800, true)
  await inside.addInitScript(() => {
    localStorage.setItem('macomisyon-guide-v1', 'seen')
    localStorage.setItem('macomisyon-bank-demo-v1', JSON.stringify({
      version: 1, counts: { curiosity: 10, newsletter: 32, applications: 20, qualified: 5, admitted: 3 }, betaOpen: true,
    }))
  })
  const bank = await readBank(inside)
  for (const [name, slug] of [['La banque', 'bank'], ['Le hangar', 'depot-q'], ['La maison aux cartons', 'maison']]) {
    await inside.goto(map, { waitUntil: 'domcontentloaded' })
    await inside.locator('.map-tools button:enabled').first().waitFor()
    await inside.evaluate(disableWebGL)
    await inside.getByRole('button', { name: 'Les lieux', exact: true }).click()
    await inside.locator('.place-row').filter({ hasText: name }).click()
    if (slug === 'bank') {
      const demo = !bank.active && await inside.locator('.maco-dev-toggle').count() === 1
      if (!demo && !(bank.active && bank.curiosity >= 25)) {
        await inside.locator('.bank-curiosity').filter({ hasText: 'Curiosité' }).waitFor()
        checkCounter(await inside.locator('.bank-curiosity').innerText(), bank)
        assert.equal(await inside.locator('button.enter-depot').count(), 0)
        await inside.goto(url + '?lieu=bank&demo=rideau')
        checkCounter(await inside.locator('.curiosity').innerText(), bank)
        assert.equal(await inside.getByRole('link', { name: /Visiter Memebank/ }).getAttribute('href'), bankSite)
        assert.equal(await inside.locator('.journal-project').count(), 0)
        console.log('PASS sauvegarde locale ouverte ignorée sur la carte et dans le carnet')
        continue
      }
    }
    await inside.locator('button.enter-depot').click()
    await inside.waitForURL(url + '?lieu=' + slug)
    await inside.locator('.journal-project').waitFor()
    if (slug === 'depot-q') assert.equal(await inside.locator('.journal-project a.depot-action').getAttribute('href'), depotLink.href)
    if (slug === 'bank') assert.equal(await inside.locator('.meter b').first().innerText(), bank.active ? '0 / 8' : '32 / 8')
    console.log('PASS panne WebGL intérieure', name)
  }
  await inside.close()

  const page = await pageFor(1366, 850, true)
  await page.goto(map, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Explorer la carte', exact: true }).click()
  await page.locator('.map-tools button:enabled').first().waitFor()
  await page.screenshot({ path: output + '/carte-3d.png' })
  for (const [name, selector] of [['Le hangar', '.depot-q'], ['La maison aux cartons', '.scolo-house']]) {
    await page.getByRole('button', { name: 'Les lieux', exact: true }).click()
    await page.locator('.place-row').filter({ hasText: name }).click()
    await page.locator('button.enter-depot').click()
    await page.locator(selector + ' canvas').first().waitFor()
    await page.locator(selector + ' .depot-dock-actions button').first().click()
    await page.locator('.depot-inventory button').first().click()
    await page.locator('.depot-panel-content h2').waitFor()
    await page.locator('.world-back').click()
    await page.locator('.place-detail').waitFor()
  }
  await page.locator('.journal-link').click()
  await check(page, 'bureau-js')
  await page.close()

  // A short viewport forces scrolling to the last mission and back to the list.
  const phone = await pageFor(320, 568, true)
  await phone.goto(map, { waitUntil: 'domcontentloaded' })
  await phone.getByRole('button', { name: 'Explorer la carte', exact: true }).tap()
  await phone.locator('.map-tools button:enabled').first().waitFor()
  for (const [name, selector] of [['Le hangar', '.depot-q'], ['La maison aux cartons', '.scolo-house'], ['La banque', '.meme-bank']]) {
    await phone.getByRole('button', { name: 'Les lieux', exact: true }).tap()
    await phone.locator('.place-row').filter({ hasText: name }).tap()
    if (selector === '.meme-bank') {
      if (!bank.active && await phone.locator('.maco-dev-toggle').count()) await devAction(phone, 'memebank:open')
      else if (!bank.active || bank.curiosity < 25) continue
    }
    await phone.locator('button.enter-depot').tap()
    const room = phone.locator(selector)
    await room.locator('canvas').first().waitFor()
    if (selector === '.meme-bank') {
      assert.match(await room.locator('.depot-status').innerText(), /Étapes simulées/)
      await room.locator('.bank-labels button').first().waitFor()
      assert.equal(await room.locator('.bank-labels button').evaluateAll(buttons => buttons.length === 3 && buttons.every(button => {
        const rect = button.getBoundingClientRect()
        return button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))
      })), true)
    }
    if (selector === '.depot-q') {
      const feed = await phone.request.get(new URL('/api/macomisyon/depot-q', map).href)
      assert.equal(/compteurs simulés/.test(await room.locator('.depot-status').innerText()), !(await feed.json()).active)
      await room.locator('.depot-project-button').tap()
      assert.equal(await room.locator('a.depot-action').getAttribute('href'), depotLink.href)
      await room.locator('.depot-panel-bar button').tap()
      await room.locator('.depot-panel').waitFor({ state: 'detached' })
    }
    await room.locator('.depot-dock-actions button').first().tap()
    await room.locator('.depot-inventory button').last().tap()
    const back = room.getByRole('button', { name: selector === '.scolo-house' ? 'Tous les mini-jeux' : 'Toutes les Komisyon' })
    await back.waitFor()
    const content = room.locator('.depot-panel-content')
    assert.equal(await content.evaluate(el => el.scrollTop), 0, name + ' · mission')
    await back.tap()
    await room.locator('.depot-inventory').waitFor()
    assert.equal(await content.evaluate(el => el.scrollTop), 0, name + ' · inventaire')
    await room.locator('.depot-panel-bar button').tap()
    await phone.locator('.world-back').tap()
    await phone.locator('.place-detail').waitFor()
    console.log('PASS 320 px · panneaux tactiles', name)
  }
  assert.deepEqual(errors, [])
  console.log('PASS carte 3D, dépôt, maison, retour, pied de carte et hydratation')
} finally { await browser.close() }
