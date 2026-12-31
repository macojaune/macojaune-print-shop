import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { parse, compileScript } from '@vue/compiler-sfc'
import * as Vue from 'vue'
import ts from 'typescript'
import { createMacomisyonTracking } from './tracking.js'
import * as placesModule from './places.js'
import * as depotModule from './depot/model.js'
import * as bankModule from './bank/model.js'
import * as scoloModule from './scolo/model.js'
import * as studioModule from './studio/model.js'
import * as devToolsModule from './dev-tools.js'

const icon = { props: ['name'], setup: props => () => Vue.h('svg', { 'data-icon': props.name }) }

// Run the real SFC handlers and render functions without a browser or WebGL.
function harness(savedStorage = new Map([['macomisyon-guide-v1', 'seen']])) {
  const document = Object.assign(new EventTarget(), { hidden: false })
  class Element {
    constructor(tag, text = '') {
      Object.assign(this, { tag, text, props: {}, style: {}, children: [], parent: null })
      Vue.markRaw(this)
    }
    [Symbol.for('nodejs.util.inspect.custom')]() { return `<${this.tag}${this.props.id ? `#${this.props.id}` : ''}>` }
    get isConnected() { return this === document.body || !!this.parent?.isConnected }
    contains(node) {
      for (let current = node; current; current = current.parent) if (current === this) return true
      return false
    }
    closest(selectors) {
      for (let current = this; current; current = current.parent) {
        if (selectors.split(',').some(selector => {
          selector = selector.trim()
          if (selector.startsWith('.')) return String(current.props.class || '').split(/\s+/).includes(selector.slice(1))
          const attribute = selector.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/)
          assert.ok(attribute, `Unsupported test selector: ${selector}`)
          const value = current.props[attribute[1]]
          return attribute[2] === undefined ? value != null && value !== false : String(value) === attribute[2]
        })) return current
      }
      return null
    }
    getClientRects() {
      if (!this.isConnected) return []
      for (let current = this; current; current = current.parent) if (current.style.display === 'none') return []
      return [{ x: 0, y: 0, width: 44, height: 44 }]
    }
    focus(options) {
      if (!this.getClientRects().length || this.closest('[inert]')) return
      document.activeElement = this
      this.focusOptions = options
    }
  }
  const remove = node => {
    if (node.contains(document.activeElement)) document.activeElement = document.body
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1)
    node.parent = null
  }
  const insert = (node, parent, anchor) => {
    if (node.parent) remove(node)
    const index = parent.children.indexOf(anchor)
    parent.children.splice(index < 0 ? parent.children.length : index, 0, node)
    node.parent = parent
  }
  const renderer = Vue.createRenderer({
    createElement: tag => new Element(tag),
    createText: text => new Element('#text', text),
    createComment: text => new Element('#comment', text),
    setText: (node, text) => { node.text = text },
    setElementText: (node, text) => { node.text = text; [...node.children].forEach(remove) },
    patchProp: (node, key, _previous, value) => {
      node.props[key] = value
      if (key === 'style') node.style = { ...value }
    },
    insert, remove,
    parentNode: node => node.parent,
    nextSibling: node => node.parent?.children[node.parent.children.indexOf(node) + 1] || null,
    insertStaticContent(content, parent, anchor) {
      const node = new Element('#static', content)
      insert(node, parent, anchor)
      return [node, node]
    },
  })
  const storageWrites = []
  const globals = {
    ...Vue,
    definePageMeta() {}, useSeoMeta() {}, useHead() {},
    useAssetUrls: () => ({ toSiteUrl: path => 'https://macojaune.com' + path }),
    document,
    localStorage: {
      getItem(key) { return savedStorage.get(key) ?? null },
      setItem(key, value) { storageWrites.push([key, value]); savedStorage.set(key, value) },
    },
    HTMLElement: Element, Node: Element,
  }
  function compile(relativePath, imports, extraGlobals = {}) {
    const filename = new URL(relativePath, import.meta.url).pathname
    const { descriptor, errors } = parse(readFileSync(filename, 'utf8'), { filename })
    assert.deepEqual(errors, [])
    const script = compileScript(descriptor, { id: filename, inlineTemplate: true, templateOptions: { compilerOptions: { hoistStatic: false } } })
    const { outputText, diagnostics } = ts.transpileModule(script.content.replaceAll('import.meta.dev', 'false'), { reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.CommonJS } })
    assert.deepEqual(diagnostics, [])
    const module = { exports: {} }
    const scope = { ...globals, ...extraGlobals }
    const require = name => {
      // CSS transition timings belong to the browser checks. This renderer
      // mounts and unmounts their real slot content without browser DOM APIs.
      if (name === 'vue') return { ...Vue, Transition: (_props, { slots }) => slots.default?.()[0] }
      assert.ok(name in imports, `Unexpected import: ${name}`)
      return imports[name]
    }
    new Function('require', 'module', 'exports', ...Object.keys(scope), outputText)(require, module, module.exports, ...Object.values(scope))
    return module.exports.default
  }
  const root = new Element('body')
  document.body = root
  document.activeElement = root
  const walk = node => [node, ...node.children.flatMap(walk)]
  const all = predicate => walk(root).filter(predicate)
  const byClass = value => all(node => String(node.props.class || '').split(/\s+/).includes(value))
  const text = node => node.tag === '#comment' ? '' : node.text + node.children.map(text).join('')
  const click = async node => {
    assert.ok(node, 'The control exists')
    assert.equal(node.isConnected, true, 'The control is still mounted')
    assert.notEqual(node.props.disabled, true, 'The control is enabled')
    node.focus()
    await node.props.onClick({ detail: 0, currentTarget: node })
    await Vue.nextTick()
  }
  const keydown = async (key = 'Escape') => {
    const event = { key, prevented: false, stopped: false, preventDefault() { this.prevented = true }, stopPropagation() { this.stopped = true } }
    all(node => node.tag === 'main')[0].props.onKeydown(event)
    await Vue.nextTick()
    return event
  }
  return { storageWrites, renderer, compile, root, walk, all, byClass, text, click, keydown, document, focused: () => document.activeElement }
}

async function mountPage(t, beforeWorldStarts, savedStorage, readDepot = () => ({ active: false }), {
  readBank = () => ({ active: false, status: 'disabled', curiosity: null }), readStudio = () => ({ open: false }), readDoor = () => ({ open: false }), devTools = true, query = {},
} = {}) {
  const h = harness(savedStorage)
  const route = Vue.reactive({ query })
  h.events = []
  const navigations = []
  const cameraCalls = []
  let view = { target: [124, 0, 81], zoom: 1.7 }
  let callbacks
  let selected
  const map = h.compile('../../components/macomisyon/JarryMap.client.vue', {
    './GameIcon.vue': { default: icon },
    '../../lib/macomisyon/places.js': placesModule,
    '../../lib/macomisyon/jarry-world.js': {
      createJarryWorld(_surface, next) {
        callbacks = next
        return {
          setPaused() {}, setActive() {}, setRepaired() {}, setScoloReady() {}, setBankState() {}, setBottomInset() {}, dispose() {},
          setSelected(id) { selected = id },
          async focusProject(id) { cameraCalls.push(['focusProject', id]) },
          resetView() { cameraCalls.push(['resetView']); view = { target: [0, 0, 0], zoom: 1 } },
          zoomBy(factor) { cameraCalls.push(['zoomBy', factor]); view.zoom *= factor },
          getView() { return structuredClone(view) },
          async setView(nextView) { cameraCalls.push(['setView', nextView]); view = structuredClone(nextView) },
        }
      },
    },
  })
  const navigate = target => { navigations.push(target); route.query = { ...target.query } }
  const page = h.compile('../../pages/macomisyon/index.vue', {
    '../../components/macomisyon/GameIcon.vue': { default: icon },
    '../../lib/macomisyon/places.js': placesModule,
    '../../lib/macomisyon/depot/model.js': depotModule,
    '../../lib/macomisyon/bank/model.js': bankModule,
    '../../lib/macomisyon/scolo/model.js': scoloModule,
    '../../lib/macomisyon/studio/model.js': studioModule,
    '../../lib/macomisyon/dev-tools.js': devToolsModule,
  }, {
    useRoute: () => route,
    provideMacomisyonTracking: (view, simulated) => createMacomisyonTracking({
      view, simulated, send: (name, data) => h.events.push({ name, ...data }),
    }),
    useRuntimeConfig: () => ({ public: { macomisyonDevTools: devTools } }),
    $fetch: async path => path === '/api/macomisyon/depot-q' ? readDepot()
      : path === '/api/macomisyon/bank' ? readBank()
      : path === '/api/macomisyon/record-shop?door=1' ? readDoor()
      : path === '/api/macomisyon/studio' ? readStudio() : { games: [] },
    useRouter: () => ({ push: navigate, replace: navigate }),
  })
  const app = h.renderer.createApp(page)
  app.component('NuxtLink', { props: ['to'], setup: (props, { slots }) => () => Vue.h('a', { href: props.to }, slots.default?.()) })
  app.component('ClientOnly', { setup: (_props, { slots }) => () => slots.default?.() })
  app.component('MacomisyonJarryMap', map)
  app.component('MacomisyonWorldLoading', h.compile('../../components/macomisyon/WorldLoading.vue', {}))
  app.component('MacomisyonDevPanel', { props: ['context'], render: () => Vue.h('aside', { 'data-dev-panel': '' }) })
  app.component('LazyMacomisyonScoloHouse', {
    props: ['state', 'paused'],
    emits: ['contribute'],
    render() { return Vue.h('section', { 'data-interior': 'scolo' }) },
  })
  app.component('LazyMacomisyonRecordShopHouse', {
    mounted() { this.$emit('ready') },
    render() { return Vue.h('section', { 'data-interior': 'disquaire' }) },
  })
  app.component('LazyMacomisyonStudioHouse', {
    props: ['project', 'stages', 'spots', 'simulated'],
    render() { return Vue.h('section', { 'data-interior': 'studio', 'data-done': this.stages.filter(stage => stage.completed).length, 'data-simulated': this.simulated }, this.project.title) },
  })
  app.component('LazyMacomisyonMemeBank', { render: () => Vue.h('section', { 'data-interior': 'bank' }) })
  app.component('LazyMacomisyonDepotQ', { render: () => Vue.h('section', { 'data-interior': 'depot-q' }) })
  app.mount(h.root)
  t.after(() => app.unmount())
  beforeWorldStarts?.(h)
  await new Promise(resolve => setImmediate(resolve))
  await Vue.nextTick()
  if (query.lieu) return { ...h, route, navigations }
  assert.ok(callbacks, 'The real map component started its stubbed 3D world')
  const labels = placesModule.places.map((place, index) => ({ id: place.id, x: 80 * index, y: 80, visible: true }))
  callbacks.onLabels(labels)
  await Vue.nextTick()
  const placesButton = () => h.all(node => node.tag === 'button' && node.props['aria-controls'] === 'places-panel')[0]
  const helpButton = () => h.all(node => node.tag === 'button' && node.props['aria-controls'] === 'help-panel')[0]
  const marker = id => h.all(node => node.props['data-project'] === id)[0]
  const openList = () => h.click(placesButton())
  const select = async name => {
    await openList()
    const row = h.byClass('place-row').find(node => h.text(node).includes(name))
    await h.click(row)
    return row
  }
  const mapSelect = async id => { callbacks.onSelect(id); await Vue.nextTick() }
  const dock = () => h.byClass('project-dock')[0]
  const closeButton = () => h.all(node => node.tag === 'button' && node.props['aria-label'] === 'Fermer la fiche du lieu')[0]
  const assertDetail = id => {
    const place = placesModule.places.find(place => place.id === id)
    assert.equal(h.byClass('project-dock').length, 1)
    assert.equal(h.byClass('place-detail').length, 1)
    assert.equal(dock().tag, 'section')
    assert.equal(dock().parent, h.byClass('world-layer')[0])
    assert.equal(dock().props['aria-labelledby'], 'place-detail-title')
    const title = h.walk(dock()).find(node => node.tag === 'h2')
    assert.equal(title.props.id, 'place-detail-title')
    assert.equal(String(title.props.tabindex), '-1')
    assert.equal(h.text(title), place.name)
    assert.equal(h.focused(), title)
    assert.deepEqual(title.focusOptions, { preventScroll: true })
    assert.ok(closeButton())
    assert.equal(h.byClass('map-panel').length, 0)
    assert.equal(selected, id)
  }
  const devAction = async (sectionId, actionId) => {
    const action = devToolsModule.devSections().find(section => section.id === sectionId)?.actions.find(item => item.id === actionId)
    assert.ok(action, `Dev action ${sectionId}:${actionId} is registered`)
    assert.notEqual(action.disabled, true, 'The dev action is enabled')
    await action.run()
    await Vue.nextTick()
  }
  return { ...h, devAction, route, navigations, cameraCalls, callbacks, labels, marker, placesButton, helpButton, openList, select, mapSelect, dock, closeButton, assertDetail, selected: () => selected, view: () => structuredClone(view) }
}

test('the place window is absent initially and map selection focuses its accessible heading', async t => {
  const h = await mountPage(t)
  assert.equal(h.dock(), undefined)
  assert.equal(h.closeButton(), undefined)
  assert.equal(h.selected(), null)
  assert.equal(h.placesButton().props.id, 'project-access')
  assert.equal(h.all(node => node.props.id === 'project-access').length, 1)
  assert.equal(h.byClass('game-skip')[0].props.href, '#project-access')

  // A pointer selection starts with the body focused, as on a canvas tap.
  await h.mapSelect('kokolo')
  h.assertDetail('kokolo')
  assert.deepEqual(h.cameraCalls, [['focusProject', 'kokolo']])
  await h.click(h.closeButton())
  assert.equal(h.dock(), undefined)
  assert.equal(h.focused(), h.placesButton())

  // Keyboard activation takes the real marker -> component emit -> page path.
  const marker = h.marker('maggma-studio')
  await h.click(marker)
  h.assertDetail('maggma-studio')
  const cameraCalls = [...h.cameraCalls]
  const view = h.view()
  await h.click(h.closeButton())
  assert.equal(h.dock(), undefined)
  assert.equal(h.selected(), null)
  assert.equal(h.focused(), marker)
  assert.deepEqual(marker.focusOptions, { preventScroll: true })
  assert.deepEqual(h.cameraCalls, cameraCalls, 'Closing never moves or recentres the map')
  assert.deepEqual(h.view(), view)
  assert.deepEqual(h.navigations, [])
})

test('list selection focuses the heading and closing falls back from the unmounted row', async t => {
  const h = await mountPage(t)
  await h.openList()
  assert.equal(h.focused().props.id, 'places-title')
  assert.equal(h.dock(), undefined)
  const row = h.byClass('place-row').find(node => h.text(node).includes('La voiture à l’écart'))
  await h.click(row)
  h.assertDetail('kokolo')
  assert.equal(row.isConnected, false)
  const cameraCalls = [...h.cameraCalls]
  const event = await h.keydown()
  assert.equal(event.prevented, true)
  assert.equal(event.stopped, true)
  assert.equal(h.dock(), undefined)
  assert.equal(h.selected(), null)
  assert.equal(h.focused(), h.placesButton())
  assert.deepEqual(h.cameraCalls, cameraCalls)
})

test('closing rejects disconnected, layoutless, hidden, inert and offscreen map triggers', async t => {
  const cases = [
    ['selected-only marker removed on close', 'kokolo', () => {}],
    ['ancestor without a layout box', 'maggma-studio', (_h, marker) => { marker.parent.style.display = 'none' }],
    ['aria-hidden ancestor', 'maggma-studio', (_h, marker) => { marker.parent.props['aria-hidden'] = 'true' }],
    ['inert ancestor', 'maggma-studio', (_h, marker) => { marker.parent.props.inert = '' }],
    ['offscreen marker', 'maggma-studio', (h, marker) => {
      h.callbacks.onLabels(h.labels.map(label => ({ ...label, visible: label.id !== marker.props['data-project'] })))
    }],
  ]
  for (const [name, id, hide] of cases) await t.test(name, async t => {
    const h = await mountPage(t)
    if (id === 'kokolo') await h.mapSelect(id)
    const marker = h.marker(id)
    await h.click(marker)
    h.assertDetail(id)
    hide(h, marker)
    await Vue.nextTick()
    const cameraCalls = [...h.cameraCalls]
    await h.click(h.closeButton())
    assert.equal(h.dock(), undefined)
    assert.equal(h.selected(), null)
    assert.equal(h.focused(), h.placesButton())
    assert.deepEqual(h.cameraCalls, cameraCalls)
    if (id === 'kokolo') assert.equal(marker.isConnected, false)
  })
})

test('another place replaces the window and keeps the map trigger when selected from inside it', async t => {
  const h = await mountPage(t)
  await h.click(h.marker('omasla'))
  h.assertDetail('omasla')
  const previous = h.dock()
  const trigger = h.marker('zikak')
  await h.click(trigger)
  h.assertDetail('zikak')
  assert.equal(previous.isConnected, false)
  assert.doesNotMatch(h.text(h.dock()), /tambours rangés/)
  const closedPlace = h.byClass('closed-place')[0]
  await h.click(closedPlace)
  h.assertDetail('quilivreou')
  assert.equal(closedPlace.isConnected, false)
  assert.equal(h.navigations.length, 0)
  const cameraCalls = [...h.cameraCalls]
  await h.keydown()
  assert.equal(h.dock(), undefined)
  assert.equal(h.focused(), trigger, 'An action inside the detail does not replace its external trigger')
  assert.deepEqual(h.cameraCalls, cameraCalls)
})

test('places and help replace the detail, and Escape closes only the active exterior window', async t => {
  const h = await mountPage(t)
  for (const [button, title] of [[h.placesButton, 'places-title'], [h.helpButton, 'help-title']]) {
    await h.click(h.marker('maggma-studio'))
    h.assertDetail('maggma-studio')
    await h.click(button())
    assert.equal(h.selected(), null)
    assert.equal(h.dock(), undefined)
    assert.equal(h.byClass('map-panel').length, 1)
    assert.equal(h.focused().props.id, title)
    const cameraCalls = [...h.cameraCalls]
    const event = await h.keydown()
    assert.equal(event.prevented, true)
    assert.equal(event.stopped, true)
    assert.equal(h.byClass('map-panel').length, 0)
    assert.equal(h.dock(), undefined, 'Closing a panel does not resurrect a previous detail')
    assert.equal(h.focused(), button())
    assert.deepEqual(h.cameraCalls, cameraCalls)
  }
  await h.click(h.helpButton())
  await h.click(h.placesButton())
  assert.equal(h.byClass('map-panel').length, 1)
  assert.equal(h.focused().props.id, 'places-title')
  await h.click(h.placesButton())
  assert.equal(h.byClass('map-panel').length, 0)
  assert.equal(h.focused(), h.placesButton())
  assert.equal((await h.keydown()).prevented, false)

  await h.click(h.marker('quilivreou'))
  h.assertDetail('quilivreou')
  assert.equal((await h.keydown('Enter')).prevented, false)
  assert.ok(h.dock())
  await h.click(h.byClass('enter-depot')[0])
  assert.equal(h.route.query.lieu, 'depot-q')
  assert.equal(h.all(node => node.props['data-interior'] === 'depot-q').length, 1)
  assert.equal(h.byClass('world-layer')[0].style.display, 'none')
  assert.equal(h.focused(), h.byClass('world-back')[0])
  const calls = [...h.cameraCalls]
  const navigations = [...h.navigations]
  const event = await h.keydown()
  assert.equal(event.prevented, false)
  assert.equal(event.stopped, false)
  assert.equal(h.route.query.lieu, 'depot-q')
  assert.equal(h.selected(), 'quilivreou')
  assert.deepEqual(h.cameraCalls, calls)
  assert.deepEqual(h.navigations, navigations)
})

test('the shared depot drives the exterior signal and hides local simulation', async t => {
  let unavailable = true
  const readDepot = () => {
    if (unavailable) throw Error('temporarily unavailable')
    return {
      active: true, counts: { inscrits: 1, boutiques: 2, retours: 3 },
      goals: { inscrits: 1, boutiques: 2, retours: 3 }, requires: { inscrits: null, boutiques: null, retours: 'boutiques' },
      completed: ['inscrits', 'boutiques', 'retours'], repaired: true, revealed: false,
    }
  }
  const h = await mountPage(t, undefined, undefined, readDepot)
  await h.click(h.marker('quilivreou'))
  await h.click(h.byClass('enter-depot')[0])
  assert.ok(h.text(h.root).includes('La progression du dépôt est indisponible.'))
  assert.equal(h.all(node => node.props['data-interior'] === 'depot-q').length, 0)
  unavailable = false
  await h.click(h.all(node => node.tag === 'button' && h.text(node) === 'Réessayer')[0])
  await new Promise(resolve => setImmediate(resolve))
  await Vue.nextTick()
  assert.equal(h.all(node => node.props['data-interior'] === 'depot-q').length, 1)
  await h.click(h.byClass('world-back')[0])
  assert.match(h.marker('quilivreou').props['aria-label'], /activité reprise/)
  assert.ok(!devToolsModule.devSections().some(section => section.id === 'quilivreou'))
})

test('a first-time visitor can dismiss the guide, return to the map and replay it from About', async t => {
  const storage = new Map()
  const guide = harness => harness.all(node => node.props.id === 'map-guide')[0]
  const h = await mountPage(t, loading => {
    assert.equal(guide(loading), undefined)
    assert.equal(loading.byClass('maco-loading')[0].props.role, 'status')
    assert.equal(loading.text(loading.byClass('maco-status')[0]), 'Chargement de la carte…')
    const [stack] = loading.byClass('maco-stack')
    assert.equal(stack.props['aria-hidden'], 'true')
    assert.equal(loading.text(stack), 'MACOMACOMACO')
  }, storage)
  assert.equal(h.byClass('maco-loading').length, 0)
  const button = (harness, label) => harness.all(node => node.tag === 'button' && harness.text(node) === label)[0]
  assert.ok(guide(h))
  await h.click(button(h, 'Explorer la carte'))
  assert.equal(guide(h), undefined)
  assert.equal(storage.get('macomisyon-guide-v1'), 'seen')

  const returning = await mountPage(t, undefined, storage)
  assert.equal(guide(returning), undefined)
  await returning.click(returning.helpButton())
  await returning.click(button(returning, 'Revoir le guide'))
  assert.ok(guide(returning))
  await returning.keydown()
  assert.equal(guide(returning), undefined)
})

test('the footer offers feedback while loading, with a selection, inside Scolo and on return', async t => {
  function assertMapFooter(h) {
    const [footer] = h.byClass('game-footer')
    const feedback = h.walk(footer).find(node => node.tag === 'a' && h.text(node).includes('Signaler un bug ou une amélioration'))
    assert.ok(feedback, 'The permanent footer names the feedback form')
    assert.equal(feedback.props.href, 'https://tally.so/r/WJzDrJ')
    assert.ok(feedback.getClientRects().length > 0)
    assert.doesNotMatch(h.text(footer), /OpenStreetMap|Terrain Tiles|Première exploration|Des lieux familiers/)
    assert.doesNotMatch(h.text(h.root), /Exploration libre|compteurs fictifs|aucune contribution réelle/i)
    assert.equal(h.byClass('motion-control').length, 0)
  }
  const h = await mountPage(t, loading => {
    assert.equal(loading.byClass('maco-loading').length, 1)
    assertMapFooter(loading)
  })
  assertMapFooter(h)
  await h.mapSelect('scolo')
  h.assertDetail('scolo')
  assertMapFooter(h)
  await h.click(h.byClass('enter-depot')[0])
  assert.equal(h.route.query.lieu, 'scolo')
  assert.equal(h.text(h.byClass('maco-status')[0]), 'Ouverture de la maison…')
  h.all(node => node.props['data-interior'] === 'scolo')[0].props.onReady()
  await Vue.nextTick()
  assert.equal(h.byClass('maco-loading').length, 0)
  assertMapFooter(h)
  await h.click(h.byClass('world-back')[0])
  assert.equal(h.route.query.lieu, undefined)
  assert.equal(h.selected(), 'scolo')
  assertMapFooter(h)
})

test('Slop ou Pwòp opens a place detail from the marker, leaving navigation to its game link', async t => {
  const h = await mountPage(t)
  const marker = h.marker('slop-ou-pwop')
  assert.equal(marker.props.title, 'Slop ou Pwòp')
  assert.equal(marker.props['aria-label'], 'Slop ou Pwòp, explorer ce lieu')
  await h.click(marker)
  h.assertDetail('slop-ou-pwop')
  assert.deepEqual(h.cameraCalls, [['focusProject', 'slop-ou-pwop']])
  assert.deepEqual(h.navigations, [])
  assert.match(h.text(h.dock()), /l’IA.*vote « Pwòp » ou « Slop »/)
  assert.doesNotMatch(h.text(h.byClass('game-live')[0]), /studio|fermé|entrer|mission|quota/i)
  const actions = h.walk(h.dock()).filter(node => (node.tag === 'button' || node.tag === 'a') && node !== h.closeButton())
  assert.equal(actions.length, 1)
  const [link] = actions
  assert.equal(link.tag, 'a')
  assert.equal(link.props.href, 'https://slop.marvinl.com/?utm_source=macomisyon')
  assert.equal(link.props.target, '_blank')
  assert.equal(link.props.rel, 'noopener noreferrer')
  assert.equal(link.props['aria-label'], 'Jouer à Slop ou Pwòp (nouvel onglet)')
  await h.keydown()
  assert.equal(h.focused(), marker)
})

test('discovery and external places stay usable without WebGL and do not enter missions', async t => {
  const h = await mountPage(t)
  const { openList, select, dock, cameraCalls, navigations } = h
  const actions = () => h.walk(dock()).filter(node => (node.tag === 'button' || node.tag === 'a') && node !== h.closeButton())

  await openList()
  assert.equal(h.byClass('place-row').length, placesModule.places.length)
  for (const name of ['La voiture à l’écart', 'MAGGMA Studio', 'Slop ou Pwòp', 'La cour du Mas']) {
    const row = h.byClass('place-row').find(node => h.text(node).includes(name))
    assert.doesNotMatch(h.text(row), /fermé|porte/i)
    assert.equal(h.walk(row).filter(node => node.props['data-icon'] === 'lock').length, 0)
  }
  await h.click(h.byClass('place-row').find(node => h.text(node).includes('La voiture à l’écart')))
  assert.match(h.text(dock()), /Une voiture garée à l’écart/)
  assert.equal(actions().length, 0)
  h.assertDetail('kokolo')
  assert.doesNotMatch(h.text(h.byClass('game-live')[0]), /fermé|entrer|mission|quota/i)
  assert.deepEqual(cameraCalls, [['focusProject', 'kokolo']])

  await select('MAGGMA Studio')
  h.assertDetail('maggma-studio')
  const link = h.walk(dock()).find(node => node.tag === 'a')
  assert.equal(h.text(link), 'Visiter le site du studio')
  assert.equal(link.props.href, 'https://maggma.studio/?utm_source=macomisyon')
  assert.equal(link.props.target, '_blank')
  assert.equal(link.props.rel, 'noopener noreferrer')
  assert.equal(link.props['aria-label'], 'Visiter le site du studio (nouvel onglet)')
  assert.doesNotMatch(h.text(dock()), /fermé|simulée|quota/)
  assert.equal(navigations.length, 0)
  assert.match(h.text(h.byClass('game-live')[0]), /nouvel onglet/)

  await select('La cour du Mas')
  assert.match(h.text(dock()), /tambours rangés, des costumes et des fanions/)
  assert.equal(actions().length, 0)
  assert.doesNotMatch(h.text(h.byClass('game-live')[0]), /fermé|entrer|mission|quota/i)

  h.callbacks.onError(Error('WebGL unavailable'))
  await Vue.nextTick()
  const callsBeforeFailure = cameraCalls.length
  await select('La voiture à l’écart')
  await select('La cour du Mas')
  await select('MAGGMA Studio')
  assert.equal(cameraCalls.length, callsBeforeFailure)
  assert.equal(h.walk(dock()).find(node => node.tag === 'a').props.href, 'https://maggma.studio/?utm_source=macomisyon')
  const gameRow = await select('Slop ou Pwòp')
  assert.match(h.text(gameRow), /Jeu de vote à découvrir/)
  h.assertDetail('slop-ou-pwop')
  assert.equal(cameraCalls.length, callsBeforeFailure)
  assert.equal(actions()[0].props.href, 'https://slop.marvinl.com/?utm_source=macomisyon')

  await select('La banque')
  assert.match(h.text(dock()), new RegExp(`Curiosité · 0 / ${bankModule.BANK_GOALS.curiosity} visites`))
  assert.match(h.text(dock()), /visites simulées/, 'The demo cannot be mistaken for real traffic')
  assert.match(h.text(h.byClass('game-live')[0]), /encore fermé/)
  await select('Le hangar')
  assert.match(h.text(dock()), /Entrer au dépôt/)
  await select('L’atelier')
  assert.match(h.text(dock()), /Lieu fermé/)
  assert.equal(navigations.length, 0)
})

test('bank visits follow the campaign across visibility changes, outages and explicit Dev overrides', async t => {
  let visits = 24
  const readBank = () => {
    if (visits === null) throw Error('unavailable')
    return { active: true, status: 'ready', curiosity: visits }
  }
  const h = await mountPage(t, undefined, undefined, undefined, { readBank })
  const entrance = () => h.byClass('enter-depot').filter(node => node.tag === 'button')
  const refresh = async () => {
    h.document.dispatchEvent(new Event('visibilitychange'))
    await new Promise(resolve => setImmediate(resolve))
  }
  await h.select('La banque')
  assert.match(h.text(h.dock()), /Va d’abord voir le site, puis reviens ici. À 25 visiteurs, le rideau se lève./)
  assert.match(h.text(h.dock()), /24 \/ 25 visites/)
  const site = h.walk(h.dock()).find(node => node.tag === 'a')
  assert.equal(h.text(site), 'Visiter Memebank')
  assert.equal(site.props.href, 'https://memebank.marvinl.com/?utm_source=macomisyon')
  assert.equal(site.props.target, '_blank')
  assert.equal(site.props.rel, 'noopener noreferrer')
  assert.equal(site.props['aria-label'], 'Visiter Memebank (nouvel onglet)')
  await h.click(site)
  assert.equal(h.events.at(-1).name, 'mm_project')
  assert.equal(h.events.at(-1).button, 'card')
  assert.equal(h.events.at(-1).place, 'memebank')
  assert.equal(h.navigations.length, 0)
  assert.match(h.text(h.dock()), /24 \/ 25 visites/)
  assert.equal(entrance().length, 0)
  await h.devAction('memebank', 'visit')
  assert.match(h.text(h.dock()), /25 \/ 25 visites simulées/)
  assert.equal(entrance().length, 1)
  await h.devAction('memebank', 'live')
  assert.match(h.text(h.dock()), /24 \/ 25 visites/)
  assert.equal(entrance().length, 0)
  visits = null
  await refresh()
  assert.match(h.text(h.dock()), /24 \/ 25 visites.*indisponible/)
  visits = 25
  await refresh()
  assert.match(h.text(h.dock()), /25 \/ 25 visites/)
  assert.doesNotMatch(h.text(h.dock()), /indisponible|simul/i)
  visits = null
  await refresh()
  assert.match(h.text(h.dock()), /25 \/ 25 visites.*indisponible/)
  assert.equal(h.walk(h.dock()).find(node => node.tag === 'a').props.href, site.props.href)
  await h.click(entrance()[0])
  assert.equal(h.route.query.lieu, 'bank')
  assert.equal(h.all(node => node.props['data-interior'] === 'bank').length, 1)
})

test('a disabled campaign outside Dev never restores an open demo or responds to simulation actions', async t => {
  const localStorage = { getItem: () => JSON.stringify(bankModule.createBankStore({ storage: null }).loadScenario('beta')) }
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage } })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor)
    else Reflect.deleteProperty(globalThis, 'window')
  })
  const h = await mountPage(t, undefined, undefined, undefined, { devTools: false })
  await h.select('La banque')
  await h.devAction('memebank', 'open')
  assert.equal(h.byClass('enter-depot').filter(node => node.tag === 'button').length, 0)
  assert.match(h.text(h.dock()), /Campagne inactive/)
  assert.match(h.text(h.dock()), /Visiter Memebank/)
})

test('bank curiosity still unlocks the existing entrance and Escape leaves its interior alone', async t => {
  const h = await mountPage(t)
  await h.select('La banque')
  h.assertDetail('memebank')
  assert.match(h.text(h.dock()), new RegExp(`Curiosité · 0 / ${bankModule.BANK_GOALS.curiosity} visites`))
  assert.equal(h.byClass('enter-depot').filter(node => node.tag === 'button').length, 0, 'The closed bank offers no simulation button')
  assert.equal(devToolsModule.devSections()[0].id, 'memebank', 'The selected place comes first in the dev panel')
  const cameraCalls = [...h.cameraCalls]
  for (let count = 1; count <= bankModule.BANK_GOALS.curiosity; count++) {
    await h.devAction('memebank', 'visit')
    assert.equal(h.navigations.length, 0, 'Simulating curiosity never enters the bank directly')
    assert.equal(h.byClass('place-detail').length, 1)
    if (count < bankModule.BANK_GOALS.curiosity) assert.match(h.text(h.dock()), new RegExp(`Curiosité · ${count} /`))
  }
  assert.deepEqual(h.cameraCalls, cameraCalls)
  assert.equal(h.byClass('bank-curiosity').length, 0)
  const enter = h.byClass('enter-depot')[0]
  assert.match(h.text(enter), /Entrer dans la banque/)
  assert.equal(h.focused(), enter)
  assert.match(h.text(h.byClass('game-live')[0]), /Le rideau se lève/)
  await h.click(enter)
  assert.deepEqual(h.navigations, [{ path: '/macomisyon', query: { lieu: 'bank' } }])
  assert.equal(h.all(node => node.props['data-interior'] === 'bank').length, 1)
  const event = await h.keydown()
  assert.equal(event.prevented, false)
  assert.equal(event.stopped, false)
  assert.equal(h.route.query.lieu, 'bank')
  assert.equal(h.selected(), 'memebank')
})

test('the car marker only appears while selected, including selection before world startup', async t => {
  const h = harness()
  let callbacks
  let worldSelected
  const map = h.compile('../../components/macomisyon/JarryMap.client.vue', {
    './GameIcon.vue': { default: icon },
    '../../lib/macomisyon/places.js': placesModule,
    '../../lib/macomisyon/jarry-world.js': {
      createJarryWorld(_surface, next) {
        callbacks = next
        return { setPaused() {}, setActive() {}, setRepaired() {}, setScoloReady() {}, setBankState() {}, setSelected(id) { worldSelected = id }, dispose() {} }
      },
    },
  })
  const selected = Vue.ref('kokolo')
  const selections = []
  const app = h.renderer.createApp({ setup: () => () => Vue.h(map, { selected: selected.value, onSelect: id => selections.push(id) }) })
  app.mount(h.root)
  t.after(() => app.unmount())
  await new Promise(resolve => setImmediate(resolve))
  await Vue.nextTick()
  assert.equal(worldSelected, 'kokolo')
  callbacks.onLabels(placesModule.places.map((place, index) => ({ id: place.id, x: 80 * index, y: 80, visible: true })))
  await Vue.nextTick()
  const marker = id => h.all(node => node.props['data-project'] === id)[0]
  assert.ok(marker('kokolo'))
  await h.click(marker('kokolo'))
  assert.deepEqual(selections, ['kokolo'])
  selected.value = 'maggma-studio'
  await Vue.nextTick()
  assert.equal(marker('kokolo'), undefined)
  assert.ok(marker('maggma-studio'))
  assert.ok(marker('omasla'))
  assert.ok(marker('slop-ou-pwop'))
  assert.equal(h.byClass('jarry-marker').length, placesModule.places.length - 1)
  callbacks.onSelect('kokolo')
  assert.deepEqual(selections, ['kokolo', 'kokolo'])
})


test('Scolo opens without WebGL and returns to the selected house without advancing the demo', async t => {
  const h = await mountPage(t)
  h.callbacks.onError()
  await Vue.nextTick()
  const writes = [...h.storageWrites]
  const button = label => h.all(node => node.tag === 'button' && h.text(node) === label)[0]
  const place = placesModule.places.find(item => item.id === 'scolo')
  assert.doesNotMatch(place.name + place.description, /Scolo|BÈT|marvinl/i)
  await h.select(place.name)
  await h.click(button('Entrer dans la maison'))
  assert.equal(h.route.query.lieu, 'scolo')
  assert.equal(h.all(node => node.props['data-interior'] === 'scolo').length, 1)
  await h.click(h.byClass('world-back')[0])
  assert.equal(h.route.query.lieu, undefined)
  assert.equal(h.selected(), 'scolo')
  assert.equal(h.focused(), button('Entrer dans la maison'))
  assert.deepEqual(h.storageWrites, writes)
})

const openStudio = {
  open: true, project: { title: 'Projet secret', description: '', action: '', url: 'https://example.test' }, photos: [], total: 0, seed: 1, counts: null,
  stages: [{ id: 'reviews', label: 'Lumière', title: 'La lumière', goal: 2 }, { id: 'spots', label: 'Repérages', title: 'Le mur', goal: 5 }],
}

test('the closed studio keeps its padlock, offers no simulation and ignores a direct link', async t => {
  const h = await mountPage(t)
  const place = placesModule.places.find(item => item.id === 'shootareas')
  await h.select(place.name)
  h.assertDetail('shootareas')
  assert.match(h.text(h.dock()), /La porte est encore fermée/)
  assert.equal(h.byClass('enter-depot').length, 0)
  assert.equal(h.byClass('closed-place').length, 1)
  assert.ok(!devToolsModule.devSections().some(section => section.id === 'studio'))
})

test('a direct link to the studio waits for the door, then enters or lands on its place', async t => {
  await t.test('open', async t => {
    const h = await mountPage(t, undefined, undefined, undefined, { query: { lieu: 'studio' }, readStudio: () => openStudio })
    assert.equal(h.all(node => node.props['data-interior'] === 'studio').length, 1)
    assert.equal(h.byClass('jarry-map').length, 0, 'The map does not load behind the studio')
    assert.deepEqual(h.navigations, [])
  })
  for (const [name, readStudio] of [['closed', () => ({ open: false })], ['unreachable', () => { throw new Error('offline') }]]) {
    await t.test(name, async t => {
      const h = await mountPage(t, undefined, undefined, undefined, { query: { lieu: 'studio' }, readStudio })
      assert.equal(h.all(node => node.props['data-interior']).length, 0)
      assert.deepEqual(h.navigations, [{ path: '/macomisyon', query: {} }])
      assert.match(h.text(h.byClass('project-dock')[0]), /La porte est encore fermée/)
    })
  }
})

test('the open studio names its project inside only, and simulates its stages from the Dev panel', async t => {
  const h = await mountPage(t, undefined, undefined, undefined, { readStudio: () => openStudio })
  await h.select('La maison sur l’eau')
  assert.doesNotMatch(h.text(h.root), /Projet secret/)
  await h.devAction('studio', 'reviews-add')
  await h.click(h.byClass('enter-depot')[0])
  assert.equal(h.route.query.lieu, 'studio')
  const inside = () => h.all(node => node.props['data-interior'] === 'studio')[0]
  assert.match(h.text(inside()), /Projet secret/)
  assert.deepEqual([inside().props['data-done'], inside().props['data-simulated']], [0, true])
  await h.devAction('studio', 'reviews-add')
  assert.equal(inside().props['data-done'], 1)
  await h.devAction('studio', 'ready')
  assert.equal(inside().props['data-done'], 2)
  await h.devAction('studio', 'live')
  assert.deepEqual([inside().props['data-done'], inside().props['data-simulated']], [0, false])
  await h.click(h.byClass('world-back')[0])
  assert.equal(h.selected(), 'shootareas')
  assert.equal(h.focused(), h.byClass('enter-depot')[0])
})

test('the journal only accepts known interiors and names the two external projects directly', () => {
  const { describePlaces, journalPath, journalUrl, journalPlace, places } = placesModule
  const list = describePlaces({})
  assert.deepEqual(list, places)
  assert.equal(journalUrl(['bank']), journalPath)
  assert.equal(journalUrl('https://example.test/'), journalPath)
  assert.equal(journalPlace(list, undefined), undefined)
  assert.deepEqual(list.filter(place => place.kind === 'external').map(place => place.name), ['MAGGMA Studio', 'Slop ou Pwòp'])
  assert.equal(journalPlace(list, 'slop-ou-pwop'), undefined)
  for (const place of list) {
    const link = journalUrl(place.interior)
    assert.doesNotMatch(place.name + place.description + link, /scolo|memebank|quilivreou|shootareas|zikak|omasla|kokolo/i)
    if (!place.interior) continue
    const alias = new URL(link, 'https://example.test').searchParams.get('lieu')
    assert.equal(journalPlace(list, alias), place)
    assert.equal(journalPlace(list, place.interior), place)
  }
  assert.equal(journalPlace(list, 'bank').available, false)
  const updated = describePlaces({ houseReady: true, bankUnlocked: true, depotRepaired: true })
  assert.match(journalPlace(updated, 'maison').description, /À louer/)
  assert.match(journalPlace(updated, 'depot-q').description, /camionnette/)
  assert.equal(journalPlace(updated, 'bank').available, true)
  assert.equal(journalPlace(places, 'bank').available, false)
})

test('the record shop only opens with a confirmed door and restores the map on exit', async t => {
  const h = await mountPage(t, undefined, undefined, undefined, { readDoor: () => ({ open: true }) })
  await h.select('Le disquaire')
  h.assertDetail('disquaire')
  assert.doesNotMatch(h.text(h.root), /stayconnect/i)
  assert.ok(h.marker('disquaire').props.class.includes('is-open'))
  await h.click(h.byClass('enter-depot')[0])
  assert.equal(h.route.query.lieu, 'disquaire')
  assert.equal(h.byClass('journal-link')[0].props.href, '/macomisyon/sans-carte?lieu=disquaire')
  assert.deepEqual(h.events.filter(e => e.place === 'disquaire').map(e => e.name), ['mm_place', 'mm_enter'])
  await h.click(h.byClass('world-back')[0])
  assert.equal(h.selected(), 'disquaire')
  assert.equal(h.focused(), h.byClass('enter-depot')[0])
})

test('direct record shop links wait for the door, even when it fails', async t => {
  for (const [name, readDoor] of [['open', () => ({ open: true })], ['closed', () => ({ open: false })], ['offline', () => { throw new Error('offline') }]]) {
    await t.test(name, async t => {
      const h = await mountPage(t, undefined, undefined, undefined, { query: { lieu: 'disquaire' }, readDoor })
      const open = name === 'open'
      assert.equal(h.all(node => node.props['data-interior'] === 'disquaire').length, open ? 1 : 0)
      if (open) assert.equal(h.byClass('jarry-map').length, 0)
      else {
        assert.match(h.text(h.byClass('project-dock')[0]), /La boutique est fermée/)
        assert.deepEqual(h.navigations, [{ path: '/macomisyon', query: {} }])
      }
    })
  }
})

test('one map load, explicit selection sources and an actual ready interior before return', async t => {
  const h = await mountPage(t)
  h.callbacks.onReady()
  await h.mapSelect('maggma-studio')
  await h.click(h.byClass('enter-depot')[0])
  await h.select('La maison aux cartons')
  await h.click(h.byClass('enter-depot')[0])
  assert.equal(h.events.filter(e => e.name === 'mm_enter').length, 0)
  const room = h.all(node => node.props['data-interior'] === 'scolo')[0]
  room.props.onReady()
  await Vue.nextTick()
  room.props.onReady()
  await h.click(h.byClass('world-back')[0])
  assert.deepEqual(h.events.map(e => [e.name, e.source ?? e.reason ?? e.project]), [
    ['mm_map_ready', undefined], ['mm_place', 'map'], ['mm_project', 'maggma-studio'],
    ['mm_place', 'list'], ['mm_enter', 'card'], ['mm_leave', 'world'],
  ])
})
