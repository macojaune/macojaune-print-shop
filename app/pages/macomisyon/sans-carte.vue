<script setup>
import GameIcon from '../../components/macomisyon/GameIcon.vue'
import { describePlaces, journalPath, journalPlace, journalUrl, places, placeStatus } from '../../lib/macomisyon/places.js'
import { bankProgress, createBankStore, isBankDemo } from '../../lib/macomisyon/bank/model.js'
import { devToolsFlag } from '../../lib/macomisyon/dev-tools.js'
import { createStore, initialState } from '../../lib/macomisyon/depot/model.js'
import { studioStages } from '../../lib/macomisyon/studio/model.js'
import { scoloState, daysWithoutScolo } from '../../lib/macomisyon/scolo/model.js'

definePageMeta({ layout: 'macomisyon', pageTransition: false })
const route = useRoute()
const lieu = computed(() => route.query.lieu)
const devTools = import.meta.dev || devToolsFlag(useRuntimeConfig().public.macomisyonDevTools)
// Each source can fail independently. Only the index needs them all.
const interior = ['studio', 'disquaire'].includes(lieu.value) ? lieu.value : journalPlace(places, lieu.value)?.interior
const { data } = await useAsyncData('journal-' + (interior || 'lieux'), async () => {
  const options = { timeout: 8000, retry: 0 }
  const [depot, house, bank, shop, studio] = await Promise.all([
    interior && interior !== 'depot-q' ? null : $fetch('/api/macomisyon/depot-q', options).catch(() => null),
    interior && interior !== 'scolo' ? null : $fetch('/api/macomisyon/house', options)
      .then(feed => ({ feed, days: daysWithoutScolo(feed.lastEncounterAt) }))
      .catch(() => null),
    interior && interior !== 'bank' ? null : $fetch('/api/macomisyon/bank', options).catch(() => null),
    interior && interior !== 'disquaire' ? null : $fetch('/api/macomisyon/record-shop', {
      ...options, query: interior ? undefined : { door: 1 },
    }).catch(() => null),
    // The index only learns whether the door is open. The project stays inside.
    interior && interior !== 'studio' ? null : $fetch('/api/macomisyon/studio', options)
      .then(feed => interior || !feed.open ? feed : { open: true }).catch(() => null),
  ])
  return { depot, house, bank, studio, shop }
})
const demoDepot = ref(initialState())
const depot = computed(() => data.value.depot?.active === false ? demoDepot.value
  : data.value.depot?.active === true ? data.value.depot : null)
const demoBank = ref(devTools && isBankDemo(data.value.bank) ? createBankStore({ storage: null }).getState() : null)
const bank = computed(() => bankProgress(data.value.bank, demoBank.value))
const world = computed(() => describePlaces({
  bankGoal: bank.value.goal,
  bankUnlocked: bank.value.state.completed.includes('curiosity'),
  depotRepaired: depot.value?.repaired,
  houseReady: scoloState(data.value.house?.feed).ready,
  studioOpen: data.value.studio?.open === true,
  recordShopOpen: data.value.shop?.open === true,
}))
const door = computed(() => journalPlace(world.value, lieu.value))
const measure = provideMacomisyonTracking('journal', id =>
  (id === 'memebank' && bank.value.simulated) || (id === 'quilivreou' && data.value.depot?.active === false))
const { toSiteUrl } = useAssetUrls()
const shareImage = toSiteUrl('/macomisyon/partage.jpg')
const shareImageAlt = 'La carte 3D de Maco’misyon : Jarry, ses lieux à découvrir et un volcan géant.'
useSeoMeta({
  title: () => (door.value?.name || 'Les lieux') + ' · Maco’misyon sans carte',
  description: 'Ouvre le carnet de Maco’misyon pour découvrir les lieux et suivre leurs Komisyon.',
  robots: 'noindex, nofollow',
  ogType: 'website',
  ogSiteName: 'Macojaune',
  ogLocale: 'fr_FR',
  ogUrl: toSiteUrl('/macomisyon/sans-carte'),
  ogTitle: () => (door.value?.name || 'Les lieux') + ' · Maco’misyon sans carte',
  ogDescription: 'Ouvre le carnet de Maco’misyon pour découvrir les lieux et suivre leurs Komisyon.',
  ogImage: shareImage,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageType: 'image/jpeg',
  ogImageAlt: shareImageAlt,
  twitterCard: 'summary_large_image',
  twitterTitle: () => (door.value?.name || 'Les lieux') + ' · Maco’misyon sans carte',
  twitterDescription: 'Ouvre le carnet de Maco’misyon pour découvrir les lieux et suivre leurs Komisyon.',
  twitterImage: shareImage,
  twitterImageAlt: shareImageAlt,
})

const groups = computed(() => [
  { title: 'Les Komisyon', places: world.value.filter(place => place.interior) },
  { title: 'Dans le quartier', places: world.value.filter(place => !place.interior) },
])
onMounted(() => {
  if (demoBank.value) demoBank.value = createBankStore().getState()
  if (data.value.depot?.active === false) demoDepot.value = createStore().getState()
  if (door.value?.available) {
    const fromList = document.referrer.startsWith(location.origin + journalPath)
    measure.enter(door.value.id, fromList ? 'list' : 'direct', !document.hidden)
  }
})
</script>

<template>
  <main class="journal">
    <header class="mast">
      <a :href="door ? journalPath + '#' + door.icon : '/'" @click.exact="measure.leavePage('list')"><GameIcon name="back" :size="16" />{{ door ? 'Les lieux' : 'Retour au site' }}</a>
      <span>Maco’misyon<b>.</b></span>
      <a href="/macomisyon" @click.exact="measure.leavePage('world')"><GameIcon name="map" />Carte 3D</a>
    </header>

    <article v-if="door" class="book inside">
      <header class="bar">
        <GameIcon :name="door.icon" :size="32" />
        <h1>{{ door.name }}</h1>
      </header>
      <div class="paper">
        <p class="clue">{{ door.description }}</p>
        <MacomisyonJournalDepot
          v-if="door.interior === 'depot-q'" :state="depot"
          :demo="data.depot?.active === false" :unavailable="!depot"
        />
        <MacomisyonJournalScolo v-else-if="door.interior === 'scolo'" :feed="data.house?.feed" :days="data.house?.days" />
        <MacomisyonJournalRecordShop v-else-if="door.interior === 'disquaire' && data.shop.project" :shop="data.shop" />
        <MacomisyonJournalStudio v-else-if="door.interior === 'studio' && data.studio.project" :project="data.studio.project" :stages="studioStages(data.studio.stages, data.studio.counts)" :photos="data.studio.photos.slice(0, 6)" />
        <template v-else-if="door.interior === 'bank'">
          <div class="curiosity">
            <h2 v-if="!door.available">Lever le rideau</h2>
            <p>{{ bank.label }}</p>
          </div>
          <MacomisyonJournalBank v-if="door.available" :state="bank.state" :demo="bank.simulated" />
          <a v-else class="depot-action" v-bind="measure.cardLink(door)" target="_blank" rel="noopener noreferrer" :aria-label="`${door.externalLabel} (nouvel onglet)`">{{ door.externalLabel }}</a>
        </template>
        <a class="return" :href="journalPath + '#' + door.icon" @click.exact="measure.leavePage('list')"><GameIcon name="back" />Retour aux lieux</a>
      </div>
    </article>

    <section v-else class="book">
      <header class="bar">
        <h1>Les lieux</h1>
        <p>Entre pour découvrir les projets et suivre leurs Komisyon.</p>
      </header>
      <div class="spread">
        <section v-for="group in groups" :key="group.title" class="leaf">
          <h2>{{ group.title }}<span>{{ group.places.length }}</span></h2>
          <ul>
            <li v-for="place in group.places" :id="place.icon" :key="place.id" tabindex="-1">
              <span class="stamp" :class="{ muted: !place.available && !place.kind }"><GameIcon :name="place.icon" :size="26" /></span>
              <div>
                <h3>{{ place.name }}</h3>
                <p>{{ place.description }}</p>
                <p v-if="place.interior === 'bank'">{{ bank.label }}</p>
                <a v-if="place.interior && place.available" :href="journalUrl(place.interior, world)" class="depot-action" @click="measure.placeOpen(place.id, 'list')">
                  {{ place.enterLabel }}<GameIcon name="arrow" :size="18" />
                </a>
                <a v-if="place.externalUrl" :class="place.interior && !place.available ? 'depot-action' : 'external-link'" v-bind="measure.cardLink(place)" target="_blank" rel="noopener noreferrer" :aria-label="`${place.externalLabel} (nouvel onglet)`">
                  {{ place.externalLabel }}<GameIcon v-if="place.kind === 'external'" name="external" :size="16" />
                </a>
                <small v-else-if="!place.kind && !place.interior"><GameIcon name="lock" :size="14" />{{ placeStatus(place) }}</small>
              </div>
            </li>
          </ul>
        </section>
      </div>
    </section>
  </main>
</template>

<style scoped src="../../assets/css/macomisyon-interior.css"></style>
<style scoped>
.journal {
  --depot-ink: #1a302a;
  --depot-sand: #f6edce;
  --depot-yellow: #ffcf43;
  --depot-mint: #b6d4b8;
  min-height: 100svh;
  padding: 0 clamp(10px, 3vw, 36px) 42px;
  background: #101b1c;
  color: var(--depot-sand);
  font: 400 15px/1.55 'Space Grotesk', sans-serif;
  overflow-wrap: anywhere;
}
.journal :deep(p), .return, .mast a { color: inherit; }
.journal :deep(:is(h1, h2, h3)) { letter-spacing: .01em; }
h1, h2, h3, p { margin: 0; }
.journal :deep(a:focus-visible) { outline: 3px solid currentColor; outline-offset: 3px; }
.journal :deep(.depot-action:focus-visible) { outline-color: var(--depot-ink); box-shadow: 0 0 0 3px var(--depot-sand); }
.mast, .book { max-width: 1080px; margin: auto; }
.mast { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; min-height: clamp(68px, 9vw, 94px); }
.mast a, .return, .external-link { display: inline-flex; align-items: center; gap: 7px; min-height: 44px; font-size: 13px; font-weight: 600; justify-self: start; }
.mast a:last-child { justify-self: end; }
.mast a:hover { color: var(--depot-yellow); }
.mast span, h1, h2, h3 { font: 400 28px/1.05 Tanker, sans-serif; }
.mast span { color: var(--depot-yellow); font-size: clamp(23px, 4vw, 42px); }
.mast b { color: var(--depot-sand); font-weight: inherit; }
.book { border: 2px solid #4c6057; border-radius: 17px 17px 5px 5px; background: var(--depot-ink); overflow: hidden; box-shadow: 0 16px 38px #0004; }
.bar { padding: clamp(20px, 3vw, 32px); background: #173b3c; }
.bar h1 { font-size: clamp(40px, 6vw, 64px); color: var(--depot-yellow); }
.bar p { margin-top: 6px; }
.leaf, .paper { padding: clamp(16px, 3.2vw, 36px); }
.leaf:first-child, .paper { background: var(--depot-sand); color: var(--depot-ink); }
.leaf h2 { display: flex; align-items: center; justify-content: space-between; padding-bottom: 15px; font-size: 32px; }
.leaf:last-child h2 { color: var(--depot-yellow); }
.leaf h2 span { padding: 2px 9px; font-size: 22px; background: var(--depot-mint); color: var(--depot-ink); }
li { display: grid; grid-template-columns: auto 1fr; gap: clamp(12px, 1.6vw, 20px); padding: 20px 0; border-top: 1px solid #1a302a55; scroll-margin-top: 16px; }
li:last-child { padding-bottom: 0; }
li:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; }
.leaf:last-child li { border-color: #b6d4b84d; }
.stamp { display: grid; place-items: center; width: 44px; height: 44px; background: var(--depot-yellow); color: var(--depot-ink); }
.stamp.muted { background: var(--depot-mint); }
li p { margin-top: 6px; font-size: 14px; }
li small { display: inline-flex; align-items: center; gap: 6px; margin-top: 9px; color: var(--depot-mint); }
.external-link { color: var(--depot-yellow); }
.leaf:first-child .external-link { display: flex; color: inherit; }
.return, .external-link { text-decoration: underline; text-underline-offset: 4px; }
.depot-action { margin-top: 14px; justify-content: space-between; border: 1px solid #1a302a; }
.inside { max-width: 824px; }
.inside .bar { display: flex; align-items: center; gap: 14px; }
.inside .bar h1 { font-size: clamp(32px, 5vw, 44px); }
.clue { margin-bottom: 24px; padding-bottom: 18px; border-bottom: 1px dashed #1a302a88; }
.curiosity p { margin: 12px 0; }
.return { margin-top: 20px; }
@media (min-width: 800px) {
  .spread { display: grid; grid-template-columns: 1fr 1fr; }
  .bar { display: flex; align-items: center; gap: 28px; }
  .bar p { max-width: 32ch; margin: 0; }
  .leaf:first-child ul { display: grid; gap: 8px; }
}
@media (max-width: 430px) {
  .mast a { font-size: 11px; gap: 4px; }
  .mast a svg { width: 15px; }
  .stamp { width: 36px; height: 36px; }
  .stamp svg { width: 22px; }
}
</style>
