<script setup lang="ts">
defineProps<{ compact?: boolean }>()
</script>

<template>
  <figure class="home-map-frame relative min-w-0" :class="{ 'home-map-compact': compact }">
    <NuxtLink
      to="/macomisyon"
      :aria-labelledby="compact ? 'home-map-name home-map-action' : 'home-map-title home-map-action'"
      :data-umami-event="compact ? 'LinkClick' : 'HomeClick'"
      :data-umami-section="compact ? 'primary_links' : 'hero'"
      :data-umami-position="compact ? 1 : undefined"
      data-umami-label="Explorer Maco’misyon"
      :data-umami-surface="compact ? 'link_page' : 'homepage'"
      class="home-map"
    >
      <div class="home-map-bar">
        <span id="home-map-name" class="home-map-name">Maco’misyon<i>.</i></span>
        <span class="home-map-new">Nouveau</span>
      </div>
      <div class="home-map-spread">
        <div class="home-map-view">
          <div class="home-map-image">
            <img
              src="/macomisyon/apercu-reperes-786.webp"
              srcset="/macomisyon/apercu-reperes-786.webp 786w, /macomisyon/apercu-reperes-1572.webp 1572w"
              :sizes="compact ? '(min-width: 601px) 560px, 100vw' : '(min-width: 1280px) 33vw, (min-width: 1024px) 55vw, 100vw'"
              width="1572"
              height="1077"
              fetchpriority="high"
              alt="La carte vue du ciel, avec les repères de plusieurs projets."
            >
            <span class="home-map-ping" aria-hidden="true" />
          </div>
        </div>
        <div class="home-map-copy">
          <h2 v-if="!compact" id="home-map-title">Mes projets sont cachés sur cette carte</h2>
          <p v-if="compact">J’ai caché mes projets dans les rues de Jarry.</p>
          <p v-else>Entre dans les lieux, joue et débloque la suite avec les autres.</p>
          <span id="home-map-action" class="home-map-action">Explorer la carte <span aria-hidden="true">→</span></span>
        </div>
      </div>
    </NuxtLink>
    <details class="map-credits absolute right-3 top-[3.375rem]">
      <summary aria-label="Crédits de la carte" title="Crédits de la carte" class="ml-auto grid size-11 cursor-pointer list-none place-items-center focus-visible:outline-2 focus-visible:outline-amber-400">
        <span aria-hidden="true" class="grid size-6 place-items-center rounded-full bg-black/75 text-sm text-white">ⓘ</span>
      </summary>
      <p class="m-0 bg-black px-3 py-2 text-xs leading-relaxed text-stone-200">
        © <a href="https://www.openstreetmap.org/copyright" class="underline">contributeurs OpenStreetMap</a><br>
        Relief <a href="https://geoservices.ign.fr/rgealti" class="underline">IGN</a> /
        <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" class="underline">Terrain Tiles</a>
      </p>
    </details>
  </figure>
</template>

<style scoped>
.map-credits summary::-webkit-details-marker { display: none; }
.home-map-frame { container-type: inline-size; }
/* Same frame, ink and yellow as the panels inside the map. */
.home-map {
  display: block;
  margin-right: 6px;
  border: 3px solid #ffcf43;
  background: #1a302a;
  color: #f6edce;
  box-shadow: 6px 6px 0 #7d6114;
  transition: transform .15s ease-out, box-shadow .15s ease-out;
}
.home-map:hover,
.home-map:active { transform: translate(3px, 3px); box-shadow: 3px 3px 0 #7d6114; }
.home-map:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 4px;
}
.home-map-bar {
  display: flex;
  min-height: 50px;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0 14px;
  background: #37513f;
}
.home-map-name,
.home-map-copy h2 {
  font-family: Tanker, sans-serif;
  font-weight: 400;
  line-height: 1;
  text-transform: uppercase;
  color: #ffcf43;
}
.home-map-name { font-size: 27px; }
.home-map-name i { font-style: normal; color: #f6edce; }
.home-map-new { padding: 5px 9px; background: #ffcf43; color: #1a302a; font-size: 12px; font-weight: 700; line-height: 1.3; }
.home-map-view { position: relative; overflow: hidden; background: #a5ccb9; }
.home-map-image { position: relative; }
.home-map-view img { display: block; width: 100%; height: auto; }
/* Sits on the yellow parcel marker drawn in the image. */
.home-map-ping {
  position: absolute;
  left: 68.9%;
  top: 68.5%;
  width: 11%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border: 3px solid #ffcf43;
  border-radius: 6px;
  animation: home-map-ping 1.8s ease-out infinite;
}
@keyframes home-map-ping {
  from { transform: scale(1); opacity: 1; }
  to { transform: scale(2); opacity: 0; }
}
.home-map-copy { padding: 18px 14px 14px; }
.home-map-copy h2 { margin: 0 0 7px; font-size: clamp(25px, 8.7cqi, 32px); text-wrap: balance; }
.home-map-copy p { margin: 0 0 16px; font-size: 15px; font-weight: 400; line-height: 1.45; color: #f0e9ce; }
.home-map-action {
  display: flex;
  min-height: 54px;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  background: #ffcf43;
  color: #1a302a;
  font-size: 17px;
  font-weight: 700;
}
.home-map:hover .home-map-action { background: #ffe593; }
.home-map-compact { margin-bottom: 6px; }
.home-map-compact .home-map-copy { padding: 14px; }
.home-map-compact .home-map-copy p { margin-bottom: 12px; font-size: 14px; }
.home-map-compact .home-map-action { min-height: 48px; }
@container (min-width: 600px) {
  .home-map-spread { display: grid; grid-template-columns: 3fr 2fr; }
  /* The image fills the row; its marker halo scales with it. */
  .home-map-view { min-height: 41cqi; }
  .home-map-image { position: absolute; left: 50%; height: 100%; aspect-ratio: 1572 / 1077; translate: -50%; }
  .home-map-copy { display: flex; flex-direction: column; justify-content: center; padding: 18px; }
  .home-map-copy h2 { margin-bottom: 10px; font-size: clamp(28px, 4.6cqi, 44px); }
  .map-credits { right: calc(40% + 10px); }
}
@media (prefers-reduced-motion: reduce) {
  .home-map { transition: none; }
  .home-map-ping { animation: none; }
}
</style>
