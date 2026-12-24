<script setup>
import GameIcon from './GameIcon.vue'

const { projectLink } = useMacomisyonTracking()
defineProps({ item: { type: Object, required: true } })
</script>

<template>
  <div class="game-info">
    <p v-if="item.unlocked === null">Données de jeu indisponibles.</p>
    <p v-else-if="!item.unlocked">Ce mini-jeu se débloque la première fois que j’utilise {{ item.id === 'sandale' ? 'la sandale' : 'le coutelas' }} contre un scolo.</p>
    <template v-else>
      <strong v-if="item.game?.top?.length" class="top">Top 3</strong>
      <ol v-if="item.game?.top?.length" aria-label="Meilleurs scores">
        <li v-for="row in item.game.top" :key="row.rank">
          <b>{{ row.rank }}</b><span>{{ row.name }}</span><strong>{{ row.score }}</strong>
        </li>
      </ol>
      <p v-else>{{ item.game?.top ? 'Aucun score à afficher.' : 'Classement indisponible.' }}</p>
      <a v-if="item.game?.playUrl" class="depot-action" v-bind="projectLink(item.game.playUrl, 'play', item.id)" target="_blank" rel="noopener noreferrer">
        <GameIcon name="arcade" />{{ item.play }}<GameIcon name="external" :size="16" /><span class="sr-only"> (nouvel onglet)</span>
      </a>
      <p v-else>Accès direct au jeu indisponible.</p>
      <a v-if="item.game?.rankingUrl" class="ranking" v-bind="projectLink(item.game.rankingUrl, 'ranking', item.id)" target="_blank" rel="noopener noreferrer">
        Voir le classement<GameIcon name="external" :size="16" /><span class="sr-only"> {{ item.label }} (nouvel onglet)</span>
      </a>
    </template>
  </div>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.game-info { font-size: 14px; overflow-wrap: anywhere; }
.game-info p { margin: 0 0 12px; color: inherit; }
.top { display: block; margin-bottom: 5px; }
li { display: grid; align-items: center; gap: 10px; grid-template-columns: 24px minmax(0, 1fr) auto; min-height: 35px; border-top: 1px solid #80918166; font-variant-numeric: tabular-nums; }
li b { text-align: center; color: var(--depot-ink); background: var(--depot-sand); }
li:first-child b { background: var(--depot-yellow); }
li strong { max-width: 11ch; }
.depot-action { margin-top: 12px; font-size: 14px !important; }
.ranking { display: flex; gap: 7px; align-items: center; justify-content: center; min-height: 44px; text-decoration: underline; text-underline-offset: 4px; color: inherit; }
</style>
