<script setup>
import GameIcon from './GameIcon.vue'

const props = defineProps({
  shop: { type: Object, required: true },
  journal: Boolean,
})
const { projectLink, interact } = useMacomisyonTracking()
const goal = computed(() => props.shop.stages[0].goal)
const count = computed(() => props.shop.newsletter.count)
const done = computed(() => count.value !== null && count.value >= goal.value)
const panel = ref(false)
const heading = ref(null)
const trigger = ref(null)
async function toggle(open) {
  panel.value = open
  if (open) interact('inventory')
  await nextTick()
  const target = open ? heading.value : trigger.value
  target?.focus({ preventScroll: true })
}
</script>

<template>
  <div class="mission" :class="{ journal }" @keydown.esc="panel && toggle(false)">
    <div class="intro">
      <h2>{{ shop.project.title }}</h2>
      <p>{{ shop.project.description }}</p>
    </div>
    <div class="progress" role="status">
      <p v-if="count === null"><strong>Objectif de {{ goal }} inscriptions</strong><br>Compteur indisponible pour le moment.</p>
      <p v-else>
        <strong>{{ count }} / {{ goal }}</strong> inscriptions depuis l’ouverture
        <span v-if="done"> · Objectif atteint !</span>
      </p>
      <div v-if="count !== null" class="depot-gauge" aria-hidden="true"><span :style="{ transform: 'scaleX(' + Math.min(1, count / goal) + ')' }" /></div>
      <p v-if="!journal">{{ done ? shop.project.reached : shop.project.next }}</p>
    </div>
    <div class="actions">
      <a id="shop-newsletter" class="depot-action" v-bind="projectLink(shop.project.url, 'stage', 'newsletter')" target="_blank" rel="noopener noreferrer">
        {{ shop.project.action }}<GameIcon name="external" /><span class="depot-sr-only"> (nouvel onglet)</span>
      </a>
      <button v-if="!journal" ref="trigger" class="depot-project-button" type="button" :aria-expanded="panel" @click="toggle(!panel)">Les étapes</button>
    </div>
    <section v-if="journal || panel" :class="{ 'depot-panel': !journal }" aria-labelledby="shop-stages">
      <div v-if="!journal" class="depot-panel-bar">
        {{ shop.project.title }}
        <button type="button" aria-label="Fermer les étapes" @click="toggle(false)"><GameIcon name="close" /></button>
      </div>
      <div :class="{ 'depot-panel-content': !journal }">
        <h3 id="shop-stages" ref="heading" tabindex="-1">Les étapes</h3>
        <ol>
          <li v-for="(stage, i) of shop.stages" :key="stage.id">
            <h4>{{ stage.title }} <small>{{ i ? 'À venir' : done ? 'Objectif atteint' : 'En cours' }}</small></h4>
            <p>{{ stage.description }}</p>
            <strong v-if="!i && count === null">Objectif de {{ goal }} inscriptions · Compteur indisponible</strong>
            <strong v-else-if="!i">{{ count }} / {{ goal }} inscriptions</strong>
          </li>
        </ol>
      </div>
    </section>
  </div>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.mission { display: grid; align-items: center; gap: 12px; padding: 14px clamp(14px, 2vw, 28px); background: var(--depot-ink); color: var(--depot-sand); }
h2, h3, h4 { margin: 0; font: 400 32px/1 Tanker, sans-serif; color: var(--depot-yellow); }
h3 { margin-bottom: 12px; }
h4 { display: flex; justify-content: space-between; align-items: center; gap: 8px; color: inherit; font-size: 24px; }
small { font: 600 12px/1.3 'Space Grotesk', sans-serif; text-align: right; color: var(--depot-mint); }
p, .depot-panel p { margin: 4px 0 0; font-size: 14px; line-height: 1.4; max-width: 58ch; }
.progress p { margin: 0; font-size: 13px; }
.progress strong { color: var(--depot-yellow); font-size: 16px; font-variant-numeric: tabular-nums; }
.depot-gauge { height: 6px; margin: 6px 0; }
.actions { display: flex; gap: 10px; align-items: stretch; }
.actions .depot-action { flex: 1; line-height: 1.25; font-size: 14px !important; }
.actions button { white-space: nowrap; font-size: 13px !important; }
.mission :is(a,button):focus-visible { outline: 3px solid var(--depot-yellow); outline-offset: 3px; }
.mission .depot-panel { top: auto; right: 12px; bottom: 12px; max-height: calc(100% - 24px); width: min(390px, calc(100% - 24px)); }
ol { margin: 0; padding: 0; list-style: none; }
li { padding: 14px 0; border-top: 1px solid #87977d88; }
li strong { display: block; margin-top: 8px; font-size: 14px; }
.journal { display: block; padding: 0; color: inherit; background: none; }
.journal :is(h2,h3,small,.progress strong) { color: inherit; }
.journal p { font-size: 15px; }
.journal .progress { max-width: 440px; margin: 16px 0; }
.journal .depot-gauge { background: #c9c6a6; }
.journal .depot-action { max-width: 440px; border: 1px solid var(--depot-ink); margin-bottom: 26px; }
@media (min-width: 980px) {
  .mission:not(.journal) { grid-template-columns: 1.15fr 1fr auto; gap: clamp(16px, 2.8vw, 48px); }
}
@media (max-width: 979px) and (min-width: 640px) {
  .mission:not(.journal) { grid-template-columns: 1fr 1fr; }
  .actions { grid-column: 1/-1; }
}
@media (max-width: 450px) {
  .mission { gap: 10px; }
  .actions .depot-action { padding: 8px; font-size: 13px !important; gap: 5px; }
  .actions button { padding: 0 8px; }
}
@media (max-width: 700px) and (max-height: 740px), (orientation: landscape) and (max-height: 550px) {
  .mission:not(.journal) { grid-template-columns: 1fr; gap: 7px; padding: 9px 10px; }
  .mission:not(.journal) .intro h2 { font-size: 23px; }
  .depot-panel-content { padding: 14px; }
  .depot-panel li { padding: 9px 0; }
  .depot-panel h4 { font-size: 21px; }
  .depot-panel small { white-space: nowrap; }
  .mission:not(.journal) .intro p { font-size: 13px; line-height: 1.3; }
  .mission:not(.journal) .progress p { line-height: 1.25; }
  .depot-gauge { margin: 4px 0; height: 4px; }
  .actions .depot-action { font-size: 12px !important; }
}
@media (max-width: 700px) and (max-height: 610px) {
  .mission:not(.journal) .intro h2 { position: absolute; clip-path: inset(50%); }
}
</style>
