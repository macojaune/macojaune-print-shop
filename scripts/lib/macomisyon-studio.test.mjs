import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { createStudioReader, drawPhotos, fetchStudio, publicPhoto, studioEnabled, studioOrigin } from '../../server/utils/studio-feed.mjs'

// Simulated ShootAreas responses, no real upstream request.
const origin = 'https://shootareas.example.test'
const photo = {
  id: 'spot-1', slug: 'plage-test', title: 'Plage test', city: 'Deshaies', creditName: 'Macojaune',
  creditUrl: 'https://macojaune.com/series/test', image: 'https://cdn.macojaune.com/pictures/runs/test/detail-1080.webp',
}
const counts = { accounts: 3, reviews: 0, spots: 1 }
const feed = data => async () => Response.json({ nextOffset: null, ...data })
const absent = async () => new Response(null, { status: 404 })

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
    assert.equal(url.href, origin + '/api/macomisyon/studio?offset=0&limit=48')
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal)
    return Response.json({
      photos: [{ ...photo, latitude: 16.2, longitude: -61.5, address: 'secret', accessNotes: 'secret', createdByClerkId: 'user_1' }],
      nextOffset: null, counts: { ...counts, emails: ['secret'] },
    })
  })
  assert.deepEqual(Object.keys(data.photos[0]).sort(), ['city', 'creditName', 'creditUrl', 'id', 'image', 'photo', 'slug', 'title', 'url'])
  assert.equal(data.photos[0].url, origin + '/lieux/plage-test')
  assert.deepEqual(data.counts, counts)
  assert.deepEqual(data.stages.map(stage => stage.id), ['accounts', 'reviews', 'spots'])
  assert.doesNotMatch(JSON.stringify(data), /secret|latitude|user_1/)
})

test('every page is read, and a looping or failing one falls back to the snapshot', async () => {
  const pages = next => async url => {
    const offset = Number(url.searchParams.get('offset'))
    return Response.json({ photos: [{ ...photo, id: 'spot-' + offset }], nextOffset: next(offset), counts })
  }
  const all = await fetchStudio(origin, pages(offset => offset < 96 ? offset + 48 : null))
  assert.deepEqual(all.photos.map(item => item.id), ['spot-0', 'spot-48', 'spot-96'])
  const loop = await fetchStudio(origin, async url => url.pathname === '/spots' ? new Response(null, { status: 500 }) : pages(() => 0)(url))
  assert.equal(loop.photos.length, 35)
  assert.equal(loop.counts, null)
})

test('an odd or missing counter stays unknown, an unusable photo is skipped', async () => {
  const data = await fetchStudio(origin, feed({ photos: [photo, { ...photo, id: 'spot-2', image: 'https://evil.test/a.webp' }], counts: { accounts: 4, reviews: -1, spots: '9' } }))
  assert.deepEqual(data.counts, { accounts: 4, reviews: null, spots: null })
  assert.deepEqual(data.photos.map(item => item.id), ['spot-1'])
  assert.equal((await fetchStudio(origin, feed({ photos: [photo] }))).counts, null)
})

test('a photo cannot point to another host, protocol or path', () => {
  for (const change of [
    { image: 'https://evil.test/a.webp' }, { image: 'http://cdn.macojaune.com/a.webp' }, { image: 'https://cdn.macojaune.com/a.svg' },
    { image: 'https://cdn.macojaune.com.evil.test/a.webp' }, { id: '../1' }, { id: undefined },
    { creditUrl: 'javascript:alert(1)' }, { slug: '../admin' }, { slug: 'A' }, { title: '' }, { city: null }, { creditName: 'x'.repeat(81) },
  ]) assert.throws(() => publicPhoto({ ...photo, ...change }, origin), JSON.stringify(change))
})

test('without a feed, the snapshot shows real credited spots and no counter', async () => {
  const data = await fetchStudio(origin, absent)
  assert.equal(data.open, true)
  assert.equal(data.counts, null)
  assert.equal(data.photos.length, 35)
  assert.equal(new Set(data.photos.map(item => item.id)).size, 35)
  for (const item of data.photos) assert.equal(item.creditName, 'Macojaune')
})

test('a spot withdrawn from the public list loses its photo, a network failure does not', async () => {
  const list = async url => url.pathname === '/spots'
    ? new Response('<a href="/lieux/maison-victoire">Maison</a><a href="/lieux/allee-dumanoir">Allée</a>') : new Response(null, { status: 404 })
  assert.deepEqual((await fetchStudio(origin, list)).photos.map(item => item.slug), ['maison-victoire', 'allee-dumanoir'])
  assert.equal((await fetchStudio(origin, async () => { throw new Error('offline') })).photos.length, 35)
})

test('the draw is endless, repeatable, shows everything once per round and hides original addresses', () => {
  const list = Array.from({ length: 35 }, (_, index) => ({ id: index, image: 'x' }))
  const drawn = Array.from({ length: 35 }, (_, page) => drawPhotos(list, 42, page * 12)).flat()
  assert.equal(drawn.length, 420)
  for (let round = 0; round < 12; round++) assert.equal(new Set(drawn.slice(round * 35, round * 35 + 35).map(item => item.id)).size, 35)
  assert.notDeepEqual(drawn.slice(0, 35), drawn.slice(35, 70))
  assert.deepEqual(drawPhotos(list, 42, 12), drawn.slice(12, 24))
  assert.notDeepEqual(drawPhotos(list, 43), drawPhotos(list, 42))
  assert.ok(drawn.every(item => !('image' in item)))
  assert.deepEqual(drawPhotos([], 1), [])
})

test('visitors share one read until it expires', async () => {
  let time = 0, calls = 0
  const read = createStudioReader({ now: () => time, freshness: 1000, request: async () => { calls++; return Response.json({ photos: [photo], nextOffset: null, counts }) } })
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
