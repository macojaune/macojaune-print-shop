<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import GameIcon from './GameIcon.vue'
import { admissionsFor, bankProject, bankSituation, bankSteps as steps, countForStep, statusForStep } from '../../lib/macomisyon/bank/interior.js'
import { registerDevSections } from '../../lib/macomisyon/dev-tools.js'

const { projectLink, interact } = useMacomisyonTracking()
const props = defineProps({ paused: { type: Boolean, default: false }, state: { type: Object, required: true } })
const emit = defineEmits(['unavailable', 'action', 'ready'])
const surface = ref(null)
const markers = ref([])
const panel = ref(null)
const selected = ref(null)
const panelHeading = ref(null)
const inventoryButton = ref(null)
const loading = ref(true)
const error = ref(false)
watch(error, value => emit('unavailable', value))
const announcement = ref('')
let world = null
let alive = true
let selectionRequest = 0
let previousFocus = null
const scenarios = [
  { id: 'discovered', title: 'Hall ouvert, guichets vides', text: 'Trois postes à découvrir, la diversion commence.' },
  { id: 'ready', title: 'Objectifs atteints, coffre fermé', text: 'Les deux bureaux sont occupés. La bêta attend sa décision.' },
  { id: 'beta', title: 'Coffre VHS ouvert', text: 'Les archives sont accessibles. Aucun autre trésor.' },
  { id: 'beyond', title: 'Objectifs dépassés', text: '32 courriers, 20 dossiers : les piles débordent et le coffre passe inaperçu.' },
  { id: 'new', title: 'Réinitialiser la banque et revenir au monde', text: 'Remet uniquement cette banque à zéro, sans modifier le hangar.' },
]
const current = computed(() => steps.find(step => step.id === selected.value))
const countFor = step => countForStep(step, props.state)
const statusFor = step => statusForStep(step, props.state)
const completedCount = computed(() => steps.filter(step => statusFor(step) === 'completed').length)
const currentCount = computed(() => current.value ? countFor(current.value) : 0)
const excess = computed(() => current.value ? Math.max(0, currentCount.value - current.value.goal) : 0)
const canQualify = computed(() => props.state.counts.qualified < props.state.counts.applications)
const canInvite = computed(() => props.state.counts.admitted < props.state.counts.qualified)
const situation = computed(() => bankSituation(props.state))
const sceneDescription = computed(() => props.state.betaOpen
  ? 'Le coffre est ouvert : des VHS garnissent les rayonnages et débordent sur le tapis et le sol. Deux employés font face à leurs bureaux, occupés par les piles.'
  : 'Une grande banque en coupe. Étape 1 à gauche : courrier et file d’attente. Étape 2 au deuxième bureau : dossiers reçus. Étape 3 au fond : coffre à VHS fermé.')
const stepFor = id => steps.find(step => step.id === id)
const markerLabel = id => { const step = stepFor(id); return step ? 'Étape ' + step.number + ' — ' + step.short + ', ' + countFor(step) + ' sur ' + step.goal : '' }

async function openPanel(name) {
  selectionRequest++
  previousFocus = document.activeElement
  panel.value = name
  interact(name)
  await nextTick()
  if (alive) panelHeading.value?.focus({ preventScroll: true })
}
function closePanel() {
  selectionRequest++
  panel.value = null
  selected.value = null
  nextTick(() => {
    if (!alive) return
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
    else inventoryButton.value?.focus({ preventScroll: true })
  })
}
async function choose(id) {
  const request = ++selectionRequest
  previousFocus = document.activeElement
  selected.value = id
  panel.value = null
  if (world && !error.value && id !== 'project') await world.focusStation(id)
  if (!alive || request !== selectionRequest) return
  panel.value = id === 'project' ? 'project' : 'mission'
  if (id === 'project') interact('project')
  else interact('step', id)
  await nextTick()
  if (alive) panelHeading.value?.focus({ preventScroll: true })
}
function act(action, id, amount = 1) {
  for (let index = 0; index < amount; index++) emit('action', action, id)
  if (action === 'qualify') announcement.value = 'Candidature qualifiée, sans invitation automatique.'
  else if (action === 'invite') announcement.value = 'Invitation à la bêta envoyée.'
  else if (id) announcement.value = 'Les compteurs et les piles continuent après l’objectif.'
}
function applyScenario(id) {
  closePanel()
  world?.resetView()
  emit('action', 'scenario', id)
}
// Simulations are development tools: they never appear in the bank itself.
const unregisterDev = registerDevSections('bank', () => [
  {
    id: 'bank-scenarios', title: 'Banque · états', context: 'interior', status: completedCount.value + '/3',
    note: 'Chaque état remplace la progression locale de la banque. Quotas illustratifs : 8 inscriptions, 5 formulaires.',
    actions: scenarios.map(scenario => ({ id: scenario.id, label: scenario.title, tone: scenario.id === 'new' ? 'reset' : undefined, run: () => applyScenario(scenario.id) })),
  },
  {
    id: 'bank-missions', title: 'Banque · contributions', context: 'interior',
    actions: [
      ...steps.filter(step => step.id !== 'beta').flatMap(step => [
        { id: step.id, label: step.action + ' (' + countFor(step) + '/' + step.goal + ')', run: () => act('contribute', step.id) },
        { id: step.id + '-5', label: '+5', run: () => act('contribute', step.id, 5) },
      ]),
      { id: 'qualify', label: 'Qualifier une candidature (' + props.state.counts.qualified + ')', disabled: !canQualify.value, run: () => act('qualify') },
      { id: 'invite', label: 'Inviter à la bêta (' + props.state.counts.admitted + ')', disabled: !canInvite.value, run: () => act('invite') },
      { id: 'open-beta', label: 'Ouvrir la bêta', disabled: props.state.betaOpen || !props.state.counts.admitted, run: () => act('openBeta') },
    ],
  },
])
function onKeydown(event) {
  if (event.key === 'Escape' && (panel.value || selected.value)) { event.stopPropagation(); closePanel() }
}
function onViewportKey(event) {
  if (event.target !== event.currentTarget) return
  const offsets = { ArrowLeft: [35, 0], ArrowRight: [-35, 0], ArrowUp: [0, 35], ArrowDown: [0, -35] }
  if (offsets[event.key]) { event.preventDefault(); world?.panBy(...offsets[event.key]) }
  else if (['+', '=', '-'].includes(event.key)) { event.preventDefault(); world?.zoomBy(event.key === '-' ? 1 / 1.22 : 1.22) }
}
watch(() => props.paused, value => world?.setPaused(value))
watch(() => props.state, (next, previous) => {
  world?.setState(next)
  if (next.betaOpen && !previous?.betaOpen) {
    selectionRequest++
    panel.value = null
    selected.value = null
    world?.resetView()
    announcement.value = 'Le coffre s’ouvre. Aucun lingot : uniquement des VHS. Les bureaux continuent leur diversion.'
    nextTick(() => { if (alive) inventoryButton.value?.focus({ preventScroll: true }) })
  } else if (next.completed.includes('applications') && !previous?.completed.includes('applications')) announcement.value = 'Étape 2 accomplie. Les dossiers continuent de s’accumuler, sans admission automatique.'
  else if (next.completed.includes('newsletter') && !previous?.completed.includes('newsletter')) announcement.value = 'Étape 1 accomplie. Le guichet déborde : tu peux continuer à alimenter la diversion.'
})
onMounted(async () => {
  try {
    const { createBankWorld } = await import('../../lib/macomisyon/bank/world.js')
    if (!alive || !surface.value) return
    world = createBankWorld(surface.value, {
      onReady: () => { error.value = false }, onError: () => { error.value = true },
      onLabels: values => { if (alive) markers.value = values },
    })
    world.setPaused(props.paused)
    world.setState(props.state, { animate: false })
    emit('ready')
  } catch { world?.dispose(); world = null; error.value = true }
  finally { if (alive) loading.value = false }
})
onBeforeUnmount(() => { unregisterDev(); alive = false; selectionRequest++; world?.dispose(); world = null })
defineExpose({ getDebug: () => ({ ...world?.getDebug(), panel: panel.value, selected: selected.value }), getState: () => props.state })
</script>

<template>
  <div class="depot-q meme-bank" :class="{ 'has-panel': panel }" :data-world-error="error" :data-beta-open="state.betaOpen" @keydown="onKeydown">
    <div class="depot-viewport bank-viewport" tabindex="0" role="group" aria-label="Vue de la banque, trois étapes à explorer" aria-describedby="bank-navigation" @keydown="onViewportKey">
      <div ref="surface" class="bank-surface" />
      <div v-show="!error && panel !== 'mission'" class="depot-labels bank-labels">
        <template v-for="marker in markers" :key="marker.id">
          <button v-if="stepFor(marker.id) && marker.visible" type="button" class="world-label" :data-step="stepFor(marker.id).number" :data-status="statusFor(stepFor(marker.id))" :data-selected="selected === marker.id" :style="{ left: marker.x + 'px', top: marker.y + 'px' }" :aria-label="markerLabel(marker.id)" @click="choose(marker.id)">
            <span class="label-code">{{ stepFor(marker.id).number }}</span><span class="label-name">Étape {{ stepFor(marker.id).number }}</span><GameIcon :name="statusFor(stepFor(marker.id)) === 'completed' ? 'check' : stepFor(marker.id).icon" :size="17" />
          </button>
        </template>
      </div>
      <div v-if="error" class="depot-fallback" role="status"><GameIcon name="tape" :size="48" /><h2>La banque reste ouverte.</h2><p>La vue 3D est indisponible. Les trois étapes restent accessibles dans les Komisyon.</p><button type="button" class="depot-action" @click="openPanel('inventory')">Voir les trois étapes</button></div>
      <div class="depot-scene-tools">
        <button type="button" aria-label="Zoomer dans la banque" :disabled="error || loading" @click="world?.zoomBy(1.22)"><GameIcon name="plus" /></button>
        <button type="button" aria-label="Dézoomer dans la banque" :disabled="error || loading" @click="world?.zoomBy(1 / 1.22)"><GameIcon name="minus" /></button>
        <button type="button" aria-label="Recentrer la banque" :disabled="error || loading" @click="world?.resetView()"><GameIcon name="locate" /></button>
      </div>
      <p id="bank-navigation" class="depot-sr-only">Flèches : déplacer la vue. Plus et moins : zoomer. Sélectionne une étape numérotée ou ouvre les Komisyon.</p>
      <p class="depot-sr-only">{{ sceneDescription }}</p>
    </div>

    <footer class="depot-dock">
      <div class="depot-status"><div><h2>{{ bankProject.heading }}</h2><p><strong>Étapes simulées</strong> · {{ situation }}</p></div><span class="depot-repair-count" :aria-label="completedCount + ' étapes accomplies sur 3'"><b>{{ completedCount }}</b><span>/ 3</span></span></div>
      <div class="depot-dock-actions"><button id="bank-missions" ref="inventoryButton" type="button" class="depot-action" @click="openPanel('inventory')"><GameIcon name="tape" />Les Komisyon<GameIcon name="arrow" /></button><button type="button" class="depot-project-button" @click="choose('project')"><GameIcon name="bank" />Le projet</button></div>
    </footer>

    <Transition name="depot-panel">
      <section v-if="panel" class="depot-panel" aria-labelledby="bank-panel-title">
        <header class="depot-panel-bar"><span>{{ panel === 'inventory' ? 'Carnet de Komisyon' : panel === 'project' ? 'Fiche projet' : 'Komisyon · Étape ' + current?.number }}</span><button type="button" aria-label="Fermer le panneau" @click="closePanel"><GameIcon name="close" /></button></header>
        <div :key="panel === 'mission' ? selected : panel" class="depot-panel-content">
          <template v-if="panel === 'project'">
            <h2 id="bank-panel-title" ref="panelHeading" tabindex="-1">{{ bankProject.title }}</h2><p class="depot-lead">{{ bankProject.lead }}</p><p>{{ bankProject.description }}</p>
            <div class="depot-project-story"><GameIcon name="tape" :size="50" /><p>{{ bankProject.story }}</p></div>
            <a class="depot-action" v-bind="projectLink(bankProject.url, 'project')" target="_blank" rel="noopener noreferrer">
              {{ bankProject.action }}<GameIcon name="external" /><span class="depot-sr-only"> (nouvel onglet)</span>
            </a>
            <button type="button" class="depot-text-button" @click="openPanel('inventory')">Voir les trois étapes</button>
            <p class="depot-note">{{ bankProject.note(state) }}</p>
          </template>
          <template v-else-if="panel === 'inventory'">
            <h2 id="bank-panel-title" ref="panelHeading" tabindex="-1">Organiser la diversion</h2><p>Choisis une étape pour la retrouver dans la banque et voir ce qui s’y accumule.</p>
            <div class="depot-inventory bank-inventory"><button v-for="step in steps" :key="step.id" type="button" :data-state="statusFor(step)" :data-mission="step.id" @click="choose(step.id)"><GameIcon :name="statusFor(step) === 'completed' ? 'check' : step.icon" /><span class="depot-inventory-copy"><strong>Étape {{ step.number }} · {{ step.short }}</strong><small>{{ step.id === 'beta' ? state.betaOpen ? 'Archives accessibles' : 'Ouverture explicite après sélection' : countFor(step) > step.goal ? 'Objectif dépassé · la pile continue' : statusFor(step) === 'completed' ? 'Accomplie · on peut continuer' : 'Mission principale' }}</small></span><span class="depot-inventory-count">{{ countFor(step) }}/{{ step.goal }}</span></button></div>
            <p class="depot-note">Étapes 1 et 2 indépendantes. Les contributions continuent au-delà de l’objectif ; l’ouverture du coffre ne sélectionne pas des candidats automatiquement.</p>
          </template>
          <template v-else-if="panel === 'mission' && current">
            <div class="depot-mission-heading"><GameIcon :name="current.icon" /><h2 id="bank-panel-title" ref="panelHeading" tabindex="-1">{{ current.title }}</h2></div><p>{{ current.description }}</p>
            <div class="depot-goal"><strong>{{ currentCount }}<span>/ {{ current.goal }}</span></strong><span>{{ current.unit }}<br>{{ excess ? 'objectif dépassé de ' + excess : currentCount >= current.goal ? 'objectif atteint' : 'objectif' }}</span></div>
            <div class="depot-gauge" role="progressbar" :aria-label="'Progression : ' + current.unit" :aria-valuenow="Math.min(currentCount, current.goal)" :aria-valuemin="0" :aria-valuemax="current.goal" :aria-valuetext="currentCount + ' sur ' + current.goal + (excess ? ', ' + excess + ' au-delà de l’objectif' : '')"><span :style="{ transform: 'scaleX(' + Math.min(currentCount / current.goal, 1) + ')' }" /></div>
            <p v-if="excess" class="bank-over-goal">+{{ excess }} au-delà du quota. Le bureau ne redescend pas : continue, il déborde encore.</p>
            <div class="depot-effect"><strong>Dans la banque</strong><p>{{ current.effect }}</p></div>
            <template v-if="current.id === 'beta'">
              <dl class="bank-admissions"><div v-for="item in admissionsFor(state)" :key="item.label"><dt>{{ item.label }}</dt><dd>{{ item.count }}</dd></div></dl>
              <p class="depot-note bank-beta-rule">{{ bankProject.betaRule }}</p>
              <p class="depot-waiting">{{ bankProject.betaStatus(state) }}</p>
            </template>
            <button type="button" class="depot-text-button" @click="openPanel('inventory')">Toutes les Komisyon</button>
          </template>
        </div>
      </section>
    </Transition>
    <p class="depot-sr-only" role="status" aria-live="polite">{{ announcement }}</p>
  </div>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.meme-bank { background: #d6dfc7; }
.bank-surface { position: absolute; inset: 0; }
.bank-surface :deep(canvas) { display: block; width: 100%; height: 100%; }
.bank-viewport:focus-visible { outline: 3px solid #ffcf43; outline-offset: -5px; }
.bank-labels .world-label { min-height: 44px; }
.bank-labels .world-label > svg { margin-left: 2px; }
.bank-labels .world-label[hidden] { display: none; }
.meme-bank .depot-project-story > svg { width: 48px; height: 48px; color: var(--depot-yellow); }
.meme-bank .bank-over-goal { padding: 12px 14px; background: #344a3a; border-left: 3px solid #ffcf43; color: #f6edce; font-size: 13px; }
.bank-admissions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 18px 0 12px; }
.bank-admissions > div { border-bottom: 1px solid #566b51; padding-bottom: 10px; }
.bank-admissions dt { color: #cad3ba; font-size: 11px; line-height: 1.5; }
.bank-admissions dd { margin: 7px 0 0; font-size: 25px; color: #ffcf43; font-variant-numeric: tabular-nums; }
.meme-bank .bank-beta-rule { margin: 16px 0; }
.meme-bank.has-panel .depot-scene-tools { right: 426px; }
.meme-bank .depot-goal { flex-wrap: wrap; }
.meme-bank .depot-goal strong { max-width: 100%; overflow-wrap: anywhere; }
.bank-admissions dd { overflow-wrap: anywhere; }
@media (max-width: 699px) {
  .meme-bank .depot-panel { top: auto; bottom: 144px; right: 10px; width: calc(100% - 20px); max-height: min(300px, calc((100% - 132px) * .46)); }
  .meme-bank.has-panel .depot-scene-tools { top: 10px; bottom: auto; right: 10px; flex-direction: row; }
  .meme-bank.has-panel .depot-scene-tools button { border-bottom: 0; border-right: 1px solid #506657; }
  .meme-bank.has-panel .depot-scene-tools button:last-child { border-right: 0; }
  .bank-admissions { gap: 8px; }
  .meme-bank .depot-status h2 { font-size: clamp(20px, 6.25vw, 25px); }
  .bank-labels .world-label { width: 44px; padding: 0; justify-content: center; }
  .bank-labels .label-name, .bank-labels .world-label > svg { display: none; }
}
</style>
