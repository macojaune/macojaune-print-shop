<template>
  <div class="relative w-full px-4 py-8 lg:px-6 lg:py-10">
    <div class="mx-auto flex max-w-[1680px] flex-col gap-16 lg:gap-24">
      <section class="grid items-start gap-7 border-b border-amber-200/10 pb-12 lg:grid-cols-12 lg:gap-x-12 lg:gap-y-6 lg:pb-16">
        <div class="lg:col-span-5 lg:self-end">
          <p class="mb-2 text-[11px] uppercase tracking-[0.2em] sm:mb-4 sm:tracking-[0.34em] text-amber-300/70">
            Maco (n.m.) : Curieux, touche-à-tout.
          </p>
          <h1 class="font-display text-[2.5rem] leading-[0.95] text-white sm:text-6xl lg:max-w-[10ch] lg:text-7xl">
            Je suis
            <span class="text-amber-400">Macojaune.</span>
          </h1>
        </div>

        <figure class="home-map-frame relative min-w-0 lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1 lg:self-center">
          <NuxtLink
            to="/macomisyon"
            aria-labelledby="home-map-title home-map-action"
            data-umami-event="HomeClick"
            data-umami-section="hero"
            data-umami-label="Explorer Maco’misyon"
            data-umami-surface="homepage"
            class="home-map"
          >
            <div class="home-map-bar">
              <span class="home-map-name">Maco’misyon<i>.</i></span>
              <span class="home-map-new">Nouveau</span>
            </div>
            <div class="home-map-spread">
              <div class="home-map-view">
                <div class="home-map-image">
                  <img
                    src="/macomisyon/apercu-reperes-786.webp"
                    srcset="/macomisyon/apercu-reperes-786.webp 786w, /macomisyon/apercu-reperes-1572.webp 1572w"
                    sizes="(min-width: 1280px) 33vw, (min-width: 1024px) 55vw, 100vw"
                    width="1572"
                    height="1077"
                    fetchpriority="high"
                    alt="La carte vue du ciel, avec les repères de plusieurs projets."
                  >
                  <span class="home-map-ping" aria-hidden="true" />
                </div>
              </div>
              <div class="home-map-copy">
                <h2 id="home-map-title">Mes projets sont cachés sur cette carte</h2>
                <p>Entre dans les lieux, joue et débloque la suite avec les autres.</p>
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

        <div class="lg:col-span-5 lg:col-start-1 lg:row-start-2">
          <p class="max-w-[18ch] font-display text-3xl leading-[1.08] text-amber-400 sm:text-4xl lg:text-[3.4rem] lg:leading-[1.02]">
            Photographe,
            curieux
            et passionné.
          </p>
          <p class="mt-5 max-w-[40ch] text-base leading-7 text-stone-200 lg:text-[1.12rem] lg:leading-8">
            Ici, tu peux voir mes réalisations, participer aux prochains projets et bien plus encore.
          </p>

          <NuxtLink
            to="/a-propos"
            data-umami-event="HomeClick"
            data-umami-section="hero"
            data-umami-label="En savoir plus"
            data-umami-surface="homepage"
            class="mt-6 inline-flex min-h-11 w-fit items-center gap-2 border border-white/12 bg-white/[0.03] px-4 py-2 text-[11px] uppercase tracking-[0.28em] text-stone-300 transition hover:border-amber-200/28 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            <span>En savoir plus</span>
            <span aria-hidden="true">→</span>
          </NuxtLink>
        </div>
      </section>

      <section class="space-y-16 lg:space-y-24">
        <ProjectsSection />
        <RunsSection />
        <BlogSection />
      </section>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { buildSiteOgImagePath } from '../utils/og-images'

const description =
    "Rencontrez Macojaune, le photographe-entrepreneur-développeur méga curieux ! Ce personnage public jeune et dynamique est avide de découvertes et ne recule devant rien pour vivre pleinement sa vie. Avec ses compétences en photographie et en développement web, il vous emmène dans un univers fascinant où la créativité et la technologie se mêlent harmonieusement. Suivez ses aventures entrepreneuriales les plus folles et ses projets les plus étonnants sur son site. Et n'oubliez pas de le rejoindre sur les réseaux sociaux pour vivre l'expérience Macojaune à fond !"
const socialImage = `https://macojaune.com${buildSiteOgImagePath({
    title: 'Macojaune',
    eyebrow: 'Photographie',
    description: 'Séries photo, projets et univers visuel de Macojaune.',
    image: '/pictures/dsc06261.jpg'
})}`

useHead({
    title: 'Macojaune.com - Galerie photo',
    meta: [
        {
            name: 'title',
            content: 'Macojaune.com - Photographe, Développeur Web, Entrepreneur et Grand Curieux'
        },
        {
            name: 'description',
            content: description
        },
        { property: 'og:type', content: 'website' },
        { property: 'og:url', content: 'https://macojaune.com/' },
        { property: 'og:title', content: 'Macojaune.com - Photographe, Développeur Web, Entrepreneur et Grand Curieux' },
        {
            property: 'og:description',
            content: description
        },
        { property: 'og:image', content: socialImage },
        {
            property: 'twitter:card', content: 'summary_large_image'
        },
        { property: 'twitter:url', content: 'https://macojaune.com/' },
        { property: 'twitter:title', content: 'Macojaune.com - Photographe, Développeur Web, Entrepreneur et Grand Curieux' },
        {
            property: 'twitter:description',
            content: description
        },
        { property: 'twitter:image', content: socialImage }
    ],
    link: [
        {
            rel: 'canonical',
            href: 'https://macojaune.com/'
        }
    ],
    script: [
        {
            type: 'application/ld+json',
            innerHTML: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'BreadcrumbList',
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        item: {
                            '@id': 'https://macojaune.com',
                            name: 'Homepage'
                        }
                    }
                ]
            })
        }
    ]
})
</script>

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
