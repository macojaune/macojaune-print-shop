<script setup>
import GameIcon from '../../components/macomisyon/GameIcon.vue'
import { describePlaces, journalPath, journalPlace, journalUrl, places, placeStatus } from '../../lib/macomisyon/places.js'
import { BANK_GOALS, createBankStore } from '../../lib/macomisyon/bank/model.js'
import { createStore, initialState } from '../../lib/macomisyon/depot/model.js'
import { scoloStateFromEncounters } from '../../lib/macomisyon/scolo/model.js'

definePageMeta({ layout: 'macomisyon', pageTransition: false })
const route = useRoute()
const lieu = computed(() => route.query.lieu)
// Each source can fail independently. Only the index needs both sets of clues.
const interior = journalPlace(places, lieu.value)?.interior
const { data } = await useAsyncData('journal-' + (interior || 'lieux'), async () => {
  const options = { timeout: 8000, retry: 0 }
  const [depot, house] = await Promise.all([
    interior && interior !== 'depot-q' ? null : $fetch('/api/macomisyon/depot-q', options).catch(() => null),
    interior && interior !== 'scolo' ? null : $fetch('/api/macomisyon/encounters', options)
      .then(result => ({ state: scoloStateFromEncounters(result?.encounters), status: 200 }))
      .catch(error => ({ state: null, status: error.statusCode || 502 })),
  ])
  return { depot, house }
})
const demoDepot = ref(initialState())
const depot = computed(() => data.value.depot?.active === false ? demoDepot.value
  : data.value.depot?.active === true ? data.value.depot : null)
const bank = ref(createBankStore({ storage: null }).getState())
// Read the existing demo without modifying the visitor's saved scenario.
const previewBank = computed(() => lieu.value === 'bank' && route.query.demo === 'rideau' && !bank.value.completed.includes('curiosity'))
const hall = computed(() => previewBank.value ? createBankStore({ storage: null }).loadScenario('discovered') : bank.value)
const world = computed(() => describePlaces({
  bankUnlocked: hall.value.completed.includes('curiosity'),
  depotRepaired: depot.value?.repaired,
  houseReady: data.value.house?.state?.ready,
}))
const door = computed(() => journalPlace(world.value, lieu.value))
useSeoMeta({
  title: () => (door.value?.name || 'Les lieux') + ' · Maco’misyon sans carte',
  description: 'Ouvre le carnet de Maco’misyon pour découvrir les lieux et suivre leurs Komisyon.',
  robots: 'noindex, nofollow',
})

const groups = computed(() => [
  { title: 'Les Komisyon', places: world.value.filter(place => place.interior) },
  { title: 'Dans le quartier', places: world.value.filter(place => !place.interior) },
])
onMounted(() => {
  bank.value = createBankStore().getState()
  if (data.value.depot?.active === false) demoDepot.value = createStore().getState()
})
</script>

<template>
  <main class="journal">
    <header class="mast">
      <a :href="door ? journalPath + '#' + door.icon : '/'"><GameIcon name="back" :size="16" />{{ door ? 'Les lieux' : 'Retour au site' }}</a>
      <span>Maco’misyon<b>.</b></span>
      <a href="/macomisyon"><GameIcon name="map" />Carte 3D</a>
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
        <MacomisyonJournalScolo v-else-if="door.interior === 'scolo'" :state="data.house.state" :status="data.house.status" />
        <MacomisyonJournalBank v-else-if="door.interior === 'bank' && door.available" :state="hall" />
        <div v-else-if="door.interior === 'bank'" class="curiosity">
          <h2>Lever le rideau</h2>
          <p>Curiosité · {{ hall.counts.curiosity }} / {{ BANK_GOALS.curiosity }} visites simulées</p>
          <p>Dans cette démo, le hall ouvre après {{ BANK_GOALS.curiosity }} visites. Tu peux voir la suite sans changer tes compteurs.</p>
          <a class="depot-action" :href="journalUrl('bank') + '&demo=rideau'">Voir le hall simulé<GameIcon name="arrow" /></a>
        </div>
        <a class="return" :href="journalPath + '#' + door.icon"><GameIcon name="back" />Retour aux lieux</a>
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
                <a v-if="place.interior" :href="journalUrl(place.interior)" class="depot-action">
                  {{ place.available ? place.enterLabel : 'Voir le palier de curiosité' }}<GameIcon name="arrow" :size="18" />
                </a>
                <a v-else-if="place.externalUrl" class="studio" :href="place.externalUrl" target="_blank" rel="noopener noreferrer">
                  {{ place.externalLabel }}<GameIcon name="external" :size="16" />
                </a>
                <small v-else-if="!place.kind"><GameIcon name="lock" :size="14" />{{ placeStatus(place) }}</small>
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
.mast a, .return, .studio { display: inline-flex; align-items: center; gap: 7px; min-height: 44px; font-size: 13px; font-weight: 600; justify-self: start; }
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
.studio { color: var(--depot-yellow); }
.return, .studio { text-decoration: underline; text-underline-offset: 4px; }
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
