<script setup>
import GameIcon from './GameIcon.vue'

const { projectLink } = useMacomisyonTracking()
defineProps({
  stage: { type: Object, required: true },
  simulated: Boolean,
})
</script>

<template>
  <div class="studio-stage" :data-completed="stage.completed">
    <p class="state"><GameIcon v-if="stage.completed" name="check" /><i v-else aria-hidden="true" />{{ stage.completed ? 'Fait' : 'À faire' }}</p>
    <p>{{ stage.completed ? stage.done : stage.todo }}</p>
    <template v-if="stage.count !== null">
      <div class="depot-gauge" aria-hidden="true"><span :style="{ transform: 'scaleX(' + Math.min(stage.count / stage.goal, 1) + ')' }" /></div>
      <p class="count"><b>{{ stage.count.toLocaleString('fr-FR') }} / {{ stage.goal.toLocaleString('fr-FR') }}</b> {{ stage.unit }}<template v-if="simulated"> (simulation)</template></p>
    </template>
    <p v-else class="count">Le compteur n’est pas encore branché.</p>
    <a class="depot-action" v-bind="projectLink(stage.url, 'stage', stage.id)" target="_blank" rel="noopener noreferrer">{{ stage.action }}<GameIcon name="external" /><span class="depot-sr-only"> (nouvel onglet)</span></a>
  </div>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.state { display: inline-flex; align-items: center; gap: 7px; padding: 3px 9px 3px 5px; border: 1px solid currentColor; font-weight: 700; }
.state svg { width: 18px; height: 18px; stroke-width: 3; }
.state i { width: 12px; height: 12px; margin: 3px; border: 2px solid currentColor; border-radius: 50%; }
[data-completed=true] .state { border-color: var(--depot-yellow); background: var(--depot-yellow); color: var(--depot-ink); }
.studio-stage .depot-gauge { margin: 4px 0 10px; }
.count { font-variant-numeric: tabular-nums; }
.count b { font-size: 1.25em; }
.depot-action { justify-content: space-between; }
</style>
