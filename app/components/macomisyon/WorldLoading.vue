<script setup lang="ts">
defineProps<{ status: string }>()
</script>

<template>
  <div class="maco-loading" role="status">
    <div class="maco-stack" aria-hidden="true">
      <span>MACO</span>
      <span>MACO</span>
      <span>MACO</span>
    </div>
    <span class="maco-status">{{ status }}</span>
  </div>
</template>

<style scoped>
.maco-loading {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  container-type: size;
  display: grid;
  place-content: center;
  justify-items: center;
  background: #1a302a;
  color: #f6edce;
}

.maco-stack {
  display: flex;
  flex-direction: column-reverse;
  gap: .07em;
  font: 400 min(96px, 22cqw, 14cqh)/1 Tanker, sans-serif;
  color: #1a302a;
}

.maco-stack span {
  display: grid;
  place-items: center;
  min-width: 2.45em;
  padding-inline: .12em;
  height: 1em;
  transform-origin: bottom center;
  background: #ffcf43;
  rotate: -1.5deg;
}

.maco-stack span:nth-child(2) {
  background: #ef8056;
  translate: 6%;
  rotate: 2deg;
}

.maco-stack span:last-child {
  background: #f6edce;
  translate: -4%;
  rotate: -2.5deg;
}

.maco-status {
  margin-top: min(32px, 5cqh);
  font: 500 14px/1.4 'Space Grotesk', sans-serif;
}

@media (prefers-reduced-motion: no-preference) {
  /* Keep the three impacts and the exit on one clock, including on repeat. */
  .maco-stack { animation: clear-stack 1.8s ease-in infinite; }
  .maco-stack span { animation: drop-base 1.8s ease-in infinite; }
  .maco-stack span:nth-child(2) { animation-name: drop-middle; }
  .maco-stack span:last-child { animation-name: drop-top; }
}

@keyframes drop-base {
  0% { opacity: 0; transform: translateY(-280%) rotate(-7deg); }
  4% { opacity: 1; }
  16% { transform: scale(1.04, .91); animation-timing-function: ease-out; }
  21% { transform: translateY(-12%); }
  26%, 100% { transform: none; }
}

@keyframes drop-middle {
  0%, 16% { opacity: 0; transform: translateY(-190%) rotate(9deg); }
  20% { opacity: 1; }
  30% { transform: scale(1.03, .92); animation-timing-function: ease-out; }
  35% { transform: translateY(-10%); }
  40%, 100% { transform: none; }
}

@keyframes drop-top {
  0%, 30% { opacity: 0; transform: translateY(-110%) rotate(-8deg); }
  34% { opacity: 1; }
  42% { transform: scale(1.03, .93); animation-timing-function: ease-out; }
  47% { transform: translateY(-8%); }
  52%, 100% { transform: none; }
}

@keyframes clear-stack {
  0%, 84% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: translateY(12%) scale(.94); }
}
</style>
