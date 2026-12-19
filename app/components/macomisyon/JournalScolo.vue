<script setup>
import { computed } from 'vue'
import GameIcon from './GameIcon.vue'
import JournalProject from './JournalProject.vue'
import { scoloHouse, scoloProject } from '../../lib/macomisyon/scolo/interior.js'

const props = defineProps({
  state: { type: Object, default: null },
  status: { type: Number, default: 200 },
})
const house = computed(() => scoloHouse(props.state))
const situation = computed(() => house.value.situation ?? (props.status === 503
  ? 'Les rencontres ne sont pas encore reliées à cette maison.'
  : 'Impossible de lire la progression pour le moment. Recharge la page pour réessayer.'))
</script>

<template>
  <JournalProject
    :project="scoloProject"
    :heading="house.title"
    :situation="situation"
    :missions="house.missions"
    :completed="state?.completed.length ?? null"
  >
    <template #intro>
      <h3>{{ scoloProject.objective }}</h3>
      <p>{{ scoloProject.rules }}</p>
    </template>
    <div class="rankings">
      <a v-for="ranking in scoloProject.rankings" :key="ranking.url" :href="ranking.url" target="_blank" rel="noopener noreferrer">
        {{ ranking.label }} <GameIcon name="external" :size="16" /><span class="sr-only"> (nouvel onglet)</span>
      </a>
    </div>
    <p>{{ scoloProject.note }}</p>
  </JournalProject>
</template>

<style scoped>
h3 { margin-top: 1rem; font: 400 26px/1.1 Tanker, sans-serif; }
.rankings { margin-block: 8px; display: flex; flex-wrap: wrap; column-gap: 1.25rem; }
.rankings a { display: inline-flex; align-items: center; gap: .5rem; min-height: 44px; color: inherit; text-decoration: underline; text-underline-offset: 4px; }
.rankings a:focus-visible { outline: 3px solid currentColor; outline-offset: 2px; }
.rankings a:hover { text-decoration-thickness: 2px; }
</style>
