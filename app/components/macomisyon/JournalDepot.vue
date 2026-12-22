<script setup>
import { computed } from 'vue'
import { completedMainCount, missionsFor } from '~/lib/macomisyon/depot/model.js'
import { depotMissionDetails, depotProject, depotSituation } from '~/lib/macomisyon/depot/interior.js'
import JournalProject from './JournalProject.vue'

const project = { ...depotProject, url: useRuntimeConfig().public.quilivreouOrigin }
const props = defineProps({
  state: { type: Object, default: null },
  demo: Boolean,
  unavailable: Boolean,
})
const available = computed(() => !props.unavailable && props.state)
const missions = computed(() => available.value
  ? missionsFor(props.state).map(mission => depotMissionDetails(mission, props.state))
  : [])
</script>

<template>
  <JournalProject
    :project="project"
    :heading="available ? depotSituation(state) : 'Progression indisponible'"
    :situation="available ? demo ? 'Démonstration · compteurs simulés' : 'Progression collective' : ''"
    :completed="available ? completedMainCount(state) : null"
    :missions="missions"
  />
</template>
