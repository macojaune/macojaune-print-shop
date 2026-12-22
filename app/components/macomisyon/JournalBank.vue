<script setup>
import { computed } from 'vue'
import { admissionsFor, bankProject, bankSituation, bankSteps, countForStep, statusForStep } from '~/lib/macomisyon/bank/interior.js'
import JournalProject from './JournalProject.vue'

const props = defineProps({
  state: { type: Object, required: true },
  demo: Boolean,
})
const missions = computed(() => bankSteps.map(step => ({
  ...step,
  status: statusForStep(step, props.state),
  count: countForStep(step, props.state),
})))
</script>

<template>
  <JournalProject
    v-if="state.completed.includes('curiosity')"
    :project="bankProject"
    :heading="bankProject.heading"
    :situation="bankSituation(state)"
    :completed="missions.filter(step => step.status === 'completed').length"
    :missions="missions"
  >
    <template #intro>
      <p><strong>{{ demo ? 'Démonstration · compteurs simulés' : 'Les étapes du hall restent simulées.' }}</strong> {{ bankProject.note(state) }}</p>
    </template>
    <template #mission="{ mission }">
      <template v-if="mission.id === 'beta'">
        <dl>
          <div v-for="item in admissionsFor(state)" :key="item.label">
            <dt>{{ item.label }}</dt>
            <dd>{{ item.count }}</dd>
          </div>
        </dl>
        <p>{{ bankProject.betaRule }} <strong>{{ bankProject.betaStatus(state) }}</strong></p>
      </template>
    </template>
  </JournalProject>
</template>

<style scoped>
p, dl { margin-bottom: 12px; }
dl > div { display: flex; justify-content: space-between; gap: 8px; border-bottom: 1px solid #87977d; padding-block: 4px; }
dd { font-weight: 700; font-variant-numeric: tabular-nums; }
</style>
