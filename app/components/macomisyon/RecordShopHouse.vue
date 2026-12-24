<script setup>
import GameIcon from './GameIcon.vue'
import RecordShopMission from './RecordShopMission.vue'
import { milestone } from '../../lib/macomisyon/record-shop/model.js'

const emit = defineEmits(['ready', 'unavailable', 'closed'])
const { interact, projectLink } = useMacomisyonTracking()
const shop = shallowRef(null)
const canvas = ref(null)
const index = ref(0)
const placed = ref(false)
const failed = ref(false)
const current = computed(() => shop.value?.releases[index.value])
const releaseLink = ref(null)
const placeButton = ref(null)
let world, timer, placements = 0
const controller = new AbortController()

async function flip(direction) {
  const size = shop.value?.releases.length ?? 0
  if (!world || size < 2) return
  const restore = releaseLink.value && document.activeElement === releaseLink.value
  index.value = (index.value + direction + size) % size
  placed.value = false
  world.show(index.value, direction)
  if (restore) {
    await nextTick()
    placeButton.value?.focus({ preventScroll: true })
  }
}
async function place(travel = 0) {
  if (!world || !current.value || placed.value) return
  const restore = document.activeElement === placeButton.value
  world.place(travel)
  placed.value = true
  const step = milestone(++placements)
  if (step) interact('step', step)
  if (restore) {
    await nextTick()
    releaseLink.value?.focus({ preventScroll: true })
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
    if (!shop.value.releases.length && next.releases.length) {
      shop.value = next
      world?.refill(next.releases)
    } else shop.value = { ...next, releases: shop.value.releases }
    world?.update(shop.value)
  } catch { /* Leave the last confirmed reading intact. */ }
}
onMounted(async () => {
  try {
    const [feed, { createRecordShop }] = await Promise.all([read(), import('../../lib/macomisyon/record-shop/world.js'), document.fonts.load('36px Tanker').catch(() => {})])
    if (controller.signal.aborted) return
    if (!feed.open) return emit('closed')
    shop.value = feed
    world = createRecordShop(canvas.value, { shop: feed, onFlip: flip, onPlace: place, onAvailability: availability })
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
  <section class="depot-q record-shop" aria-label="Le disquaire">
    <div v-if="failed" class="depot-fallback" role="status"><GameIcon name="vinyl" />Ouverture du disquaire dans le carnet…</div>
    <div class="counter" @keydown.left.prevent="flip(-1)" @keydown.right.prevent="flip(1)">
      <div class="shop-scene">
        <canvas ref="canvas" role="img" aria-label="Un bac de disques à gauche, une platine à droite. Les inscriptions allument l’enseigne." />
      </div>
      <template v-if="current">
        <p class="hint gesture">{{ placed ? "Disque posé ! Ouvre sa fiche ou choisis le suivant." : "Glisse le disque sur la platine ou touche la pochette." }}</p>
        <div class="selector" role="group" aria-label="Dans les bacs">
          <button type="button" class="browse" aria-label="Pochette précédente" :disabled="shop.releases.length < 2" @click="flip(-1)"><GameIcon name="back" /></button>
          <div class="sleeve" aria-live="polite" aria-atomic="true">
            <span class="number">{{ index + 1 }} / {{ shop.releases.length }}</span>
            <div class="credit"><strong>{{ current.title }}</strong><span>{{ current.artist }}</span></div>
            <span v-if="placed" class="depot-sr-only">Sur la platine</span>
          </div>
          <button type="button" class="browse" aria-label="Pochette suivante" :disabled="shop.releases.length < 2" @click="flip(1)"><GameIcon name="arrow" /></button>
          <button v-if="!placed" ref="placeButton" type="button" class="record-action" @click="place()"><GameIcon name="vinyl" />Poser le disque</button>
          <a v-else ref="releaseLink" class="record-action" v-bind="projectLink(current.url, 'project', 'release')" target="_blank" rel="noopener noreferrer">
            Voir la sortie sur {{ shop.project.title }}<GameIcon name="external" :size="17" /><span class="depot-sr-only"> (nouvel onglet)</span>
          </a>
        </div>
      </template>
      <p v-else-if="shop" class="hint">Les sorties sont indisponibles pour le moment. Repasse un peu plus tard.</p>
    </div>
    <RecordShopMission v-if="shop" :shop="shop" />
  </section>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.record-shop { position: static; display: flex; flex-direction: column; min-height: 0; overflow: auto; overscroll-behavior: contain; background: #fae3ba; }
.counter { flex: 1 0 auto; display: flex; flex-direction: column; align-items: center; padding: 0 14px 14px; color: var(--depot-ink); background: linear-gradient(#f3d9ac, #f8ebce 70%, #f6e8c8); }
.shop-scene { flex: 1 0 auto; position: relative; width: 100%; min-height: min(60vw, 260px); }
.shop-scene canvas { display: block; position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; cursor: grab; }
.shop-scene canvas:active { cursor: grabbing; }
.hint { color: var(--depot-ink); text-align: center; text-wrap: balance; font-size: 14px; line-height: 1.4; margin: 0 0 10px; }
.selector { display: grid; width: min(100%, 714px); grid-template-columns: auto 1fr auto minmax(200px, auto); align-items: center; gap: 12px; }
.sleeve { display: flex; align-items: center; gap: 18px; min-width: 0; }
.number { font-size: 13px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
.credit { flex: 1; display: grid; line-height: 1.25; overflow-wrap: anywhere; font-size: 14px; }
.credit strong { font-size: 19px; }
.selector :is(a,button) { display: flex; align-items: center; justify-content: center; min-height: 46px; gap: 8px; padding: 8px 12px; font-weight: 700; font-size: 14px; color: var(--depot-ink); border: 1px solid currentColor; }
.selector :is(a,button):focus-visible { outline: 3px solid var(--depot-ink); outline-offset: 3px; }
.selector .browse { background: transparent; width: 46px; }
.selector .record-action { background: var(--depot-ink); color: var(--depot-sand); border-color: var(--depot-ink); text-align: center; }
.selector .record-action:is(a) { text-decoration: underline; text-underline-offset: 4px; }
.selector .browse:hover { background: #ffe193; }
.selector .record-action:hover { background: #30524b; }
@media (max-width: 700px) {
  .selector { grid-template-columns: auto 1fr auto; gap: 10px; }
  .sleeve { gap: 10px; }
  .selector .record-action { grid-column: 1/-1; }
  .hint { font-size: 13px; }
  .credit strong { font-size: 16px; }
  .number { font-size: 12px; }
}
@media (max-width: 700px) and (max-height: 740px) {
  .shop-scene { min-height: 146px; }
  .counter { padding: 0 10px 8px; }
  .hint { margin-bottom: 5px; font-size: 12px; }
  .selector { gap: 6px; }
  .selector :is(a,button) { min-height: 44px; }
}
@media (max-height: 610px) and (max-width: 700px) {
  .gesture { display: none; }
}
@media (max-height: 550px) and (orientation: landscape) {
  .record-shop { display: grid; grid-template-columns: 1fr minmax(270px, 36%); }
  .counter { padding: 4px 10px 10px; }
  .shop-scene { min-height: 120px; }
  .hint { margin-bottom: 6px; font-size: 13px; }
  .selector { gap: 6px; }
  .selector .record-action { padding: 8px; font-size: 13px; line-height: 1.15; }
  .sleeve { gap: 8px; }
  .credit strong { font-size: 16px; }
}
</style>
