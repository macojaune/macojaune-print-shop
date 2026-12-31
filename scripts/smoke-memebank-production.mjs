// Read-only smoke test with Dev tools disabled. The public aggregate is the only
// source of truth, even in a browser with an old "vault open" demo saved.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { expectNoSimulationInProduct } from './lib/macomisyon-dev.mjs'

const url = process.env.DEMO_URL || 'http://127.0.0.1:3000/macomisyon'
const key = 'macomisyon-bank-demo-v1'
const open = { version: 1, counts: { curiosity: 10, newsletter: 32, applications: 20, qualified: 5, admitted: 3 }, completed: ['curiosity', 'newsletter', 'applications'], betaOpen: true }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errors = []
const listen = page => {
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && /hydration|mismatch/i.test(message.text())) errors.push(message.text()) })
}
const seeded = async (options, saved) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', ...options })
  await context.addInitScript(({ key, saved }) => {
    localStorage.setItem('macomisyon-guide-v1', 'seen')
    localStorage.setItem(key, JSON.stringify(saved))
  }, { key, saved })
  const page = await context.newPage()
  listen(page)
  return { context, page }
}
const choose = async (page, id) => {
  await page.getByRole('button', { name: 'Les Komisyon', exact: true }).click()
  await page.locator('.bank-inventory button[data-mission="' + id + '"]').click()
  await page.locator('.depot-goal').waitFor()
}
try {
  for (const options of [
    { viewport: { width: 1440, height: 1000 } },
    { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  ]) {
    const { context, page } = await seeded(options, open)
    const feed = await page.request.get(new URL('/api/macomisyon/bank', url).href)
    assert.equal(feed.status(), 200)
    const { active, status, curiosity } = await feed.json()
    const unlocked = active && curiosity >= 25
    const response = await page.goto(url + '?lieu=bank', { waitUntil: 'domcontentloaded' })
    assert.equal(response.status(), 200)
    if (unlocked) {
      await page.locator('.meme-bank[data-world-error="false"] .world-label').first().waitFor()
      assert.equal(await page.locator('.bank-labels .world-label').count(), 3)
      await choose(page, 'newsletter')
      assert.equal(await page.locator('.bank-over-goal').count(), 0, 'Saved demo quotas must be ignored')
      await page.getByRole('button', { name: 'Fermer le panneau', exact: true }).click()
      await choose(page, 'beta')
      await page.locator('.depot-panel .depot-waiting').filter({ hasText: 'Bêta pas encore ouverte.' }).waitFor()
      await page.getByRole('button', { name: 'Fermer le panneau', exact: true }).click()
      await page.getByRole('button', { name: 'Zoomer dans la banque', exact: true }).click()
      await page.getByRole('button', { name: 'Recentrer la banque', exact: true }).click()
      await page.getByRole('button', { name: 'Retour au monde', exact: true }).click()
      await page.getByRole('button', { name: 'Entrer dans la banque', exact: true }).waitFor()
    } else {
      await page.waitForURL(url)
      assert.equal(await page.locator('.meme-bank').count(), 0)
      assert.equal(await page.locator('button.enter-depot').count(), 0)
    }
    const site = page.getByRole('link', { name: /Visiter Memebank/ })
    assert.equal(await site.getAttribute('href'), 'https://memebank.marvinl.com/?utm_source=macomisyon')
    await page.locator('.bank-curiosity').waitFor()
    const counter = await page.locator('.bank-curiosity').innerText()
    assert.ok(counter.includes(`Curiosité · ${curiosity ?? '—'} / 25 visites`))
    assert.equal(counter.includes('indisponible'), status === 'unavailable')
    assert.doesNotMatch(counter, /simul/i)
    assert.equal(await page.locator('.maco-dev-toggle').count(), 0)
    await expectNoSimulationInProduct(page)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    await page.goto(url + '/sans-carte?lieu=bank&demo=rideau')
    assert.equal(await page.locator('.curiosity p').innerText(), counter)
    assert.equal(await page.locator('.journal-project').count(), Number(unlocked))
    assert.equal(await site.getAttribute('href'), 'https://memebank.marvinl.com/?utm_source=macomisyon')
    await context.close()
    console.log('PASS production build', options.viewport.width, status, counter, unlocked ? 'open' : 'locked')
  }
  assert.deepEqual(errors, [])
  console.log('PASS No JavaScript or hydration errors')
} finally { await browser.close() }
