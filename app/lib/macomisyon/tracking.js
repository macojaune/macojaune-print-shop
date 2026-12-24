import { places } from './places.js'

const knownPlaces = new Set(places.map(place => place.id))
const buttons = ['card', 'project', 'stage', 'spot', 'play', 'ranking']
const actions = ['step', 'photo', 'squash', 'inventory', 'project', 'spot', 'prints', 'play']
const steps = new Set([
  'sandale', 'coutelas', 'secret', 'accounts', 'reviews', 'spots',
  'inscrits', 'boutiques', 'retours', 'bonus', 'newsletter', 'applications', 'beta',
  'vinyl-1', 'vinyl-5', 'vinyl-10', 'vinyl-25', 'release',
])

// Keep the anchor usable in server-rendered HTML, including game fragments.
export function projectUrl(href) {
  try {
    const url = new URL(href)
    if (!['https:', 'http:'].includes(url.protocol) || url.searchParams.has('utm_source')) return href
    url.searchParams.set('utm_source', 'macomisyon')
    return url.href
  } catch { return href }
}

export function loadBucket(ms) {
  return ms < 1000 ? 'lt_1s' : ms < 3000 ? '1_3s' : ms < 8000 ? '3_8s' : '8s_plus'
}

function timeBucket(ms) {
  return ms < 10000 ? 'lt_10s' : ms < 30000 ? '10_30s' : ms < 120000 ? '30_120s' : '120s_plus'
}

// One instance per page, never shared across SSR requests. The place comes
// from the actual open door, never from a query parameter or link text.
export function createMacomisyonTracking({ view, send, simulated, now = () => performance.now() }) {
  const counts = new Map()
  let room
  function track(name, data = {}, place = room?.id) {
    send('mm_' + name, {
      view, ...data, ...(place ? { place } : {}),
      ...(place && (simulated(place) || (room?.id === place && room.simulated)) ? { simulation: true } : {}),
    })
  }
  function placeOpen(id, source) {
    if (knownPlaces.has(id) && ['map', 'list', 'card', 'direct'].includes(source)) track('place', { source }, id)
  }
  function visible(show) {
    if (!room) return
    if (room.start !== null) room.elapsed += now() - room.start
    room.start = show ? now() : null
  }
  function leave(reason = 'page') {
    if (!room || !['world', 'list', 'journal', 'switch', 'page'].includes(reason)) return
    const id = room.id
    visible(false)
    track('leave', { reason, duration: timeBucket(room.elapsed) })
    room = null
    return id
  }
  function enter(id, source, show = true) {
    if (!knownPlaces.has(id) || room?.id === id || !['direct', 'list', 'card', 'history'].includes(source)) return
    leave('switch')
    room = { id, start: show ? now() : null, elapsed: 0, simulated: simulated(id) }
    track('enter', { source })
  }
  function interact(action, step) {
    if (!room || !actions.includes(action) || (step !== undefined && !steps.has(step))) return
    const key = [room.id, action, step, simulated(room.id)].join('/')
    const count = (counts.get(key) || 0) + 1
    counts.set(key, count)
    if (count === 1 || count === 5 || count === 20) track('action', { action, step, count })
  }
  function projectLink(href, button = 'project', step, cardId) {
    function exit() {
      const id = cardId ?? room?.id
      if (!knownPlaces.has(id) || !buttons.includes(button)) return
      // Keep every outbound click, even when interaction milestones are capped.
      track('project', { project: id === 'disquaire' ? 'stayconnect' : id, button, step: steps.has(step) ? step : undefined }, id)
    }
    return { href: projectUrl(href), onClick: exit, onAuxclick: event => { if (event.button === 1) exit() } }
  }
  return {
    placeOpen, enter, leave, visible, interact, projectLink,
    cardLink: place => projectLink(place.externalUrl, 'card', undefined, place.id),
    guideClosed: () => track('guide_close'),
    feedback: () => track('feedback'),
    journal: source => {
      if (source === 'link' || source === 'fallback') track('journal', { source })
    },
    mapReady: ms => track('map_ready', { load: loadBucket(ms) }, null),
    mapError: (ms, place) => track('map_error', { load: loadBucket(ms) }, knownPlaces.has(place) ? place : null),
  }
}
