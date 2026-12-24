<script setup>
import { computed } from 'vue'
import GameIcon from './GameIcon.vue'
import ScoloBoard from './ScoloBoard.vue'
import ScoloGame from './ScoloGame.vue'
import { scoloState } from '../../lib/macomisyon/scolo/model.js'
import { scoloGames, scoloProject } from '../../lib/macomisyon/scolo/interior.js'

const { projectLink, interact } = useMacomisyonTracking()
const props = defineProps({
  feed: { type: Object, default: null },
  days: { type: Number, default: null },
})
const games = computed(() => scoloGames(props.feed, props.feed && scoloState(props.feed)))
</script>

<template>
  <section class="journal-project">
    <h2>{{ scoloProject.title }}</h2>
    <p>{{ scoloProject.description }}</p>
    <a v-if="feed" class="depot-action" v-bind="projectLink(feed.origin + '/#jeu', 'project')" target="_blank" rel="noopener noreferrer">
      {{ scoloProject.action }}<GameIcon name="external" /><span class="sr-only"> (nouvel onglet)</span>
    </a>
    <ScoloBoard :days="days" :feed="feed" />
    <h3>Les mini-jeux</h3>
    <p v-if="!feed">Rencontres Scolo indisponibles.</p>
    <details v-for="item in games" :key="item.id" :data-state="item.unlocked ? 'completed' : null" @toggle="$event.currentTarget.open && interact('step', item.id)">
      <summary>
        <span>{{ item.label }}</span>
        <small v-if="item.unlocked !== null">{{ item.unlocked ? 'Débloqué' : 'Verrouillé' }}</small>
        <GameIcon name="arrow" />
      </summary>
      <ScoloGame :item="item" />
    </details>
  </section>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.journal-project { max-width: 640px; }
.journal-project .scoreboard { --tile: clamp(42px, 13vw, 68px); }
h2, h3, summary span { font: 400 32px/1 Tanker, sans-serif; }
h2, h3 { margin: 24px 0 12px; }
.depot-action { margin: 18px 0 22px; }
details { border-bottom: 1px solid #87977d; }
summary { display: flex; align-items: center; gap: 12px; min-height: 60px; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
summary span { flex: 1; font-size: 24px; }
summary small { padding: 3px 6px; font-weight: 700; }
[data-state=completed] small { background: var(--depot-yellow); }
summary:focus-visible { outline: 3px solid currentColor; }
[open] summary svg { transform: rotate(90deg); }
</style>
