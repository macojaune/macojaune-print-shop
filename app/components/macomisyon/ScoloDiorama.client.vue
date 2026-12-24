<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import GameIcon from './GameIcon.vue'

const { interact } = useMacomisyonTracking()
const props = defineProps({
  games: { type: Array, required: true },
  completed: { type: Array, default: () => [] },
  paused: { type: Boolean, default: false },
  selected: { type: String, default: null },
})
const emit = defineEmits(['select', 'ready', 'error'])
const canvas = ref(null)
const markers = ref([])
const available = ref(false)
const stations = computed(() => markers.value.flatMap(marker => {
  const item = props.games.find(game => game.id === marker.id)
  return item && marker.visible ? [{ ...marker, ...item }] : []
}))
const burst = ref(null)
let timer
function squash(point) {
  interact('squash')
  clearTimeout(timer)
  burst.value = { ...point, time: performance.now() }
  timer = setTimeout(() => { burst.value = null }, 600)
}
let world
let panelObserver
let panel
let alive = true

function availability(value) {
  available.value = value
  emit(value ? 'ready' : 'error')
}

function frameStation() {
  if (!world) return
  const next = props.selected && canvas.value?.closest('.scolo-house')?.querySelector('.depot-panel')
  if (next !== panel) {
    if (panel) panelObserver.unobserve(panel)
    panel = next
    if (panel) panelObserver.observe(panel)
  }
  world.focusStation(props.selected, panel?.getBoundingClientRect())
}
watch(() => [props.completed, props.selected], () => {
  world?.setState(props.completed, props.selected)
  frameStation()
}, { deep: true, flush: 'post' })
watch(() => props.paused, value => world?.setPaused(value))

onMounted(async () => {
  try {
    const { createScoloWorld } = await import('../../lib/macomisyon/scolo/world.js')
    if (!alive) return
    world = createScoloWorld(canvas.value, {
      onMarkers: value => { markers.value = value },
      onSelect: id => emit('select', id),
      onAvailability: availability,
      onSquash: squash,
    })
    panelObserver = new ResizeObserver(frameStation)
    panelObserver.observe(canvas.value)
    world.setState(props.completed, props.selected)
    world.setPaused(props.paused)
    frameStation()
    availability(true)
  } catch {
    if (alive) availability(false)
  }
})
onBeforeUnmount(() => { alive = false; clearTimeout(timer); panelObserver?.disconnect(); world?.dispose() })
defineExpose({
  zoomBy: factor => world?.zoomBy(factor),
  resetView: () => world?.resetView(),
  getDebug: () => world?.getDebug(),
})
</script>

<template>
  <div class="scolo-diorama">
    <canvas ref="canvas" role="img" aria-label="Maison créole en coupe. Des scolos courent entre la sandale au sol et le coutelas sur la table." />
    <template v-if="available">
      <button
        v-for="marker in stations" v-show="!paused" :key="marker.id" type="button"
        class="scolo-marker" :class="{ unlocked: marker.unlocked }"
        :data-station="marker.id"
        :style="{ left: marker.x + 'px', top: marker.y + 'px', '--arrow': marker.arrow + 'px' }"
        :aria-label="marker.label + (marker.unlocked === null ? ', données indisponibles' : marker.unlocked ? ', mini-jeu débloqué' : ', mini-jeu verrouillé')"
        @click="emit('select', marker.id)"
      >
        <span class="tag">
          <GameIcon :name="marker.unlocked === null ? 'arcade' : marker.unlocked ? 'check' : 'lock'" :size="19" />
          {{ marker.label }}
        </span>
      </button>
      <button type="button" class="squash" @click="world?.squashOne()">Écraser un scolo pour rire</button>
      <span v-if="burst" :key="burst.time" class="burst" :style="{ left: burst.x + 'px', top: burst.y + 'px' }" role="status">Paf !</span>
    </template>
  </div>
</template>

<style scoped>
.scolo-diorama { position: relative; flex: 1; width: 100%; min-height: 0; overflow: hidden; isolation: isolate; }
.scolo-diorama canvas { display: block; position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; }
.scolo-marker {
  position: absolute; z-index: 1; transform: translate(-50%, -100%); display: grid; place-items: start center;
  min-height: 44px; padding: 0 0 12px; border: 0; background: transparent; color: #172f2c; cursor: pointer;
}
.scolo-marker::after {
  position: absolute; content: ''; width: 12px; height: 12px; background: var(--tag, #fff5d9); left: calc(50% - 6px + var(--arrow));
  bottom: 7px; transform: rotate(45deg); border: solid #182e27; border-width: 0 2px 2px 0;
}
.tag {
  display: flex; align-items: center; gap: 5px; background: var(--tag, #fff5d9); padding: 4px 8px 4px 4px;
  border: 2px solid #182e27; border-radius: 5px; box-shadow: 0 3px 0 #182e27, 0 5px 8px #2c201950;
  font: 700 14px/1 'Space Grotesk', sans-serif;
}
.unlocked { --tag: #ffce35; }
.tag svg { padding: 2px; width: 21px; height: 21px; stroke-width: 2.4; }
.unlocked svg { background: #182e27; color: #fff8cc; stroke-width: 3.2; border-radius: 50%; }
.scolo-marker:hover { --tag: white; }
.scolo-marker:focus-visible { outline: 3px solid #6e3429; outline-offset: 1px; border-radius: 5px; }
.squash { position: absolute; bottom: 10px; left: 10px; min-height: 44px; background: #1a302a; padding: 5px 9px; }
.squash:not(:focus-visible) { clip-path: inset(50%); pointer-events: none; }
.burst {
  pointer-events: none; position: absolute; transform: translate(-50%, -80%) rotate(-12deg); color: #fff2b5;
  font: 400 38px/1 Tanker, sans-serif; -webkit-text-stroke: 4px #482733; paint-order: stroke fill; text-shadow: 2px 4px #cb3d24;
}
@media (prefers-reduced-motion: no-preference) {
  .burst { animation: pop .6s ease-out; }
  @keyframes pop {
    0% { transform: translate(-50%, -40%) scale(.25); }
    30% { transform: translate(-50%, -110%) scale(1.25) rotate(-17deg); }
    100% { transform: translate(-50%, -145%) rotate(-10deg); opacity: 0; }
  }
}
@media (max-width: 360px) {
  .tag { font-size: 13px; padding-right: 5px; gap: 3px; }
}
</style>
