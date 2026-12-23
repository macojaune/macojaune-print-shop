import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { createStudioReader, fetchStudio, publicSpot, studioEnabled, studioOrigin } from '../../server/utils/studio-feed.mjs'

// Simulated ShootAreas responses, no real upstream request.
const origin = 'https://shootareas.example.test'
const spot = {
  slug: 'plage-test', title: 'Plage test', city: 'Deshaies', creditName: 'Macojaune',
  creditUrl: 'https://macojaune.com/series/test', image: 'https://cdn.macojaune.com/pictures/runs/test/detail-1080.webp',
}
const counts = { visits: 12, accounts: 3, reviews: 0, spots: 1 }
const feed = data => async () => Response.json(data)
const absent = async (url, { method }) => new Response(null, { status: method === 'HEAD' ? 200 : 404 })

test('only an explicit setting opens the door', () => {
  for (const value of [true, 'true']) assert.equal(studioEnabled(value), true)
  for (const value of [undefined, null, '', false, 'false', '0', 1, 'oui']) assert.equal(studioEnabled(value), false)
})

test('an invalid origin falls back to the public site', () => {
  assert.equal(studioOrigin(origin), origin)
  for (const value of ['', 'http://localhost:3000', 'https://a:b@example.test', 'https://example.test/x', 'nope']) {
    assert.equal(studioOrigin(value), 'https://shootareas.marvinl.com')
  }
})

test('the live feed is rebuilt from public fields only', async () => {
  const data = await fetchStudio(origin, async (url, options) => {
    assert.equal(url.href, origin + '/api/macomisyon/studio')
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal)
    return Response.json({
      spots: [{ ...spot, latitude: 16.2, longitude: -61.5, address: 'secret', accessNotes: 'secret', createdByClerkId: 'user_1' }],
      counts: { ...counts, emails: ['secret'] },
    })
  })
  assert.deepEqual(Object.keys(data.spots[0]).sort(), ['city', 'creditName', 'creditUrl', 'image', 'photo', 'slug', 'title', 'url'])
  assert.equal(data.spots[0].url, origin + '/lieux/plage-test')
  assert.deepEqual(data.counts, counts)
  assert.doesNotMatch(JSON.stringify(data), /secret|latitude|user_1/)
})

test('one missing counter stays unknown, an invalid one rejects the feed', async () => {
  const partial = await fetchStudio(origin, feed({ spots: [spot], counts: { visits: 4 } }))
  assert.deepEqual(partial.counts, { visits: 4, accounts: null, reviews: null, spots: null })
  for (const bad of [{ visits: -1 }, { visits: '4' }, { visits: 1.5 }]) {
    const data = await fetchStudio(origin, feed({ spots: [spot], counts: bad }))
    assert.equal(data.counts, null)
    assert.notEqual(data.spots[0].slug, spot.slug)
  }
})

test('a spot cannot point to another host, protocol or path', () => {
  for (const change of [
    { image: 'https://evil.test/a.webp' }, { image: 'http://cdn.macojaune.com/a.webp' }, { image: 'https://cdn.macojaune.com/a.svg' },
    { creditUrl: 'javascript:alert(1)' }, { slug: '../admin' }, { slug: 'A' }, { title: '' }, { city: null }, { creditName: 'x'.repeat(81) },
  ]) assert.throws(() => publicSpot({ ...spot, ...change }, origin), JSON.stringify(change))
})

test('without a feed, the snapshot shows real credited spots and no counter', async () => {
  const data = await fetchStudio(origin, absent)
  assert.equal(data.open, true)
  assert.equal(data.counts, null)
  assert.equal(data.spots.length, 6)
  for (const item of data.spots) assert.equal(item.creditName, 'Macojaune')
})

test('a spot withdrawn from ShootAreas loses its print, a network failure does not', async () => {
  const gone = await fetchStudio(origin, async (url, { method }) => new Response(null, {
    status: method === 'HEAD' && !String(url).endsWith('/maison-victoire') ? 200 : 404,
  }))
  assert.equal(gone.spots.length, 5)
  assert.ok(!gone.spots.some(item => item.slug === 'maison-victoire'))
  const offline = await fetchStudio(origin, async () => { throw new Error('offline') })
  assert.equal(offline.spots.length, 6)
})

test('visitors share one read until it expires', async () => {
  let time = 0, calls = 0
  const read = createStudioReader({ now: () => time, freshness: 1000, request: async () => { calls++; return Response.json({ spots: [spot], counts }) } })
  await Promise.all([read(origin), read(origin)])
  time = 999
  await read(origin)
  assert.equal(calls, 1)
  time = 1000
  await read(origin)
  assert.equal(calls, 2)
})

test('client code never names the project behind the closed door', async () => {
  const folders = ['../../app/components/macomisyon/', '../../app/lib/macomisyon/', '../../app/lib/macomisyon/studio/', '../../app/pages/macomisyon/']
  for (const folder of folders) {
    for (const name of await readdir(new URL(folder, import.meta.url))) {
      if (!/\.(?:js|vue)$/.test(name)) continue
      const source = await readFile(new URL(folder + name, import.meta.url), 'utf8')
      assert.doesNotMatch(source, /ShootAreas|shootareas\.marvinl/, name)
    }
  }
})
