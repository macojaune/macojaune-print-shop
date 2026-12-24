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
function start(path, referrer = '', type = 'navigate') {
  const events = []
  const location = new URL(path, origin)
  const tag = new EventTarget()
  const window = {}
  let navigate
  const scope = {
    exports: {}, defineNuxtPlugin: setup => setup(), window, location,
    useRouter: () => ({ afterEach(fn) { navigate = fn } }),
    document: Object.assign(new EventTarget(), { referrer, querySelector: () => tag }),
    performance: { getEntriesByType: () => [{ type }] },
  }
  new Function(...Object.keys(scope), source)(...Object.values(scope))
  return {
    events, track: scope.exports.default.provide.trackUmami, window,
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
