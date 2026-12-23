<script setup>
import { computed } from 'vue'

const props = defineProps({
  days: { type: Number, default: null },
  feed: { type: Object, default: null },
})
const session = computed(() => props.feed?.session)
const started = computed(() => session.value?.startedAt && new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'America/Guadeloupe', day: 'numeric', month: 'short',
}).format(new Date(session.value.startedAt)))
const digits = computed(() => props.days === null ? '' : String(props.days).padStart(2, '0'))
</script>

<template>
  <div v-if="digits || session || feed?.pot != null" class="scoreboard">
    <div v-if="digits" class="day-counter">
      <span class="sr-only">{{ days }} {{ days > 1 ? 'jours' : 'jour' }} sans scolo</span>
      <span :key="digits" class="reels" aria-hidden="true">
        <span v-for="(digit, i) of digits" :key="i" class="digit">
          <span class="roll" :style="{ animationDelay: i * 85 + 'ms' }">
            <span v-for="n of 6" :key="n">{{ (Number(digit) + 4 + n) % 10 }}</span>
          </span>
        </span>
      </span>
      <span class="legend" aria-hidden="true">{{ days > 1 ? 'Jours' : 'Jour' }}<br>sans scolo</span>
    </div>
    <div v-if="session || feed?.pot != null" class="betting">
      <div v-if="session">
        <strong>{{ session.status === 'open' ? 'Session ouverte' : 'Session close' }}</strong>
        <span><time v-if="started" :datetime="session.startedAt">{{ session.status === 'open' ? 'Depuis le' : 'Du' }} {{ started }} · </time>{{ session.participants }} joueur{{ session.participants > 1 ? 's' : '' }}</span>
      </div>
      <div v-if="feed.pot != null">
        <strong>{{ feed.pot.toLocaleString('fr-FR') }} ZIKAK</strong>
        <span>en jeu</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scoreboard {
  --tile: clamp(52px, 8.5svh, 84px);
  position: relative; margin-inline: auto; width: fit-content; min-width: min(300px, 96%); max-width: 100%;
  color: #fff3cc; background: linear-gradient(170deg, #294d45, #133432);
  border: 5px solid #aa6940; border-top-color: #e4a363; border-bottom-color: #89452d;
  border-radius: 6px; box-shadow: inset 0 0 0 2px #142b28, 0 3px #643c30, 0 7px 0 #825c3b38;
  padding: 10px 19px; text-align: center;
}
.scoreboard::before, .scoreboard::after {
  content: ''; position: absolute; top: 8px; bottom: 8px; width: 5px;
  background: radial-gradient(circle closest-side, #f8d68b 85%, transparent) top / 5px 5px no-repeat,
              radial-gradient(circle closest-side, #d6a960 85%, transparent) bottom / 5px 5px no-repeat;
}
.scoreboard::before { left: 7px; }
.scoreboard::after { right: 7px; }
.day-counter { display: flex; justify-content: center; align-items: center; gap: 16px; }
.legend { font: 400 calc(var(--tile) * .5)/.96 Tanker, sans-serif; text-align: left; letter-spacing: .025em; text-shadow: 0 2px #102521; }
.reels { display: flex; gap: 4px; background: #0e1e1a; padding: 4px; border-radius: 5px; box-shadow: 0 1px #ffffff38; }
.digit {
  position: relative; display: block; width: calc(var(--tile) * .74); height: var(--tile); overflow: hidden;
  border-radius: 3px; color: #ffda5c; background: linear-gradient(#374341, #1d2927 50%, #303b37 50%, #1b2625);
  font: 400 calc(var(--tile) * .91)/var(--tile) Tanker, sans-serif;
}
.digit::after { content: ''; position: absolute; inset: 49% 0 auto; height: 2px; background: #0a1616b3; box-shadow: 0 1px #ffffff26; }
.roll, .roll span { display: block; height: var(--tile); }
.roll { transform: translateY(-500%); }
@media (prefers-reduced-motion: no-preference) {
  .roll { animation: roll .84s cubic-bezier(.15,.55,.24,1) backwards; }
  @keyframes roll { from { transform: translateY(0); } }
}
.betting { display: flex; justify-content: center; align-items: center; font-size: 12px; line-height: 1.25; gap: 14px; }
.day-counter + .betting { border-top: 1px solid #fff3cc4a; padding-top: 7px; margin-top: 8px; }
.betting > div + div { border-left: 1px solid #fff3cc4a; padding-left: 14px; }
.betting strong { display: block; font-size: 14px; color: #ffda5c; }
@media (max-height: 680px), (max-width: 390px) and (max-height: 760px), (max-width: 360px) {
  .scoreboard { --tile: 44px; padding: 6px 15px; border-width: 4px; min-width: min(260px, 96%); }
  .betting { font-size: 11px; gap: 9px; }
  .betting strong { font-size: 13px; }
  .betting > div + div { padding-left: 9px; }
  .day-counter + .betting { padding-top: 4px; margin-top: 4px; }
}
</style>
