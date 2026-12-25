<script setup>
import GameIcon from './GameIcon.vue'

const { projectLink } = useMacomisyonTracking()
defineProps({
  spot: { type: Object, required: true },
})
</script>

<template>
  <figure class="studio-spot">
    <img :src="spot.photo" :alt="'Photo prise à cet endroit : ' + spot.title" width="1080" height="720" loading="lazy" decoding="async">
    <figcaption>
      <span>{{ spot.city }}</span>
      <span>Photo : <a v-if="spot.creditUrl" :href="spot.creditUrl" target="_blank" rel="noopener noreferrer">{{ spot.creditName }}<span class="depot-sr-only"> (nouvel onglet)</span></a><template v-else>{{ spot.creditName }}</template></span>
    </figcaption>
    <a class="depot-action" v-bind="projectLink(spot.url, 'spot')" target="_blank" rel="noopener noreferrer">Voir la fiche du lieu<GameIcon name="external" /><span class="depot-sr-only"> (nouvel onglet)</span></a>
  </figure>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.studio-spot { margin: 0; }
img { display: block; width: 100%; height: auto; aspect-ratio: 3 / 2; object-fit: cover; object-position: 50% 45%; border: 7px solid #fffaf0; border-bottom-width: 18px; background: #e4dcc4; }
figcaption { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 14px; margin: 4px 0 8px; font-size: 13px; }
figcaption a { display: inline-flex; align-items: center; min-height: 44px; color: inherit; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
.depot-action { justify-content: space-between; }
</style>
