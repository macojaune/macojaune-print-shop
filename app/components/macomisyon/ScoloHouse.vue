<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import GameIcon from './GameIcon.vue'
import { scoloHouse, scoloProject } from '../../lib/macomisyon/scolo/interior.js'

const props = defineProps({ state: { type: Object, required: true }, feedStatus: { type: String, default: 'ready' }, paused: Boolean })
const emit = defineEmits(['unavailable'])
const scene = ref(null)
const panel = ref(null)
const house = computed(() => scoloHouse(props.state))
const selected = ref(null)
const current = computed(() => house.value.missions.find(weapon => weapon.id === selected.value))
const heading = ref(null)
const inventory = ref(null)
const ready = ref(false)
const unavailable = ref(false)
watch(unavailable, value => emit('unavailable', value))
let trigger
async function open(name, id) {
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
    <div class="depot-viewport">
      <MacomisyonScoloDiorama
ref="scene" :completed="state.completed" :selected="current?.id" :paused="paused"
        @select="id => open('mission', id)" @ready="ready = true; unavailable = false" @error="unavailable = true" />
      <div v-if="unavailable" class="depot-fallback" role="status">
        <GameIcon name="home" /><p>La vue 3D est indisponible. Ouvre les Komisyon pour suivre les trois armes.</p>
      </div>
      <div v-else-if="!ready" class="depot-fallback" role="status"><p>On ouvre les volets…</p></div>
      <div v-if="ready && !unavailable && !panel" class="depot-scene-tools">
        <button type="button" aria-label="Zoomer dans la maison" @click="scene?.zoomBy(1.22)"><GameIcon name="plus" /></button>
        <button type="button" aria-label="Dézoomer dans la maison" @click="scene?.zoomBy(1 / 1.22)"><GameIcon name="minus" /></button>
        <button type="button" aria-label="Recentrer la maison" @click="scene?.resetView()"><GameIcon name="locate" /></button>
      </div>
    </div>

    <footer class="depot-dock">
      <div class="depot-status" aria-live="polite">
        <div><h2>{{ house.title }}</h2><p>{{ feedStatus === 'loading' ? 'Lecture des rencontres Scolo…' : feedStatus === 'error' ? 'Rencontres Scolo indisponibles. Recharge la carte pour réessayer.' : house.situation }}</p></div>
        <span class="depot-repair-count" :aria-label="state.completed.length + ' Komisyon accomplies sur 3'"><b>{{ state.completed.length }}</b><span>/ 3</span></span>
      </div>
      <div class="depot-dock-actions">
        <button id="scolo-missions" ref="inventory" type="button" class="depot-action" @click="open('inventory')"><GameIcon name="parcel" />Les Komisyon<GameIcon name="arrow" /></button>
        <button type="button" class="depot-project-button" @click="open('project')"><GameIcon name="arcade" />Le projet</button>
      </div>
    </footer>

    <section v-if="panel" class="depot-panel" aria-labelledby="scolo-panel-title">
      <header class="depot-panel-bar">
        <span>{{ panel === 'inventory' ? 'Carnet de Komisyon' : panel === 'project' ? 'Fiche projet' : 'Komisyon · ' + current.subtitle }}</span>
        <button type="button" aria-label="Fermer le panneau" @click="close"><GameIcon name="close" /></button>
      </header>
      <div :key="panel === 'mission' ? selected : panel" class="depot-panel-content">
        <template v-if="panel === 'inventory'">
          <h2 id="scolo-panel-title" ref="heading" tabindex="-1">{{ scoloProject.objective }}</h2>
          <p>{{ scoloProject.rules }}</p>
          <div class="depot-inventory">
            <button v-for="weapon in house.missions" :key="weapon.id" type="button" :data-state="weapon.status" :data-mission="weapon.id" @click="open('mission', weapon.id)">
              <GameIcon :name="weapon.status === 'completed' ? 'check' : 'lock'" />
              <span class="depot-inventory-copy"><strong>{{ weapon.title }}</strong><small>{{ weapon.subtitle }} · {{ weapon.status === 'completed' ? 'Utilisée contre un scolo' : 'À venir' }}</small></span>
            </button>
          </div>
        </template>
        <template v-else-if="panel === 'mission' && current">
          <h2 id="scolo-panel-title" ref="heading" tabindex="-1">{{ current.title }}</h2>
          <p>{{ current.description }}</p>
          <p class="depot-waiting">{{ current.effect }}</p>
          <a v-if="current.status === 'completed'" class="depot-action" :href="scoloProject.url" target="_blank" rel="noopener noreferrer">{{ scoloProject.action }}<GameIcon name="external" /></a>
          <button type="button" class="depot-text-button" @click="open('inventory')">Toutes les Komisyon</button>
        </template>
        <template v-else>
          <h2 id="scolo-panel-title" ref="heading" tabindex="-1">{{ scoloProject.title }}</h2>
          <p>{{ scoloProject.description }}</p>
          <a class="depot-action" :href="scoloProject.url" target="_blank" rel="noopener noreferrer">{{ scoloProject.action }}<GameIcon name="external" /></a>
          <a v-for="ranking in scoloProject.rankings" :key="ranking.url" class="depot-text-button" :href="ranking.url" target="_blank" rel="noopener noreferrer">{{ ranking.label }} ↗</a>
          <p class="depot-note">{{ scoloProject.note }}</p>
        </template>
      </div>
    </section>
  </section>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.scolo-house { min-height: 0; background: #d6dfc7; }
@media (min-width: 700px) {
  .scolo-house .depot-panel { width: min(350px, 38%); }
}
@media (max-width: 699px) and (orientation: portrait) {
  .scolo-house .depot-panel { top: auto; bottom: 138px; right: 8px; width: calc(100% - 16px); max-height: min(330px, calc((100% - 138px) * .58)); }
}
</style>
