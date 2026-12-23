<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import GameIcon from './GameIcon.vue'
import StudioSpot from './StudioSpot.vue'
import StudioStage from './StudioStage.vue'
import { studioReady } from '../../lib/macomisyon/studio/model.js'

const props = defineProps({
  project: { type: Object, required: true },
  stages: { type: Array, required: true },
  spots: { type: Array, required: true },
  simulated: Boolean,
})
const emit = defineEmits(['unavailable', 'ready'])

// One remark per pose of the model, in the order of the scene.
const remarks = ['Raté, il a cligné des yeux.', 'Il regardait ailleurs.', 'Il a bâillé. Évidemment.', 'Il est sorti du cadre.', 'De dos. C’est un choix.', 'Maintenant, il boude.']
// The feed may refresh during a visit. Prints keep the list they started with.
const spots = props.spots
const scene = ref(null)
const shots = ref(0)
const taken = ref(spots.length ? [0] : [])
const current = ref(spots.length > 1 ? 1 : 0)
const backdrop = computed(() => spots[current.value])
const ready = computed(() => studioReady(props.stages))
const doneCount = computed(() => props.stages.filter(stage => stage.completed).length)
const remark = computed(() => shots.value ? remarks[shots.value % remarks.length]
  : ready.value ? 'Silence, on tourne !' : 'Le pélican est prêt. Toi ?')
let lastShot = -Infinity
function shoot() {
  const now = performance.now()
  // Spaced flashes also stay comfortable for light-sensitive visitors.
  if (panel.value || !loaded.value || now - lastShot < 900) return
  lastShot = now
  const shot = current.value
  // Unseen places come first, then the backdrops start over.
  const order = spots.map((_, step) => (shot + step + 1) % spots.length)
  const next = order.find(index => index !== shot && !taken.value.includes(index)) ?? order[0] ?? 0
  if (spots.length && !taken.value.includes(shot)) taken.value = [...taken.value, shot]
  current.value = next
  shots.value++
  scene.value?.shoot(shot, next)
}

const panel = ref(null)
const selected = ref(null)
const stage = computed(() => props.stages.find(item => item.id === selected.value))
const spot = computed(() => spots[selected.value])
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
const bar = computed(() => ({ stages: props.project.title, stage: 'Étape', spot: 'Tirage', prints: 'Le fil', project: 'Le projet' })[panel.value])
</script>

<template>
  <section class="depot-q studio-house" :data-completed="doneCount" :data-ready="ready" :data-shots="shots" aria-label="La maison sur l’eau" @keydown.esc="escape">
    <div class="depot-viewport" :inert="!!panel">
      <MacomisyonStudioDiorama
        ref="scene" :stages="stages" :photos="spots.map(item => item.photo)" :current="current" :taken="taken"
        :selected="stage?.id" :paused="!!panel" @select="id => open('stage', id)" @print="index => open('spot', index)"
        @shoot="shoot" @ready="loaded = true; unavailable = false; emit('ready')" @error="unavailable = true"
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
          <button v-if="backdrop" type="button" class="backdrop" @click="open('spot', current)"><span>Au fond : <b>{{ backdrop.title }}</b></span></button>
        </div>
      </div>
      <div class="depot-dock-actions">
        <button id="studio-shutter" type="button" class="depot-action" :disabled="!loaded" @click="shoot"><GameIcon name="camera" />Déclencher</button>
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
          <StudioSpot :spot="spot" :src="spot.photo" />
          <button type="button" class="depot-text-button" @click="open('prints')">Mes tirages ({{ taken.length }} sur {{ spots.length }})</button>
        </template>
        <template v-else-if="panel === 'prints'">
          <h2 id="studio-panel-title" ref="heading" tabindex="-1">Mes tirages</h2>
          <p>{{ taken.length < spots.length ? 'Déclenche encore pour découvrir les autres lieux.' : 'Le fil est plein. Il reste plein de lieux sur ' + project.title + '.' }}</p>
          <div class="depot-inventory">
            <button v-for="index in taken" :key="index" type="button" @click="open('spot', index)">
              <img :src="spots[index].photo" alt="" width="66" height="44">
              <span class="depot-inventory-copy"><strong>{{ spots[index].title }}</strong><small>{{ spots[index].city }}</small></span>
              <GameIcon name="arrow" />
            </button>
          </div>
        </template>
        <template v-else>
          <h2 id="studio-panel-title" ref="heading" tabindex="-1">{{ project.title }}</h2>
          <p>{{ project.description }}</p>
          <a class="depot-action" :href="project.url" target="_blank" rel="noopener noreferrer">{{ project.action }}<GameIcon name="external" /><span class="depot-sr-only"> (nouvel onglet)</span></a>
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
.studio-house { min-height: 0; display: flex; flex-direction: column; background: linear-gradient(#8fd0dc, #d8efe2 46%, #ffeac4); }
.studio-house .depot-viewport { position: relative; inset: auto; flex: 1; min-height: 0; display: flex; flex-direction: column; }
.studio-house .depot-dock { position: relative; height: auto; padding-block: 12px; }
.studio-house .depot-status { margin-bottom: 4px; }
.studio-house .depot-status > div { min-width: 0; }
.backdrop { display: flex; align-items: center; min-height: 44px; max-width: 100%; padding: 0; border: 0; background: none; color: var(--depot-sand); font-size: 13px; text-align: left; line-height: 1.3; }
.backdrop b { text-decoration: underline; text-underline-offset: 3px; }
.backdrop:hover b { color: var(--depot-yellow); }
.studio-house .depot-dock-actions .depot-action { justify-content: center; font-size: 14px !important; }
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
@media (max-width: 350px) {
  .studio-house .depot-dock-actions { gap: 6px; }
  .studio-house .depot-dock-actions .depot-action { padding: 8px; gap: 6px; }
  .studio-house .depot-project-button { padding: 0 8px; }
}
@media (orientation: landscape) and (max-height: 500px) {
  .studio-house .depot-dock { height: 60px; padding-block: 6px; }
  .studio-house .depot-status { margin: 0; }
  .studio-house .depot-dock-actions { min-width: 0; }
  .backdrop { display: none; }
}
</style>
