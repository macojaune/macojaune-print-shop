<script setup>
import GameIcon from './GameIcon.vue'
import StudioSpot from './StudioSpot.vue'
import StudioStage from './StudioStage.vue'

defineProps({
  project: { type: Object, required: true },
  stages: { type: Array, required: true },
  spots: { type: Array, required: true },
})
</script>

<template>
  <section class="journal-project">
    <h2>{{ project.title }}</h2>
    <p>{{ project.description }}</p>
    <a class="depot-action" :href="project.url" target="_blank" rel="noopener noreferrer">
      {{ project.action }}<GameIcon name="external" /><span class="depot-sr-only"> (nouvel onglet)</span>
    </a>
    <h3>Les étapes</h3>
    <p>Le studio se remplit à mesure que vous utilisez {{ project.title }}.</p>
    <details v-for="stage in stages" :key="stage.id" :data-stage="stage.id" :data-state="stage.completed ? 'completed' : null">
      <summary><span>{{ stage.title }}</span><small>{{ stage.completed ? 'Fait' : 'À faire' }}</small><GameIcon name="arrow" /></summary>
      <StudioStage :stage="stage" />
    </details>
    <template v-if="spots.length">
      <h3>Les tirages qui sèchent</h3>
      <ul>
        <li v-for="spot in spots" :key="spot.slug"><h4>{{ spot.title }}</h4><StudioSpot :spot="spot" :src="spot.image" /></li>
      </ul>
    </template>
  </section>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
h2, h3, h4, summary span { margin: 0; font: 400 32px/1.05 Tanker, sans-serif; }
h2, h3 { margin: 26px 0 12px; }
h2 { margin-top: 0; }
h4 { margin-bottom: 8px; font-size: 24px; }
.journal-project > .depot-action { max-width: 420px; margin: 18px 0 22px; justify-content: space-between; }
details { border-bottom: 1px solid #87977d; }
details > div { padding-bottom: 16px; }
.studio-stage :deep(.depot-gauge) { background: #c9c6a6; }
summary { display: flex; align-items: center; gap: 12px; min-height: 60px; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
summary span { flex: 1; font-size: 24px; }
summary small { padding: 3px 7px; border: 1px solid currentColor; font-size: 13px; font-weight: 700; white-space: nowrap; }
[data-state=completed] small { background: var(--depot-yellow); }
summary:focus-visible { outline: 3px solid currentColor; }
[open] summary svg { transform: rotate(90deg); }
details :deep(.state) { display: none; }
details :deep(p) { margin: 0 0 12px; }
ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 28px 24px; margin: 0; padding: 0; list-style: none; }
li { display: flex; flex-direction: column; justify-content: space-between; }
.journal-project :deep(.depot-action) { border: 1px solid #1a302a; }
</style>
