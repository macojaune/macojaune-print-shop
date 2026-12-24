import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { createRecordShopReader, recordShopEnabled } from '../../../server/utils/record-shop-feed.mjs'

// Fictional releases, counters and generated solid colour covers. No real requests.
const dev = 'https://dev-stayconnect.marvinl.com'
const prod = 'https://stayconnect.marvinl.com'
const release = {
  id: 'release-1', title: 'Disque fictif', artist: 'Artiste fictif', date: '2026-12-20',
  cover: 'https://i.scdn.co/image/' + 'a'.repeat(40),
  url: dev + '/sorties/disque-fictif',
}
const fixture = {
  newsletter: { count: 12, since: '2026-12-26T00:00:00.000Z' }, releases: [release],
  totals: { releases: 52, artists: 31 }, updatedAt: '2026-12-29T12:23:34.000Z',
}
const dataFor = async patch => (await createRecordShopReader({ request: async () => Response.json({ ...fixture, ...patch }) })(dev)).feed

test('only an explicit true opens the shop, only configured origins are reachable', async () => {
  for (const value of [true, 'true']) assert.equal(recordShopEnabled(value), true)
  for (const value of [false, 'false', '1', 1, null, '', undefined]) assert.equal(recordShopEnabled(value), false)
  const calls = []
  const read = createRecordShopReader({ request: async (url, options) => {
    calls.push([url, options.redirect, !!options.signal])
    return Response.json(fixture)
  } })
  for (const value of [dev + '.example.org', 'https://user@stayconnect.marvinl.com', dev + '/foo', 'https://127.0.0.1', 'http://stayconnect.marvinl.com', null]) {
    assert.equal((await read(value)).feed.newsletter.count, null)
  }
  assert.deepEqual(calls, [])
  for (const origin of [dev, prod]) {
    const { feed } = await read(origin + '/')
    assert.equal(feed.project.url, origin + '/?utm_source=macomisyon#newsletter-section')
    assert.equal(feed.stages[0].goal, 25)
    assert.deepEqual(feed.stages.map(stage => stage.id), ['newsletter', 'account', 'community'])
    assert.ok(feed.stages.slice(1).every(stage => !stage.action && !stage.url))
  }
  assert.deepEqual(calls, [dev, prod].map(origin => [origin + '/api/macomisyon/record-shop', 'error', true]))
})

test('only public fields are returned, one bad item or duplicate does not spoil the rest', async () => {
  const feed = await dataFor({
    newsletter: { ...fixture.newsletter, email: 'secret' }, totals: { ...fixture.totals, private: 'secret' },
    releases: [
      null, { ...release, id: '../1' }, { ...release, title: ' ' }, { ...release, date: '2026-02-29' },
      { ...release, artist: {} }, { ...release, url: 'https://example.test/sorties/invalid' },
      { ...release, url: dev + '/admin' }, { ...release, url: 'https://user@stayconnect.marvinl.com/sorties/test' },
      { ...release, account: 'secret' }, { ...release, title: 'Duplicate' },
    ], private: 'secret',
  })
  assert.deepEqual(feed.newsletter, fixture.newsletter)
  assert.deepEqual(feed.totals, fixture.totals)
  assert.equal(feed.updatedAt, fixture.updatedAt)
  assert.deepEqual(feed.releases, [{ ...release, cover: '/api/macomisyon/record-shop/cover/release-1' }])
  assert.doesNotMatch(JSON.stringify(feed), /secret|i\.scdn\.co/)
  assert.equal((await dataFor({ releases: Array.from({ length: 60 }, (_, i) => ({ ...release, id: String(i) })) })).releases.length, 24)
})

test('unknowns stay null, a measured zero stays zero', async () => {
  for (const count of [null, undefined, -1, 0.1, '12', false, 1e30]) {
    const feed = await dataFor({ newsletter: { count, since: '2025-02-29T00:00:00.000Z' }, totals: { artists: count }, updatedAt: 'yesterday' })
    assert.deepEqual(feed.newsletter, { count: null, since: null })
    assert.deepEqual(feed.totals, { releases: null, artists: null })
    assert.equal(feed.updatedAt, null)
    assert.equal(feed.releases.length, 1)
  }
  assert.equal((await dataFor({ newsletter: { ...fixture.newsletter, count: 0 } })).newsletter.count, 0)
})

test('the proxy only fetches listed covers and shares one bounded WebP per release', async () => {
  const urls = [
    null, 'https://i.scdn.co.evil.test/image/' + 'b'.repeat(40), 'https://127.0.0.1/image/' + 'b'.repeat(40),
    release.cover + '?url=https://evil.test', release.cover.replace('https:', 'http:'), release.cover.replace('image', 'other'),
  ]
  const releases = [release, ...urls.map((cover, i) => ({ ...release, id: 'bad-' + i, cover }))]
  const jpeg = await sharp({ create: { width: 640, height: 640, channels: 3, background: '#fea' } }).jpeg().toBuffer()
  const calls = []
  const read = createRecordShopReader({ request: async (url, options) => {
    if (url.startsWith(dev)) return Response.json({ ...fixture, releases })
    calls.push([url, options.redirect])
    return new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg' } })
  } })
  const { feed, cover } = await read(dev)
  assert.equal(feed.releases.length, releases.length)
  for (const item of feed.releases.slice(1)) {
    assert.equal(item.cover, null)
    assert.equal(cover(item.id), null)
  }
  for (const id of ['unknown', '__proto__', release.cover]) assert.equal(cover(id), null)
  assert.deepEqual(calls, [])
  const [a, b] = await Promise.all([cover(release.id), cover(release.id)])
  assert.equal(a, b)
  const { width, height, format } = await sharp(a).metadata()
  assert.deepEqual([width, height, format], [384, 384, 'webp'])
  assert.deepEqual(calls, [[release.cover, 'error']])
})

test('redirects, wrong types, malformed or oversized covers are rejected even without content-length', async () => {
  const headers = { 'content-type': 'image/jpeg' }
  const bad = [
    Response.redirect('https://example.test'), new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }),
    new Response('<svg/>', { headers }), new Response('', { headers: { ...headers, 'content-length': '99999999' } }),
    new Response(new Uint8Array(2_000_001), { headers }),
  ]
  const read = createRecordShopReader({ request: async url => url.startsWith(dev) ? Response.json(fixture) : bad.shift() })
  const { cover } = await read(dev)
  for (let i = 0; i < 5; i++) await assert.rejects(cover(release.id))
  assert.equal(bad.length, 0)
})

test('shared cache, bounded fallback, short retry, recovery and no mixing of origins', async () => {
  let time = 0, calls = 0, offline = false
  const read = createRecordShopReader({ now: () => time, request: async () => {
    calls++
    if (offline) throw new Error('offline')
    return Response.json(fixture)
  } })
  await Promise.all([read(dev), read(dev)])
  offline = true
  time = 299_999
  assert.equal((await read(dev)).feed.newsletter.count, 12)
  assert.equal(calls, 1)
  time = 300_000
  const { feed } = await read(dev)
  assert.equal(feed.newsletter.count, null)
  assert.equal(feed.releases.length, 1)
  assert.equal(calls, 2)
  assert.deepEqual((await read(prod)).feed.releases, [])
  time += 29_999
  await read(dev)
  assert.equal(calls, 3)
  time++
  await read(dev)
  assert.equal(calls, 4)
  time = 3_600_000
  const expired = await read(dev)
  assert.deepEqual(expired.feed.releases, [])
  assert.equal(expired.cover(release.id), null)
  offline = false
  time += 30_000
  assert.equal((await read(dev)).feed.newsletter.count, 12)
})

test('no invented releases or count when the first response fails', async () => {
  for (const result of [new Response(null, { status: 404 }), Response.json({ newsletter: { count: 0 } }), new Response('broken')]) {
    const { feed } = await createRecordShopReader({ request: async () => result })(dev)
    assert.deepEqual(feed.releases, [])
    assert.equal(feed.newsletter.count, null)
    assert.equal(feed.project.url, dev + '/?utm_source=macomisyon#newsletter-section')
  }
})
