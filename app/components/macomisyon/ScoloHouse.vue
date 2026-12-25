<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import GameIcon from './GameIcon.vue'
import ScoloGame from './ScoloGame.vue'
import ScoloBoard from './ScoloBoard.vue'
import { daysWithoutScolo } from '../../lib/macomisyon/scolo/model.js'
import { scoloGames, scoloProject } from '../../lib/macomisyon/scolo/interior.js'

const { projectLink, interact } = useMacomisyonTracking()
const props = defineProps({
  state: { type: Object, required: true },
  feed: { type: Object, default: null },
  feedStatus: { type: String, default: 'ready' },
  simulated: Boolean,
  paused: Boolean,
})
const emit = defineEmits(['unavailable', 'ready'])
const scene = ref(null)
const panel = ref(null)
const games = computed(() => scoloGames(props.feed, props.feedStatus === 'ready' ? props.state : null))
const days = computed(() => daysWithoutScolo(props.feed?.lastEncounterAt))
const selected = ref(null)
const current = computed(() => games.value.find(weapon => weapon.id === selected.value))
const heading = ref(null)
const inventory = ref(null)
const ready = ref(false)
const unavailable = ref(false)
watch(unavailable, value => emit('unavailable', value))
watch(current, value => {
  if (panel.value === 'mission' && !value) close()
})
let trigger
async function open(name, id) {
  if (!panel.value) trigger = document.activeElement
  selected.value = id
  panel.value = name
  if (name === 'mission') interact('step', id)
  else interact(name)
  await nextTick()
  heading.value?.focus({ preventScroll: true })
}
async function close() {
  selected.value = null
  panel.value = null
  await nextTick()
  const target = trigger?.isConnected && trigger !== document.body ? trigger : inventory.value
  target?.focus({ preventScroll: true })
}
function escape(event) {
  if (panel.value) {
    event.stopPropagation()
    close()
  }
}
</script>

<template>
  <section class="depot-q scolo-house" :data-completed="state.completed.length" :data-ready="state.ready" aria-label="La maison aux cartons" @keydown.esc="escape">
    <div class="depot-viewport" :inert="!!panel">
      <ScoloBoard v-show="!panel" :days="days" :feed="feed" />
      <MacomisyonScoloDiorama
        ref="scene" :games="games" :completed="state.completed" :selected="current?.id" :paused="paused || !!panel"
        @select="id => open('mission', id)" @ready="ready = true; unavailable = false; emit('ready')" @error="unavailable = true"
      />
      <div v-if="unavailable" class="depot-fallback" role="status">
        <GameIcon name="home" /><p>La 3D est indisponible. Ouverture des mini-jeux dans le carnet…</p>
      </div>
      <Teleport v-if="ready && !unavailable && !panel" to="#scolo-tools">
        <div class="house-tools">
          <button type="button" aria-label="Zoomer dans la maison" @click="scene?.zoomBy(1.22)"><GameIcon name="plus" /></button>
          <button type="button" aria-label="Dézoomer dans la maison" @click="scene?.zoomBy(1 / 1.22)"><GameIcon name="minus" /></button>
          <button type="button" aria-label="Recentrer la maison" @click="scene?.resetView()"><GameIcon name="locate" /></button>
        </div>
      </Teleport>
    </div>

    <footer class="depot-dock" :inert="!!panel">
      <div class="depot-status" aria-live="polite">
        <div>
          <h2>{{ state.ready ? 'Cette fois, je déménage !' : 'Les scolos sont de retour !' }}</h2>
          <p v-if="simulated">Simulation locale des mini-jeux.</p>
          <p v-else-if="feedStatus === 'loading'">Lecture des rencontres Scolo…</p>
          <p v-else-if="feedStatus === 'error'">Rencontres Scolo indisponibles.</p>
          <p v-else>Écrase les scolos, le compteur ne bougera pas !</p>
        </div>
      </div>
      <div class="depot-dock-actions">
        <button id="scolo-missions" ref="inventory" type="button" class="depot-action" @click="open('inventory')"><GameIcon name="arcade" />Les mini-jeux<GameIcon name="arrow" /></button>
        <button type="button" class="depot-project-button" @click="open('project')"><GameIcon name="home" />Le projet</button>
      </div>
    </footer>

    <section v-if="panel" class="depot-panel" aria-labelledby="scolo-panel-title">
      <header class="depot-panel-bar">
        <span>{{ panel === 'inventory' ? 'Scolo' : panel === 'project' ? 'Le projet' : 'Mini-jeu · ' + current?.room }}</span>
        <button type="button" aria-label="Fermer le panneau" @click="close"><GameIcon name="close" /></button>
      </header>
      <div :key="panel === 'mission' ? selected : panel" class="depot-panel-content">
        <template v-if="panel === 'inventory'">
          <h2 id="scolo-panel-title" ref="heading" tabindex="-1">Les mini-jeux</h2>
          <p>Chaque fois que j’utilise une nouvelle arme contre un scolo chez moi, son mini-jeu se débloque.</p>
          <div class="depot-inventory">
            <button v-for="item in games" :key="item.id" type="button" :data-mission="item.id" @click="open('mission', item.id)">
              <GameIcon :name="item.unlocked === null ? 'arcade' : item.unlocked ? 'check' : 'lock'" />
              <span class="depot-inventory-copy"><strong>{{ item.label }}</strong><small>{{ item.unlocked === null ? 'Données indisponibles' : item.unlocked ? 'Débloqué' : 'Verrouillé' }}</small></span>
              <GameIcon name="arrow" />
            </button>
          </div>
        </template>
        <template v-else-if="panel === 'mission' && current">
          <h2 id="scolo-panel-title" ref="heading" tabindex="-1">{{ current.label }}</h2>
          <ScoloGame :item="current" />
          <button type="button" class="depot-text-button" @click="open('inventory')">Tous les mini-jeux</button>
        </template>
        <template v-else>
          <h2 id="scolo-panel-title" ref="heading" tabindex="-1">{{ scoloProject.title }}</h2>
          <p>{{ scoloProject.description }}</p>
          <a v-if="feed" class="depot-action" v-bind="projectLink(feed.origin + '/#jeu', 'project')" target="_blank" rel="noopener noreferrer">{{ scoloProject.action }}<GameIcon name="external" /><span class="sr-only"> (nouvel onglet)</span></a>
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
.scolo-house { min-height: 0; display: flex; flex-direction: column; background: linear-gradient(#9acfc3, #fff1ca 63%, #e8c89f); }
.scolo-house .depot-viewport { position: relative; inset: auto; flex: 1; min-height: 0; display: flex; flex-direction: column; }
.scolo-house .scoreboard { margin-top: clamp(14px, 3svh, 36px); flex-shrink: 0; z-index: 1; }
.scolo-house .depot-dock { position: relative; height: auto; }
.scolo-house .depot-status p, .scolo-house .depot-inventory small { font-size: 13px; }
.scolo-house .depot-panel h2 { margin-bottom: 12px; }
.scolo-house .depot-panel-content { padding: 15px 20px 8px; }
.scolo-house .depot-panel-bar { font-size: 13px; }
.scolo-house .depot-text-button { margin-inline: auto; }
.scolo-house .depot-inventory button, .scolo-house .depot-panel p { margin-bottom: 10px; }
@media (min-width: 700px) {
  .scolo-house .depot-panel { width: min(350px, 38%); max-height: calc(100% - 36px); }
  .scolo-house .scoreboard { position: absolute; top: 0; left: 3%; }
}
@media (max-width: 699px) {
  .scolo-house .depot-panel { top: auto; bottom: 0; right: 0; width: 100%; max-height: 82%; box-shadow: 0 -6px 26px #081c1644; }
  .scolo-house .depot-status p { font-size: 12px; }
}
@media (max-height: 680px) {
  .scolo-house .depot-dock { padding: 8px 10px; }
  .scolo-house .depot-status { margin-bottom: 6px; }
  .scolo-house .depot-status p { margin-top: 2px; font-size: 11px; }
  .scolo-house .scoreboard { margin-top: 8px; }
}
@media (orientation: landscape) and (max-height: 500px) {
  .scolo-house .scoreboard { position: absolute; top: 0; left: 8px; transform-origin: top left; transform: scale(.8); }
  .scolo-house .depot-status p { display: none; }
}
</style>
