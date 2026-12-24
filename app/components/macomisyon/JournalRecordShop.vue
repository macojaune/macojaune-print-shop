<script setup>
import GameIcon from './GameIcon.vue'
import RecordShopMission from './RecordShopMission.vue'

defineProps({ shop: { type: Object, required: true } })
const { projectLink } = useMacomisyonTracking()
</script>

<template>
  <section class="journal-project">
    <RecordShopMission :shop="shop" journal />
    <h3>Dans les bacs</h3>
    <p v-if="!shop.releases.length">Les sorties sont indisponibles pour le moment. Repasse un peu plus tard.</p>
    <ul v-else>
      <li v-for="record in shop.releases" :key="record.id">
        <a v-bind="projectLink(record.url, 'project', 'release')" target="_blank" rel="noopener noreferrer">
          <img v-if="record.cover" :src="record.cover" width="104" height="104" alt="" loading="lazy">
          <span v-else class="blank"><GameIcon name="vinyl" :size="45" /></span>
          <span class="info"><strong>{{ record.title }}</strong>{{ record.artist }}
            <span class="visit">Voir la sortie<GameIcon name="external" :size="15" /><span class="depot-sr-only"> (nouvel onglet)</span></span>
          </span>
        </a>
      </li>
    </ul>
  </section>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
h3 { margin: 18px 0; font: 400 32px/1 Tanker, sans-serif; }
ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr)); gap: 22px; margin: 0; padding: 0; list-style: none; }
a { display: flex; align-items: center; gap: 14px; color: inherit; }
img, .blank { width: min(36%, 104px); height: auto; aspect-ratio: 1; flex: none; object-fit: cover; background: #dcc8a4; }
.blank { display: grid; place-items: center; }
.info { display: grid; line-height: 1.35; }
strong { font-size: 19px; }
.visit { display: flex; gap: 7px; align-items: center; margin-top: 10px; font-size: 13px; font-weight: 700; text-decoration: underline; text-underline-offset: 4px; }
a:hover .visit { text-decoration-thickness: 2px; }
</style>
