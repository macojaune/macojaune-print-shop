import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const origin = 'https://dev.macojaune.com'
const script = readFileSync(new URL('../../plugins/umami-tracking.client.ts', import.meta.url), 'utf8')
const source = ts.transpileModule(script.replaceAll('import.meta.client', 'true').replaceAll('import.meta.hot', 'false'), {
  compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.CommonJS },
}).outputText

// Mirror the deployed tracker callback, including the original URL it would
// otherwise keep for the lifetime of a single-page app in manual mode.
function start(path, referrer = '', type = 'navigate', storage = new Map()) {
  const events = []
  const location = new URL(path, origin)
  const tag = new EventTarget()
  const window = new EventTarget()
  let navigate
  const scope = {
    exports: {}, defineNuxtPlugin: setup => setup(), window, location,
    sessionStorage: {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    },
    useRouter: () => ({ afterEach(fn) { navigate = fn } }),
    document: Object.assign(new EventTarget(), { referrer, querySelector: () => tag }),
    performance: { getEntriesByType: () => [{ type }] },
  }
  new Function(...Object.keys(scope), source)(...Object.values(scope))
  return {
    events, track: scope.exports.default.provide.trackUmami, window,
    hide() { window.dispatchEvent(new Event('pagehide')) },
    load() {
      window.umami = { track: build => { events.push(build({ url: origin + path, referrer })) } }
      tag.dispatchEvent(new Event('load'))
    },
    go(to, failure = null) {
      if (!failure) location.href = origin + to
      navigate({ path: new URL(to, origin).pathname }, {}, failure)
    },
  }
}

test('direct access, query changes, failed navigation and switching layouts count one view per path', () => {
  const app = start('/macomisyon/?lieu=scolo&unknown=private#private', 'https://example.net/private?private')
  app.track('mm_enter', { view: 'map', place: 'scolo' })
  app.go('/macomisyon')
  app.load()
  app.go('/macomisyon?lieu=studio')
  app.go('/link', new Error('cancelled'))
  app.go('/macomisyon/sans-carte')
  app.go('/macomisyon/sans-carte?lieu=maison')
  app.go('/link')
  app.go('/')
  app.go('/macomisyon')
  assert.deepEqual(app.events.map(e => e.name || new URL(e.url).pathname), [
    '/macomisyon', 'mm_enter', '/macomisyon/sans-carte', '/link', '/', '/macomisyon',
  ])
  assert.doesNotMatch(JSON.stringify(app.events), /private|lieu=/)
})

test('only the first view keeps the five campaign tags, even when the script loads after navigation', () => {
  const tags = 'utm_source=newsletter&utm_medium=email&utm_campaign=Noel-26&utm_content=cta_1&utm_term=jour.1'
  const app = start('/macomisyon/?lieu=scolo&' + tags + '&unknown=private#private', 'https://example.net/private')
  app.track('mm_enter', { view: 'map', place: 'scolo' })
  app.go('/macomisyon?lieu=studio&utm_source=changed')
  app.go('/macomisyon/sans-carte?utm_source=changed')
  app.go('/macomisyon')
  app.load()
  assert.deepEqual(app.events.map(e => e.url), [
    origin + '/macomisyon?' + tags, origin + '/macomisyon', origin + '/macomisyon/sans-carte', origin + '/macomisyon',
  ])
  assert.doesNotMatch(JSON.stringify(app.events), /private|lieu=|changed/)
  assert.equal(app.events[1].name, 'mm_enter')
  assert.equal(app.events[2].referrer, origin + '/macomisyon')
})

test('a direct journal visit accepts simple tags only, rejecting duplicates and oversized values', () => {
  const path = '/macomisyon/sans-carte'
  for (const value of ['name%40example.com', 'foo%0A', 'a+b', 'a%2Fb', 'é', '', 'x'.repeat(65), 'a&utm_term=b']) {
    const app = start(path + '?lieu=maison&utm_source=video&utm_id=42&utm_term=' + value)
    app.load()
    assert.equal(app.events[0].url, origin + path + '?utm_source=video')
  }
  const app = start(path + '?utm_source=' + 'x'.repeat(64))
  app.load()
  assert.equal(new URL(app.events[0].url).searchParams.get('utm_source').length, 64)
})

test('native links recover an unsent view once, attributed to the original page only', () => {
  const journal = '/macomisyon/sans-carte'
  for (const path of ['/macomisyon', journal]) {
    const storage = new Map()
    const entry = path + '?utm_source=video&lieu=studio&private=secret'
    const first = start(entry, '', 'navigate', storage)
    first.hide()
    assert.doesNotMatch(JSON.stringify([...storage.values()]), /lieu|private|secret/)
    const next = start(journal + '?lieu=maison', origin + entry, 'navigate', storage)
    next.load()
    next.hide()
    first.load()
    assert.deepEqual(first.events, [])
    assert.equal(storage.size, 0)
    assert.deepEqual(next.events.map(e => e.url), [
      origin + path + '?utm_source=video', ...(path === journal ? [] : [origin + journal]),
    ])
    assert.equal(next.events[0].referrer, '')
  }
})

test('an already delivered campaign is never carried to the next document or counted again on reload', () => {
  const storage = new Map()
  const entry = '/macomisyon?utm_source=video'
  const first = start(entry, '', 'navigate', storage)
  first.load()
  first.hide()
  assert.equal(storage.size, 0)
  const journal = start('/macomisyon/sans-carte?utm_source=video', origin + entry, 'navigate', storage)
  journal.load()
  assert.deepEqual(journal.events.map(e => e.url), [origin + '/macomisyon/sans-carte'])
  const reload = start(entry, '', 'reload', storage)
  reload.load()
  assert.deepEqual(reload.events.map(e => e.url), [origin + '/macomisyon'])
})

test('a stale, unrelated or inaccessible handoff cannot override a new page view', () => {
  const entry = '/macomisyon?utm_source=video'
  const storage = new Map()
  start(entry, '', 'navigate', storage).hide()
  const [[key, raw]] = storage
  for (const [from, saved] of [
    ['', storage],
    [origin + entry, new Map([[key, JSON.stringify({ ...JSON.parse(raw), expires: Date.now() - 1 })]])],
    [origin + entry, { get() { throw new Error('disabled') } }],
  ]) {
    const app = start('/macomisyon/sans-carte', from, 'navigate', saved)
    app.load()
    assert.deepEqual(app.events.map(e => e.url), [origin + '/macomisyon/sans-carte'])
  }
})

test('same-path journal links do not count again, but direct entries and reloads do', () => {
  const path = '/macomisyon/sans-carte?lieu=maison'
  const previous = origin + '/macomisyon/sans-carte#arcade'
  for (const [from, type, count] of [[previous, 'navigate', 0], [previous, 'reload', 1], ['', 'navigate', 1]]) {
    const app = start(path, from, type)
    app.load()
    assert.equal(app.events.length, count)
  }
})

test('a blocked or failing tracker cannot throw into the page', () => {
  const app = start('/macomisyon')
  app.track('mm_feedback')
  app.window.umami = { track: () => { throw new Error('blocked') } }
  assert.doesNotThrow(() => app.track('mm_feedback'))
  app.window.umami.track = () => Promise.reject(new Error('blocked'))
  assert.doesNotThrow(() => app.go('/'))
})
