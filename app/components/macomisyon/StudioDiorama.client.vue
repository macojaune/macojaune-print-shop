<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import GameIcon from './GameIcon.vue'

const props = defineProps({
  stages: { type: Array, required: true },
  photos: { type: Array, required: true },
  used: Boolean,
  paused: Boolean,
  selected: { type: String, default: null },
})
const emit = defineEmits(['select', 'print', 'shoot', 'ready', 'error'])
const canvas = ref(null)
const markers = ref([])
const available = ref(false)
const flashing = ref(0)
const shutter = computed(() => markers.value.find(marker => marker.id === 'camera' && marker.visible))
const labels = computed(() => markers.value.flatMap(marker => {
  const stage = props.stages.find(item => item.id === marker.id)
  return stage && marker.visible ? [{ ...marker, label: stage.label, title: stage.title, completed: stage.completed }] : []
}))
const completed = computed(() => props.stages.filter(stage => stage.completed).map(stage => stage.id))
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
let world, panelObserver, panel
let alive = true

function availability(value) {
  available.value = value
  emit(value ? 'ready' : 'error')
}
function frameStation() {
  if (!world) return
  const next = props.selected && canvas.value?.closest('.studio-house')?.querySelector('.depot-panel')
  if (next !== panel) {
    if (panel) panelObserver.unobserve(panel)
    panel = next
    if (panel) panelObserver.observe(panel)
  }
  world.focusStation(props.selected, panel?.getBoundingClientRect())
}
watch(() => [completed.value.join(), props.selected], () => {
  world?.setState(completed.value, props.selected)
  frameStation()
}, { flush: 'post' })
watch(() => props.paused, value => world?.setPaused(value))

onMounted(async () => {
  try {
    const { createStudioWorld } = await import('../../lib/macomisyon/studio/world.js')
    if (!alive) return
    world = createStudioWorld(canvas.value, {
      reducedMotion,
      onMarkers: value => { markers.value = value },
      onSelect: id => { if (props.stages.some(stage => stage.id === id)) emit('select', id) },
      onPrint: slot => emit('print', slot),
      onShoot: () => emit('shoot'),
      onAvailability: availability,
    })
    panelObserver = new ResizeObserver(frameStation)
    panelObserver.observe(canvas.value)
    world.setState(completed.value, props.selected)
    world.show(props.photos)
    world.setPaused(props.paused)
    frameStation()
    availability(true)
  } catch {
    if (alive) availability(false)
  }
})
onBeforeUnmount(() => { alive = false; panelObserver?.disconnect(); world?.dispose() })
defineExpose({
  shoot(print) {
    if (!reducedMotion()) flashing.value++
    world?.shoot(print)
  },
  preload: photo => world?.preload(photo),
  zoomBy: factor => world?.zoomBy(factor),
  resetView: () => world?.resetView(),
  getDebug: () => world?.getDebug(),
})
</script>

<template>
  <div class="studio-diorama">
    <canvas ref="canvas" role="img" aria-label="Studio photo en coupe. Un pélican pose devant un fond blanc, face à un appareil sur trépied. Des polaroids sèchent sur un fil." />
    <template v-if="available">
      <button
        v-for="marker in labels" v-show="!paused" :key="marker.id" type="button"
        class="studio-marker" :class="{ done: marker.completed }" :data-station="marker.id"
        :style="{ left: marker.x + 'px', top: marker.y + 'px', '--arrow': marker.arrow + 'px' }"
        :aria-label="marker.title + (marker.completed ? ', étape faite' : ', étape à faire')"
        @click="emit('select', marker.id)"
      >
        <span class="tag"><GameIcon v-if="marker.completed" name="check" :size="16" /><i v-else /><span class="name">{{ marker.label }}</span></span>
      </button>
      <button
        v-if="shutter" v-show="!paused" type="button" class="studio-marker shutter" :class="{ calling: !used }"
        :style="{ left: shutter.x + 'px', top: shutter.y + 'px', '--arrow': shutter.arrow + 'px' }"
        aria-label="Prendre une photo avec l’appareil" @click="emit('shoot')"
      >
        <span class="tag"><GameIcon name="camera" :size="18" /><span class="name">Déclenche&nbsp;!</span></span>
      </button>
      <span v-if="flashing" :key="flashing" class="flash" aria-hidden="true" />
    </template>
  </div>
</template>

<style scoped>
.studio-diorama { position: relative; flex: 1; width: 100%; min-height: 0; overflow: hidden; isolation: isolate; }
.studio-diorama canvas { display: block; position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; }
.studio-marker {
  position: absolute; z-index: 1; transform: translate(-50%, -100%); display: grid; place-items: end center;
  min-width: 44px; min-height: 44px; padding: 0 0 12px; border: 0; background: transparent; color: #172f2c; cursor: pointer;
}
.studio-marker::after {
  position: absolute; content: ''; width: 11px; height: 11px; background: var(--tag, #fff5d9); left: calc(50% - 6px + var(--arrow));
  bottom: 7px; transform: rotate(45deg); border: solid #182e27; border-width: 0 2px 2px 0;
}
.tag {
  display: flex; align-items: center; gap: 6px; padding: 5px 8px 5px 6px; background: var(--tag, #fff5d9);
  border: 2px solid #182e27; border-radius: 5px; box-shadow: 0 3px 0 #182e27, 0 5px 8px #2c201950;
  font: 700 14px/1 'Space Grotesk', sans-serif; white-space: nowrap;
}
/* Above the arrow, which would cut the descenders. */
.name { position: relative; z-index: 1; }
.tag i { width: 12px; height: 12px; border: 2px solid currentColor; border-radius: 50%; }
.tag svg { stroke-width: 3.4; }
.done { --tag: #ffce35; }
.studio-marker:hover { --tag: white; }
/* The one thing to press first. Red like the button of the camera. */
.shutter { --tag: #b93424; z-index: 2; color: #fff8e6; }
.shutter:hover { --tag: #98271a; }
.shutter .tag { font-size: 15px; }
.shutter .tag svg { stroke-width: 2.4; }
.calling { animation: call 1.6s ease-in-out infinite; }
@keyframes call { 0%, 60%, 100% { translate: 0 0; } 30% { translate: 0 -7px; } }
.studio-marker:focus-visible { outline: 3px solid #6e3429; outline-offset: 1px; border-radius: 5px; }
.flash { position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: 0; background: radial-gradient(circle at 42% 46%, #fffdf2 0, #fff8dfb8 38%, #fff5d300 82%); animation: flash .5s ease-out; }
@keyframes flash { 0% { opacity: 0; } 14% { opacity: .85; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .flash { display: none; } .calling { animation: none; } }
@media (max-width: 360px) { .tag { font-size: 13px; } }
</style>
