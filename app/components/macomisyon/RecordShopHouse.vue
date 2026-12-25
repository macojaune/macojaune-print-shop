<script setup>
import GameIcon from './GameIcon.vue'
import RecordShopMission from './RecordShopMission.vue'
import { milestone } from '../../lib/macomisyon/record-shop/model.js'

const emit = defineEmits(['ready', 'unavailable', 'closed'])
const { interact, projectLink } = useMacomisyonTracking()
const shop = shallowRef(null)
const canvas = ref(null)
const index = ref(0)
const view = ref('shop')
const browsing = computed(() => view.value === 'bin' || view.value === 'deck')
const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const failed = ref(false)
const current = computed(() => shop.value?.releases[index.value])
const browseButton = ref(null)
const mission = ref(null)
const room = ref(null)
const releaseLink = ref(null)
let beforeCounter = 'shop'
const placeButton = ref(null)
let world, timer, placements = 0
const controller = new AbortController()

async function visit(next, at = index.value) {
  if (!world || (!current.value && (next === 'bin' || next === 'deck'))) return
  const previous = view.value
  const paging = document.activeElement?.classList.contains('browse')
  if (next === 'counter') {
    beforeCounter = previous
    interact('inventory')
  }
  view.value = next
  index.value = at
  world.visit(next, at)
  await nextTick()
  if (view.value !== next) return
  room.value?.scrollTo(0, 0)
  if (next === 'counter') mission.value?.focusCounter()
  else if (previous === 'counter') mission.value?.focusTrigger()
  else if (next === 'shop') browseButton.value?.focus({ preventScroll: true })
  else if (next === 'deck') releaseLink.value?.focus({ preventScroll: true })
  else if (!paging) placeButton.value?.focus({ preventScroll: true })
}
function flip(direction) {
  const size = shop.value?.releases.length
  if (!size || view.value === 'counter') return
  const target = browsing.value ? index.value + direction : direction > 0 ? 0 : -1
  visit('bin', (target + size) % size)
}
function place() {
  if (!current.value || view.value === 'deck') return
  visit('deck')
  const step = milestone(++placements)
  if (step) interact('step', step)
}
function back() {
  if (view.value !== 'shop') visit(view.value === 'counter' ? beforeCounter : 'shop')
}
function tap(target) {
  if (view.value === 'counter') return
  if (target === 'counter') visit('counter')
  else if (target === 'deck') place()
  else if (typeof target === 'number') {
    if (view.value === 'bin' && index.value === target) place()
    else visit('bin', target)
  }
}
function availability(ready) {
  failed.value = !ready
  emit('unavailable', !ready)
  if (ready) emit('ready')
}

const read = () => $fetch('/api/macomisyon/record-shop', { signal: controller.signal, timeout: 8000, retry: 0 })
// Keep the visitor's crate in order while refreshing the sign after signup.
async function update() {
  if (document.hidden || !shop.value) return
  try {
    const next = await read()
    if (controller.signal.aborted) return
    if (!next.open) return emit('closed')
    shop.value = shop.value.releases.length ? { ...next, releases: shop.value.releases, atlas: shop.value.atlas } : next
    world?.update(shop.value)
  } catch { /* Leave the last confirmed reading intact. */ }
}
onMounted(async () => {
  try {
    const [feed, { createRecordShop }] = await Promise.all([read(), import('../../lib/macomisyon/record-shop/world.js'), document.fonts.load('36px Tanker').catch(() => {})])
    if (controller.signal.aborted) return
    if (!feed.open) return emit('closed')
    shop.value = feed
    world = createRecordShop(canvas.value, { shop: feed, onFlip: flip, onTap: tap, onAvailability: availability })
    availability(true)
    timer = setInterval(update, 300000)
    document.addEventListener('visibilitychange', update)
  } catch {
    if (!controller.signal.aborted) availability(false)
  }
})
onBeforeUnmount(() => {
  controller.abort()
  clearInterval(timer)
  document.removeEventListener('visibilitychange', update)
  world?.dispose()
})
</script>

<template>
  <section ref="room" class="depot-q record-shop" :data-view="view" aria-label="Le disquaire" @keydown.left.prevent="flip(-1)" @keydown.right.prevent="flip(1)" @keydown.esc.stop="back">
    <div v-if="failed" class="depot-fallback" role="status"><GameIcon name="vinyl" />Ouverture du disquaire dans le carnet…</div>
    <div class="counter">
      <div class="shop-scene">
        <canvas ref="canvas" role="img" aria-label="Les bacs de disques devant toi, le disquaire au fond à gauche, la platine et les enceintes à droite." />
        <button v-if="browsing" class="back-shop" type="button" @click="back"><GameIcon name="back" />Toute la boutique</button>
      </div>
      <template v-if="view === 'shop'">
        <div v-if="current" class="selector">
          <p class="hint">Choisis une pochette ou passe au comptoir.</p>
          <button ref="browseButton" type="button" class="record-action" @click="visit('bin')"><GameIcon name="vinyl" />Fouiller les bacs</button>
        </div>
        <p v-else-if="shop" class="hint">Les sorties sont indisponibles pour le moment. Repasse un peu plus tard.</p>
      </template>
      <div v-else-if="browsing" class="reader" role="group" aria-label="Dans les bacs">
        <div class="paging">
          <button type="button" class="browse" aria-label="Pochette précédente" :disabled="shop.releases.length < 2" @click="flip(-1)"><GameIcon name="back" /></button>
          <div class="credit" aria-live="polite" aria-atomic="true">
            <span class="number">{{ view === 'deck' ? 'Sur la platine' : 'Bac' }} {{ index + 1 }} / {{ shop.releases.length }}</span>
            <strong>{{ current.title }}</strong>
            <span>{{ current.artist }} · <time :datetime="current.date">{{ date.format(new Date(current.date)) }}</time></span>
          </div>
          <button type="button" class="browse" aria-label="Pochette suivante" :disabled="shop.releases.length < 2" @click="flip(1)"><GameIcon name="arrow" /></button>
        </div>
        <div class="controls">
          <button v-if="view === 'bin'" ref="placeButton" type="button" class="record-action" @click="place"><GameIcon name="vinyl" />Poser le disque</button>
          <button v-else type="button" class="record-action" @click="visit('bin')"><GameIcon name="back" />Retour au bac</button>
          <a ref="releaseLink" class="release" v-bind="projectLink(current.url, 'project', 'release')" target="_blank" rel="noopener noreferrer">
            Voir la sortie<GameIcon name="external" /><span class="depot-sr-only"> sur {{ shop.project.title }} (nouvel onglet)</span>
          </a>
        </div>
      </div>
    </div>
    <RecordShopMission v-if="shop" ref="mission" :shop="shop" :compact="browsing" :panel="view === 'counter'" @counter="visit('counter')" @back="back" />
  </section>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.record-shop { position: static; display: flex; flex-direction: column; min-height: 0; overflow: auto; overscroll-behavior: contain; background: #fae3ba; }
.counter { flex: 1 0 auto; display: flex; flex-direction: column; align-items: center; padding-bottom: 10px; color: var(--depot-ink); background: linear-gradient(#f3d9ac, #f8ebce 70%, #f6e8c8); }
.shop-scene { flex: 1 0 auto; position: relative; width: 100%; min-height: min(60vw, 260px); }
.shop-scene canvas { display: block; position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; cursor: grab; }
.shop-scene canvas:active { cursor: grabbing; }
.hint { color: var(--depot-ink); text-align: center; text-wrap: balance; font-size: 14px; line-height: 1.4; margin: 0; }
.selector, .reader, .paging, .controls { display: flex; justify-content: center; gap: 18px; align-items: center; }
.counter :is(a, button) { display: flex; align-items:center; justify-content:center; padding: 8px 13px; gap: 8px; min-height:44px; font-size:14px; font-weight:700; border: 1px solid currentColor; text-align:center; }
.counter :is(a, button):focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
.counter .record-action { background:var(--depot-ink); color:var(--depot-sand); border-color: var(--depot-ink); }
.counter .record-action:focus-visible { outline-color: var(--depot-ink); }
.counter .record-action:hover { background:#30524b; }
.counter .back-shop { position: absolute; top: 10px; left: 10px; background: var(--depot-sand); color: var(--depot-ink); }
.counter .browse, .release { background:transparent; color:var(--depot-ink); }
.counter .browse { width:46px; }
.counter :is(.browse, .release, .back-shop):hover { background:#ffe193; }
.reader { padding: 10px 12px 2px; width: 100%; gap: clamp(16px, 3vw, 52px); }
.paging { width: min(45%, 460px); }
.controls { gap:10px; }
.credit { flex:1; display:grid; line-height:1.3; overflow-wrap:anywhere; font-size:15px; text-align:center; }
.credit strong { font-size:22px; }
.number { font-size:12px; font-weight:600; font-variant-numeric:tabular-nums; }
[data-view="counter"] .counter { padding:0; }
[data-view="counter"] .shop-scene { min-height:124px; }
[data-view="counter"] canvas { cursor:default; }
@media (min-width: 760px), (orientation:landscape) and (max-height:550px) {
  .record-shop[data-view="counter"] { display:grid; grid-template-columns:1fr minmax(350px, 40%); }
}
@media (max-width: 800px), (orientation:landscape) and (max-height:550px) {
  .reader { flex-direction:column; gap: 10px; }
  .paging, .controls { width:min(100%, 470px); gap:8px; }
  .controls > * { flex:1; }
  .credit { font-size:14px; }
  .credit strong { font-size:20px; }
  .hint { max-width: 50%; font-size: 13px; }
  .selector { gap: 6px; justify-content: space-evenly; }
  .counter :is(a,button) { font-size:13px; padding: 6px 8px; gap:5px; }
}
@media (orientation:landscape) and (max-height:550px) {
  .record-shop:not([data-view="counter"]) { display:grid; grid-template-columns:1fr minmax(275px, 36%); }
  .counter { min-width:0; padding-bottom:6px; }
  .shop-scene { min-height:120px; }
  .reader { padding:4px 8px; gap:4px; }
  .credit { font-size:12px; }
  .credit strong { font-size:16px; }
  .counter .back-shop { left:5px; top:5px; max-width:24%; font-size:12px; }
}
</style>
