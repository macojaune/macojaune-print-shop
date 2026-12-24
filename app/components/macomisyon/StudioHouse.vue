<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import GameIcon from './GameIcon.vue'
import StudioSpot from './StudioSpot.vue'
import StudioStage from './StudioStage.vue'
import { createPhotoRoll, studioReady } from '../../lib/macomisyon/studio/model.js'

const { projectLink, interact } = useMacomisyonTracking()
const props = defineProps({
  project: { type: Object, required: true },
  stages: { type: Array, required: true },
  photos: { type: Array, required: true },
  total: { type: Number, default: 0 },
  seed: { type: Number, default: 0 },
  more: { type: Function, default: async () => [] },
  simulated: Boolean,
})
const emit = defineEmits(['unavailable', 'ready'])

// One remark per pose of the model, in the order of the scene.
const remarks = ['Raté, il a cligné des yeux.', 'Il regardait ailleurs.', 'Il a bâillé. Évidemment.', 'Il est sorti du cadre.', 'De dos. C’est un choix.', 'Maintenant, il boude.']
// The feed may refresh during a visit. The roll keeps the draw it started with.
const seed = props.seed
const roll = createPhotoRoll(props.photos, offset => props.more(seed, offset))
const scene = ref(null)
const shots = ref(0)
// The first photo already hangs, as an example. Then each one takes the oldest place.
const line = ref(Array.from({ length: 6 }, (_, slot) => slot || !props.photos.length ? null : { ...roll.next(), slot }))
const latest = ref(line.value[0])
const hanging = computed(() => line.value.filter(Boolean))
const hungIds = () => hanging.value.map(photo => photo.id)
const ready = computed(() => studioReady(props.stages))
const doneCount = computed(() => props.stages.filter(stage => stage.completed).length)
const remark = computed(() => shots.value ? remarks[shots.value % remarks.length]
  : ready.value ? 'Silence, on tourne !' : 'Le pélican pose. À toi !')
let lastShot = -Infinity
function shoot() {
  const now = performance.now()
  // Spaced flashes also stay comfortable for light-sensitive visitors.
  if (panel.value || !loaded.value || now - lastShot < 900) return
  lastShot = now
  shots.value++
  const photo = roll.next(hungIds())
  if (!photo) return
  const slot = shots.value % line.value.length
  latest.value = { ...photo, slot }
  line.value = line.value.map((hung, index) => index === slot ? latest.value : hung)
  scene.value?.shoot({ slot, photo: photo.photo })
  interact('photo')
  prepare()
}
function prepare() {
  const next = roll.peek(hungIds())
  if (next) scene.value?.preload(next.photo)
}
function start() {
  loaded.value = true
  unavailable.value = false
  emit('ready')
  roll.refill()
  prepare()
}

const panel = ref(null)
const selected = ref(null)
const stage = computed(() => props.stages.find(item => item.id === selected.value))
const spot = computed(() => line.value[selected.value])
const heading = ref(null)
const stagesButton = ref(null)
const loaded = ref(false)
const unavailable = ref(false)
watch(unavailable, value => emit('unavailable', value))
let trigger
async function open(name, id = null) {
  if (!panel.value) trigger = document.activeElement
  selected.value = id
  panel.value = name
  if (name === 'stage') interact('step', id)
  else interact(name === 'stages' ? 'inventory' : name)
  await nextTick()
  heading.value?.focus({ preventScroll: true })
}
async function close() {
  selected.value = null
  panel.value = null
  await nextTick()
  const target = trigger?.isConnected && trigger !== document.body ? trigger : stagesButton.value
  target?.focus({ preventScroll: true })
}
function escape(event) {
  if (!panel.value) return
  event.stopPropagation()
  close()
}
const bar = computed(() => ({ stages: props.project.title, stage: 'Étape', spot: 'Polaroid', prints: 'Le fil', project: 'Le projet' })[panel.value])
</script>

<template>
  <section class="depot-q studio-house" :data-completed="doneCount" :data-ready="ready" :data-shots="shots" aria-label="La maison sur l’eau" @keydown.esc="escape">
    <div class="depot-viewport" :inert="!!panel">
      <MacomisyonStudioDiorama
        ref="scene" :stages="stages" :photos="line.map(item => item?.photo ?? null)" :used="shots > 0"
        :selected="stage?.id" :paused="!!panel" @select="id => open('stage', id)" @print="slot => open('spot', slot)"
        @shoot="shoot" @ready="start" @error="unavailable = true"
      />
      <div v-if="unavailable" class="depot-fallback" role="status"><GameIcon name="camera" /><p>La 3D est indisponible. Ouverture du studio dans le carnet…</p></div>
      <Teleport v-if="loaded && !unavailable && !panel" to="#studio-tools">
        <div class="house-tools">
          <button type="button" aria-label="Zoomer dans le studio" @click="scene?.zoomBy(1.22)"><GameIcon name="plus" /></button>
          <button type="button" aria-label="Dézoomer dans le studio" @click="scene?.zoomBy(1 / 1.22)"><GameIcon name="minus" /></button>
          <button type="button" aria-label="Recentrer le studio" @click="scene?.resetView()"><GameIcon name="locate" /></button>
        </div>
      </Teleport>
    </div>

    <footer class="depot-dock" :inert="!!panel">
      <div class="depot-status">
        <div>
          <h2 aria-live="polite">{{ remark }}</h2>
          <button v-if="latest" type="button" class="latest" @click="open('spot', latest.slot)"><span>Dernière photo : <b>{{ latest.title }}</b></span></button>
        </div>
      </div>
      <div class="depot-dock-actions">
        <button id="studio-shutter" type="button" class="depot-action" aria-label="Prendre une photo" :disabled="!loaded" @click="shoot"><GameIcon name="camera" /><span><span class="long">Prendre une </span>photo</span></button>
        <button id="studio-stages" ref="stagesButton" type="button" class="depot-project-button" @click="open('stages')">Étapes <b>{{ doneCount }}/{{ stages.length }}</b></button>
        <button type="button" class="depot-project-button" @click="open('project')">Le projet</button>
      </div>
    </footer>

    <section v-if="panel" class="depot-panel" aria-labelledby="studio-panel-title">
      <header class="depot-panel-bar">
        <span>{{ bar }}</span>
        <button type="button" aria-label="Fermer le panneau" @click="close"><GameIcon name="close" /></button>
      </header>
      <div :key="panel + selected" class="depot-panel-content">
        <template v-if="panel === 'stages'">
          <h2 id="studio-panel-title" ref="heading" tabindex="-1">Les étapes</h2>
          <p>Le studio se remplit à mesure que vous utilisez {{ project.title }}.</p>
          <p v-if="simulated" class="simulation">Simulation locale : ces compteurs ne sont pas réels.</p>
          <div class="depot-inventory">
            <button v-for="item in stages" :key="item.id" type="button" :data-stage="item.id" :data-state="item.completed ? 'completed' : null" @click="open('stage', item.id)">
              <GameIcon v-if="item.completed" name="check" /><i v-else aria-hidden="true" />
              <span class="depot-inventory-copy"><strong>{{ item.title }}</strong><small>{{ item.completed ? 'Fait' : 'À faire' }}<template v-if="item.count !== null"> · {{ item.count }} / {{ item.goal }} {{ item.unit }}</template></small></span>
              <GameIcon name="arrow" />
            </button>
          </div>
        </template>
        <template v-else-if="panel === 'stage' && stage">
          <h2 id="studio-panel-title" ref="heading" tabindex="-1">{{ stage.title }}</h2>
          <StudioStage :stage="stage" :simulated="simulated" />
          <button type="button" class="depot-text-button" @click="open('stages')">Toutes les étapes</button>
        </template>
        <template v-else-if="panel === 'spot' && spot">
          <h2 id="studio-panel-title" ref="heading" tabindex="-1">{{ spot.title }}</h2>
          <StudioSpot :spot="spot" />
          <button type="button" class="depot-text-button" @click="open('prints')">Toutes les photos du fil</button>
        </template>
        <template v-else-if="panel === 'prints'">
          <h2 id="studio-panel-title" ref="heading" tabindex="-1">Sur le fil</h2>
          <p>Chaque photo accroche un lieu au fil. Quand il est plein, la plus ancienne laisse sa place.<template v-if="total > line.length"> Il y a {{ total }} photos à découvrir.</template></p>
          <div class="depot-inventory">
            <button v-for="item in hanging" :key="item.slot" type="button" @click="open('spot', item.slot)">
              <img :src="item.photo" alt="" width="66" height="44">
              <span class="depot-inventory-copy"><strong>{{ item.title }}</strong><small>{{ item.city }}</small></span>
              <GameIcon name="arrow" />
            </button>
          </div>
        </template>
        <template v-else>
          <h2 id="studio-panel-title" ref="heading" tabindex="-1">{{ project.title }}</h2>
          <p>{{ project.description }}</p>
          <a class="depot-action" v-bind="projectLink(project.url, 'project')" target="_blank" rel="noopener noreferrer">{{ project.action }}<GameIcon name="external" /><span class="depot-sr-only"> (nouvel onglet)</span></a>
        </template>
      </div>
    </section>
  </section>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.house-tools { display: flex; }
.house-tools button { display: grid; place-items: center; width: 44px; height: 44px; border-left: 1px solid #ffffff24; touch-action: manipulation; }
.house-tools button:hover { color: #ffcf43; }
.house-tools button:focus-visible { outline: 2px solid #ffcf43; outline-offset: -3px; }
.studio-house { min-height: 0; display: flex; flex-direction: column; background: linear-gradient(#f3dfb4, #f8ead0 55%, #efd3a6); }
.studio-house .depot-viewport { position: relative; inset: auto; flex: 1; min-height: 0; display: flex; flex-direction: column; }
.studio-house .depot-dock { position: relative; height: auto; padding-block: 12px; }
.studio-house .depot-status { margin-bottom: 4px; }
.studio-house .depot-status > div { min-width: 0; }
.latest { display: flex; align-items: center; min-height: 44px; max-width: 100%; padding: 0; border: 0; background: none; color: var(--depot-sand); font-size: 13px; text-align: left; line-height: 1.3; }
.latest b { text-decoration: underline; text-underline-offset: 3px; }
.latest:hover b { color: var(--depot-yellow); }
.studio-house .depot-dock-actions .depot-action { justify-content: center; gap: 8px; padding-inline: 8px; font-size: 14px !important; white-space: nowrap; }
.studio-house .depot-dock-actions .depot-action svg { margin: 0; }
.studio-house .depot-project-button { font-size: 13px !important; white-space: nowrap; }
.depot-project-button b { color: var(--depot-yellow); font-variant-numeric: tabular-nums; }
.studio-house .depot-panel h2 { margin-bottom: 12px; }
.studio-house .depot-panel p { margin-bottom: 12px; }
.studio-house .depot-panel-content { padding: 15px 20px 10px; }
.studio-house .depot-panel-bar { font-size: 13px; }
.studio-house .depot-inventory { margin-bottom: 10px; }
.studio-house .depot-inventory small { font-size: 13px; }
.studio-house .depot-inventory button { min-height: 64px; }
.depot-inventory i { width: 18px; height: 18px; margin: 4px; border: 2px solid currentColor; border-radius: 50%; flex-shrink: 0; }
.depot-inventory img { width: 66px; height: 44px; object-fit: cover; border: 3px solid #fffaf0; }
.studio-house .simulation { padding: 7px 10px; border: 1px dashed var(--depot-yellow); color: var(--depot-yellow); }
@media (min-width: 700px) {
  .studio-house .depot-panel { width: min(370px, 40%); max-height: calc(100% - 36px); }
}
@media (min-width: 900px) {
  .studio-house .depot-status { margin: 0; }
  .studio-house .depot-dock-actions { min-width: 440px; }
}
@media (max-width: 699px) {
  .studio-house .depot-panel { top: auto; bottom: 0; right: 0; width: 100%; max-height: 82%; box-shadow: 0 -6px 26px #081c1644; }
}
@media (max-width: 374px) {
  .depot-action .long { display: none; }
  .depot-action > span::first-letter { text-transform: uppercase; }
}
@media (max-width: 350px) {
  .studio-house .depot-dock-actions { gap: 6px; }
  .studio-house .depot-dock-actions .depot-action { padding: 8px; gap: 6px; }
  .studio-house .depot-project-button { padding: 0 8px; }
}
@media (orientation: landscape) and (max-height: 500px) {
  .studio-house .depot-dock { height: 60px; padding-block: 6px; }
  .studio-house .depot-status { margin: 0; }
  .studio-house .depot-dock-actions { min-width: 0; }
  .latest { display: none; }
}
</style>
