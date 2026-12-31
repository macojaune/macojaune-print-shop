<script setup lang="ts">
import GameIcon from '../../components/macomisyon/GameIcon.vue'
import { STORAGE_KEY as DEPOT_STORAGE_KEY, createStore } from '../../lib/macomisyon/depot/model.js'
import { createScoloStore, scoloState as houseProgress, weapons as scoloWeapons } from '../../lib/macomisyon/scolo/model.js'
import { describePlaces, journalUrl, placeStatus } from '../../lib/macomisyon/places.js'
import { BANK_STORAGE_KEY, bankProgress, createBankStore, isBankDemo, simulateBankCampaign } from '../../lib/macomisyon/bank/model.js'
import { createStudioSimulation, studioReady, studioStages } from '../../lib/macomisyon/studio/model.js'
import { devToolsFlag, registerDevSections } from '../../lib/macomisyon/dev-tools.js'

definePageMeta({ layout: 'macomisyon', pageTransition: false })
const { toSiteUrl } = useAssetUrls()
const shareImage = toSiteUrl('/macomisyon/partage.jpg')
const shareImageAlt = 'La carte 3D de Maco’misyon : Jarry, ses lieux à découvrir et un volcan géant.'
useSeoMeta({
  title: "Maco'misyon · Un monde à découvrir",
  description: "Un monde à explorer. Des lieux à découvrir, des Komisyon à accomplir et des projets qui prennent vie.",
  ogType: 'website',
  ogSiteName: 'Macojaune',
  ogLocale: 'fr_FR',
  ogUrl: toSiteUrl('/macomisyon'),
  ogTitle: "Maco'misyon · Un monde à découvrir",
  ogDescription: 'Un monde à explorer. Des lieux à découvrir, des Komisyon à accomplir et des projets qui prennent vie.',
  ogImage: shareImage,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageType: 'image/jpeg',
  ogImageAlt: shareImageAlt,
  twitterCard: 'summary_large_image',
  twitterTitle: "Maco'misyon · Un monde à découvrir",
  twitterDescription: 'Un monde à explorer. Des lieux à découvrir, des Komisyon à accomplir et des projets qui prennent vie.',
  twitterImage: shareImage,
  twitterImageAlt: shareImageAlt,
})
// Places open with ?lieu=…: search engines only keep the map itself.
useHead({ link: [{ rel: 'canonical', href: toSiteUrl('/macomisyon') }] })

type MapView = { target: number[]; zoom: number }
type MapHandle = { focusProject: (id: string) => Promise<unknown>; resetView: () => void; zoomBy: (factor: number) => void; getView: () => MapView | undefined; setView: (view: MapView) => Promise<unknown>; setBottomInset?: (pixels: number) => void }
const route = useRoute()
const router = useRouter()
const map = ref<MapHandle | null>(null)
const devTools = import.meta.dev || devToolsFlag(useRuntimeConfig().public.macomisyonDevTools)
type BankFeed = { active: boolean; status: 'disabled' | 'ready' | 'unavailable'; curiosity: number | null }
type BankStore = ReturnType<typeof createBankStore>
const bankFeed = shallowRef<BankFeed | null>(null)
const demoBank = shallowRef<ReturnType<BankStore['getState']> | null>(null)
const simulatedBank = shallowRef<ReturnType<BankStore['getState']> | null>(null)
const bank = computed(() => bankProgress(bankFeed.value, demoBank.value, simulatedBank.value))
const bankState = computed(() => bank.value.state)
let bankStore: BankStore | undefined
let bankPending = false
async function refreshBank() {
  if (bankPending || document.hidden) return
  bankPending = true
  let next: BankFeed
  try {
    next = await $fetch<BankFeed>('/api/macomisyon/bank', { timeout: 8000, retry: 0 })
    if (!isBankDemo(next) && next?.active !== true) throw new Error('Invalid bank state')
  } catch {
    next = { active: true, status: 'unavailable', curiosity: bankFeed.value?.curiosity ?? null }
  } finally {
    bankPending = false
  }
  if (!alive) return
  if (isBankDemo(next) !== isBankDemo(bankFeed.value)) {
    simulatedBank.value = null
    bankStore = devTools && isBankDemo(next) ? createBankStore() : undefined
    demoBank.value = bankStore?.getState() ?? null
  }
  bankFeed.value = next
}
let scoloStore: ReturnType<typeof createScoloStore>
type HouseFeed = {
  lastEncounterAt: string | null
  session: { startedAt: string | null, status: 'open' | 'closed', participants: number } | null
  pot: number | null
  origin: string
  games: { id: string, label: string, playUrl: string | null, rankingUrl: string | null, top: { rank: number, name: string, score: number | string }[] | null }[]
}
const houseFeed = shallowRef<HouseFeed | null>(null)
const simulatedHouse = ref<ReturnType<typeof houseProgress> | null>(null)
const scoloState = computed(() => simulatedHouse.value ?? houseProgress(houseFeed.value))
const feedStatus = ref<'loading' | 'ready' | 'error'>('loading')
const overrideKey = 'macomisyon-scolo-simulation-v3'
let lastHouseRequest = -Infinity
let fetchingHouse = false
async function refreshHouse() {
  const now = performance.now()
  const freshness = inScolo.value || feedStatus.value === 'error' ? 30000 : 900000
  if (document.hidden || fetchingHouse || now - lastHouseRequest < freshness) return
  lastHouseRequest = now
  fetchingHouse = true
  try {
    houseFeed.value = await $fetch<HouseFeed>('/api/macomisyon/house', { timeout: 6500, retry: 0 })
    feedStatus.value = 'ready'
  } catch {
    houseFeed.value = null
    feedStatus.value = 'error'
  } finally {
    fetchingHouse = false
  }
}
function startSimulation() {
  scoloStore.reset()
  for (const id of scoloState.value.completed) scoloStore.validate(id)
  try { localStorage.setItem(overrideKey, '1') } catch { /* Memory-only simulation. */ }
}
function validateScoloWeapon(id: string) {
  if (!simulatedHouse.value) startSimulation()
  simulatedHouse.value = scoloStore.validate(id)
}
function resetSimulation() {
  startSimulation()
  simulatedHouse.value = scoloStore.reset()
}
function resumeEncounters() {
  simulatedHouse.value = null
  scoloStore.reset()
  try { localStorage.removeItem(overrideKey) } catch { /* Memory-only simulation. */ }
}
type StudioStage = { id: string, label: string, title: string, goal: number, unit: string, todo: string, done: string, action: string, url: string }
type StudioPhoto = { id: string, slug: string, title: string, city: string, photo: string, creditName: string, creditUrl: string | null, url: string }
type StudioCounts = Record<string, number | null>
type StudioFeed = { open: false } | {
  open: true
  project: { title: string, description: string, action: string, url: string }
  stages: StudioStage[]
  photos: StudioPhoto[]
  total: number
  seed: number
  counts: StudioCounts | null
}
const studioFeed = shallowRef<StudioFeed | null>(null)
const studioChecked = ref(false)
const studio = computed(() => studioFeed.value?.open ? studioFeed.value : null)
const simulatedStudio = shallowRef<StudioCounts | null>(null)
const studioProgress = computed(() => studio.value ? studioStages(studio.value.stages, simulatedStudio.value ?? studio.value.counts) : [])
let studioSimulation: ReturnType<typeof createStudioSimulation>
let lastStudioRequest = -Infinity
let fetchingStudio = false
async function refreshStudio() {
  const now = performance.now()
  if (document.hidden || fetchingStudio || now - lastStudioRequest < (studioFeed.value ? 300000 : 30000)) return
  lastStudioRequest = now
  fetchingStudio = true
  try {
    const next = await $fetch<StudioFeed>('/api/macomisyon/studio', { timeout: 8000, retry: 0 })
    if (alive) studioFeed.value = next
  } catch { /* Keep the last known door. Unknown at first load means closed. */ } finally {
    fetchingStudio = false
    studioChecked.value = true
  }
}
async function moreStudioPhotos(seed: number, offset: number) {
  return (await $fetch<{ photos: StudioPhoto[] }>('/api/macomisyon/studio/photos', { query: { seed, offset }, timeout: 8000, retry: 0 })).photos
}
// The shop's catalogue and artwork load only after entry.
const recordShopOpen = ref<boolean | null>(null)
let nextDoorCheck = 0
async function refreshRecordShopDoor() {
  if (document.hidden || performance.now() < nextDoorCheck) return
  nextDoorCheck = performance.now() + 30000
  try {
    const door = await $fetch<{ open: boolean }>('/api/macomisyon/record-shop?door=1', { timeout: 5000, retry: 0 })
    if (alive) recordShopOpen.value = door.open === true
    nextDoorCheck = performance.now() + 300000
  } catch {
    recordShopOpen.value ??= false
  }
}
const bankLoaded = computed(() => bankFeed.value !== null)
const bankUnlocked = computed(() => bankState.value.completed.includes('curiosity'))
const inDepot = computed(() => route.query.lieu === 'depot-q')
const inBank = computed(() => route.query.lieu === 'bank' && bankUnlocked.value)
const inScolo = computed(() => route.query.lieu === 'scolo')
const inStudio = computed(() => route.query.lieu === 'studio' && !!studio.value)
const inRecordShop = computed(() => route.query.lieu === 'disquaire' && recordShopOpen.value === true)
const recordShopPending = computed(() => route.query.lieu === 'disquaire' && recordShopOpen.value === null)
// Wait for the door before loading the whole map behind a direct link.
const studioPending = computed(() => route.query.lieu === 'studio' && !studioChecked.value)
const interior = computed(() => inDepot.value ? 'depot-q' : inBank.value ? 'bank' : inScolo.value ? 'scolo' : inStudio.value ? 'studio' : inRecordShop.value ? 'disquaire' : null)
const inInterior = computed(() => !!interior.value)
const selected = ref<string | null>(null)
const panel = ref<'guide' | 'places' | 'help' | null>(null)
const guideKey = 'macomisyon-guide-v1'
const guideTitle = ref<HTMLHeadingElement | null>(null)
const replayGuideButton = ref<HTMLButtonElement | null>(null)
const sourcesOpen = ref(false)
let guideFromHelp = false
const loaded = ref(false)
const mapError = ref(false)
type DepotMission = 'inscrits' | 'boutiques' | 'retours'
type DepotFeed = { active: false } | {
  active: true
  counts: Record<DepotMission, number>
  goals: Record<DepotMission, number>
  requires: Record<DepotMission, DepotMission | null>
  completed: DepotMission[]
  repaired: boolean
  revealed: boolean
}
const depotFeed = shallowRef<DepotFeed | null>(null)
const depotError = ref(false)
const demoRepaired = ref(false)
const depotRepaired = computed(() => depotFeed.value?.active ? depotFeed.value.repaired : depotFeed.value?.active === false && demoRepaired.value)
let depotPending = false
let progressTimer: ReturnType<typeof setInterval>
function refreshProgress() {
  void refreshHouse()
  void refreshDepot()
  void refreshBank()
  void refreshStudio()
  void refreshRecordShopDoor()
}
async function refreshDepot() {
  if (depotPending || document.hidden) return
  depotPending = true
  try {
    const next = await $fetch<DepotFeed>('/api/macomisyon/depot-q', { timeout: 10000, retry: 0 })
    if (!alive) return
    if (typeof next?.active !== 'boolean') throw new Error('Invalid depot state')
    if (!next.active && depotFeed.value?.active !== false) demoRepaired.value = createStore().getState().repaired
    depotFeed.value = next
    depotError.value = false
  } catch {
    if (alive) {
      depotError.value = true
      // A failed read cannot confirm that local simulation is still appropriate.
      if (!depotFeed.value?.active) depotFeed.value = null
    }
  } finally {
    depotPending = false
  }
}
const entering = ref(false)
const liveMessage = ref('')
const enterButton = ref<HTMLButtonElement | null>(null)
const backButton = ref<HTMLButtonElement | null>(null)
const placesTitle = ref<HTMLHeadingElement | null>(null)
const helpTitle = ref<HTMLHeadingElement | null>(null)
const placeTitle = ref<HTMLHeadingElement | null>(null)
const placeWindow = ref<HTMLElement | null>(null)
const placesButton = ref<HTMLButtonElement | null>(null)
const gameStage = ref<HTMLElement | null>(null)
let placeObserver: ResizeObserver | undefined
let panelTrigger: HTMLElement | null = null
let placeTrigger: HTMLElement | null = null
let alive = true
let savedMapView: MapView | undefined

const worldPlaces = computed(() => describePlaces({
  houseReady: scoloState.value.ready,
  depotRepaired: depotRepaired.value,
  bankGoal: bank.value.goal,
  bankUnlocked: bankUnlocked.value,
  studioOpen: !!studio.value,
  recordShopOpen: recordShopOpen.value === true,
}))
const currentPlace = computed(() => worldPlaces.value.find(place => place.id === selected.value))
const journal = computed(() => recordShopPending.value
  ? '/macomisyon/sans-carte?lieu=disquaire' : journalUrl(route.query.lieu, worldPlaces.value))
// With JS enabled the HTML parser treats noscript children as raw text.
// journalUrl only returns fixed local paths and never echoes the query.
const noScriptLink = computed(() => `<a class="journal-access" href="${journal.value}">Découvrir les lieux et leurs Komisyon sans carte</a>`)
const interiorError = ref(false)
const interiorReady = ref(false)
const loadingInterior = computed(() => inInterior.value && !interiorReady.value && !interiorError.value
  && !(inDepot.value && depotError.value && !depotFeed.value))
const measure = provideMacomisyonTracking('map', (id: string) => {
  if (id === 'memebank') return bank.value.simulated
  if (id === 'quilivreou') return depotFeed.value?.active === false
  if (id === 'scolo') return !!simulatedHouse.value
  if (id === 'shootareas') return !!simulatedStudio.value
  return false
})
const room = computed(() => worldPlaces.value.find(place => place.interior === interior.value))
let mapStarted = 0
let roomStarted = 0
let entrySource = 'direct'
function startMap() { mapStarted = performance.now() }
watch(loaded, ready => {
  if (ready) measure.mapReady(performance.now() - mapStarted)
})
watch(interiorReady, ready => {
  if (!ready || !room.value || interiorError.value) return
  measure.enter(room.value.id, entrySource, !document.hidden)
  entrySource = 'history'
})
watch(interior, value => {
  if (!value) {
    measure.leave('world')
    entrySource = 'history'
  } else roomStarted = performance.now()
  interiorReady.value = false
  interiorError.value = false
  if (inScolo.value) void refreshHouse()
})

// Give the browser a chance to restore a temporarily lost WebGL context.
// A failed first render has no context to restore.
watch([mapError, interiorError, interior], ([failed, inside], _, onCleanup) => {
  if (!failed && !inside) return
  measure.mapError(performance.now() - (inside ? roomStarted : mapStarted), inside ? room.value?.id : null)
  const redirect = () => {
    measure.journal('fallback')
    measure.leavePage('journal')
    window.location.replace(journal.value)
  }
  if (failed && !loaded.value) return redirect()
  const timer = setTimeout(redirect, 2500)
  onCleanup(() => clearTimeout(timer))
})

onMounted(() => {
  roomStarted = performance.now()
  refreshProgress()
  progressTimer = setInterval(refreshProgress, 30000)
  document.addEventListener('visibilitychange', refreshProgress)
  scoloStore = createScoloStore()
  studioSimulation = createStudioSimulation()
  if (devTools) {
    simulatedStudio.value = studioSimulation.getCounts()
    try { if (localStorage.getItem(overrideKey) === '1') simulatedHouse.value = scoloStore.getState() } catch { /* Storage may be disabled. */ }
  }
  unregisterDev = registerDevSections('world', devWorldSections)
  if (!route.query.lieu) {
    try { if (localStorage.getItem(guideKey) === 'seen') return } catch { /* Storage may be disabled. */ }
    watch(loaded, () => {
      if (!inInterior.value && !panel.value && !selected.value) void showGuide()
    }, { once: true })
  }
})
onBeforeUnmount(() => {
  alive = false
  clearInterval(progressTimer)
  document.removeEventListener('visibilitychange', refreshProgress)
  placeObserver?.disconnect()
  unregisterDev?.()
})

// On narrow screens, leave room for the building immediately above its card.
// A side-by-side card needs no camera offset.
function framePlace() {
  const window = placeWindow.value, stage = gameStage.value
  const bottom = !inInterior.value && window && stage && window.offsetLeft < stage.clientWidth / 2
    ? stage.clientHeight - window.offsetTop : 0
  map.value?.setBottomInset?.(bottom)
}
watch([placeWindow, loaded, inInterior], () => {
  placeObserver?.disconnect()
  if (placeWindow.value && gameStage.value && !inInterior.value && typeof ResizeObserver !== 'undefined') {
    placeObserver = new ResizeObserver(framePlace)
    placeObserver.observe(placeWindow.value)
    placeObserver.observe(gameStage.value)
  }
  framePlace()
}, { flush: 'post' })

watch(interior, async (value, previous) => {
  panel.value = null
  if (!value) selected.value = previous === 'disquaire' ? 'disquaire' : worldPlaces.value.find(place => place.interior === previous)?.id ?? 'quilivreou'
  await nextTick()
  if (!alive) return
  if (value) backButton.value?.focus({ preventScroll: true })
  else {
    if (savedMapView) await map.value?.setView(savedMapView)
    if (alive) (enterButton.value || placeTitle.value)?.focus({ preventScroll: true })
  }
})

async function showGuide() {
  guideFromHelp = panel.value === 'help'
  panel.value = 'guide'
  sourcesOpen.value = false
  await nextTick()
  if (alive && panel.value === 'guide') guideTitle.value?.focus({ preventScroll: true })
}

function rememberGuide() {
  if (panel.value !== 'guide') return
  measure.guideClosed()
  try { localStorage.setItem(guideKey, 'seen') } catch { /* The map still works for this visit. */ }
}

async function selectPlace(id: string, source = 'map') {
  const place = worldPlaces.value.find(place => place.id === id)
  if (!place) return
  rememberGuide()
  const trigger = document.activeElement
  if (trigger instanceof HTMLElement && trigger !== document.body && !placeWindow.value?.contains(trigger)) placeTrigger = trigger
  else if (!currentPlace.value) placeTrigger = null
  if (selected.value !== id || panel.value) measure.placeOpen(id, source)
  selected.value = id
  panel.value = null
  await nextTick()
  if (!alive || selected.value !== id || panel.value || inInterior.value) return
  placeTitle.value?.focus({ preventScroll: true })
  const announcement = place.kind === 'discovery' ? place.description
    : place.kind === 'external' ? 'Le lien de la fiche s’ouvre dans un nouvel onglet.'
      : place.available ? 'Tu peux entrer.' : 'Ce lieu est encore fermé.'
  liveMessage.value = `${place.name}. ${announcement}`
  if (!mapError.value) await map.value?.focusProject(id)
}

async function enterPlace() {
  if (entering.value || !currentPlace.value?.available || !currentPlace.value.interior) return
  const place = currentPlace.value
  entering.value = true
  savedMapView = map.value?.getView()
  try {
    if (!mapError.value) await map.value?.focusProject(place.id)
    if (!alive) return
    entrySource = 'card'
    await router.push({ path: '/macomisyon', query: { ...route.query, lieu: place.interior } })
  } finally { entering.value = false }
}

function leavePlace() {
  const query = { ...route.query }
  delete query.lieu
  return router.push({ path: '/macomisyon', query })
}

watch([() => route.query.lieu, bankUnlocked, bankLoaded], ([lieu, unlocked, ready]) => {
  if (ready && lieu === 'bank' && !unlocked) {
    measure.placeOpen('memebank', 'direct')
    selected.value = 'memebank'
    const query = { ...route.query }; delete query.lieu
    void router.replace({ path: '/macomisyon', query })
  }
}, { immediate: true })
watch([() => route.query.lieu, recordShopOpen], ([lieu, open]) => {
  if (lieu !== 'disquaire' || open !== false) return
  measure.placeOpen('disquaire', 'direct')
  selected.value = 'disquaire'
  const query = { ...route.query }
  delete query.lieu
  void router.replace({ path: '/macomisyon', query })
})
// A direct link to the closed studio lands on its place, like any other visitor.
watch([() => route.query.lieu, studioChecked, studio], ([lieu, checked, open]) => {
  if (lieu !== 'studio' || !checked || open) return
  measure.placeOpen('shootareas', 'direct')
  selected.value = 'shootareas'
  const query = { ...route.query }; delete query.lieu
  void router.replace({ path: '/macomisyon', query })
}, { immediate: true })

function simulateStudio(counts: StudioCounts | null) {
  simulatedStudio.value = counts ? studioSimulation.replace(counts) : studioSimulation.clear()
}

async function bankAction(action: string, id?: string) {
  if (!devTools || !bankLoaded.value) return
  const wasUnlocked = bankUnlocked.value
  bankStore ??= simulateBankCampaign(bankFeed.value)
  if (action === 'contribute' && id) bankStore.contribute(id)
  else if (action === 'qualify') bankStore.qualify()
  else if (action === 'invite') bankStore.invite()
  else if (action === 'openBeta') bankStore.openBeta()
  else if (action === 'scenario' && id) bankStore.loadScenario(id)
  if (isBankDemo(bankFeed.value)) demoBank.value = bankStore.getState()
  else simulatedBank.value = bankStore.getState()
  if (!wasUnlocked && bankUnlocked.value) {
    liveMessage.value = 'Le rideau se lève : tu peux entrer dans la banque.'
    await nextTick()
    if (alive && !inInterior.value) enterButton.value?.focus({ preventScroll: true })
  } else if (id === 'curiosity') liveMessage.value = bank.value.label
}
function resumeBank() {
  simulatedBank.value = null
  bankStore = undefined
  void refreshBank()
}

// Simulation controls live in the development panel, outside the product UI.
let unregisterDev: (() => void) | undefined
const devContext = computed(() => inDepot.value ? 'Intérieur · Le Dépôt Q' : inBank.value ? 'Intérieur · La banque' : inScolo.value ? 'Intérieur · La maison aux cartons' : inRecordShop.value ? 'Intérieur · Le disquaire' : inStudio.value ? 'Intérieur · La maison sur l’eau'
  : currentPlace.value ? 'Carte · ' + currentPlace.value.name : 'Carte')
function presetDepot(id: string) {
  if (depotFeed.value?.active === false) demoRepaired.value = createStore().preset(id).state.repaired
}
function resetEverything() {
  try { for (const key of [guideKey, DEPOT_STORAGE_KEY, BANK_STORAGE_KEY]) localStorage.removeItem(key) } catch { /* Reload anyway. */ }
  simulateStudio(null)
  resumeEncounters()
  window.location.assign('/macomisyon')
}
function devStudioSection(feed: Extract<StudioFeed, { open: true }>) {
  const counts = simulatedStudio.value ?? feed.counts ?? {}
  const base = Object.fromEntries(feed.stages.map(stage => [stage.id, counts[stage.id] ?? 0]))
  return [{
    id: 'studio', title: 'La maison sur l’eau', context: inStudio.value ? 'interior' as const : 'map' as const, focus: selected.value === 'shootareas',
    status: `${studioProgress.value.filter(stage => stage.completed).length}/${feed.stages.length} étapes`,
    note: simulatedStudio.value ? 'Simulation locale active.' : feed.counts ? 'Compteurs réels.' : 'Compteurs pas encore branchés.',
    actions: [
      ...studioProgress.value.flatMap(stage => [
        { id: stage.id + '-add', label: stage.label + ' · +1', disabled: stage.completed, run: () => simulateStudio({ ...base, [stage.id]: (base[stage.id] ?? 0) + 1 }) },
        { id: stage.id, label: stage.label + ' · fait', disabled: stage.completed, run: () => simulateStudio({ ...base, [stage.id]: stage.goal }) },
      ]),
      { id: 'ready', label: 'Toutes les étapes', disabled: studioReady(studioProgress.value), run: () => simulateStudio(Object.fromEntries(feed.stages.map(stage => [stage.id, stage.goal]))) },
      { id: 'reset', label: 'Remettre à zéro', tone: 'reset' as const, run: () => simulateStudio(Object.fromEntries(feed.stages.map(stage => [stage.id, 0]))) },
      { id: 'live', label: 'Arrêter la simulation', disabled: !simulatedStudio.value, run: () => simulateStudio(null) },
    ],
  }]
}
function devWorldSections() {
  const scolo = {
    id: 'scolo', title: 'La maison aux cartons', context: inScolo.value ? 'interior' as const : 'map' as const, focus: selected.value === 'scolo',
    status: !simulatedHouse.value && feedStatus.value !== 'ready'
      ? (feedStatus.value === 'error' ? 'Données indisponibles' : 'Chargement…')
      : scoloState.value.ready ? 'Déménagement' : scoloWeapons.filter(w => scoloState.value.completed.includes(w.id)).map(w => w.label).join(' · ') || 'Aucun jeu débloqué',
    note: simulatedHouse.value ? 'Simulation locale active.' : 'La maison suit les rencontres de Scolo.',
    actions: [
      ...scoloWeapons.map(weapon => ({ id: weapon.id, label: 'Débloquer · ' + weapon.label, disabled: scoloState.value.completed.includes(weapon.id), run: () => validateScoloWeapon(weapon.id) })),
      { id: 'ready', label: 'Simuler le déménagement', disabled: scoloState.value.ready, run: () => { for (const id of ['sandale', 'coutelas', 'secret']) validateScoloWeapon(id) } },
      { id: 'reset', label: 'Réinitialiser la maison', tone: 'reset' as const, run: resetSimulation },
      { id: 'live', label: 'Reprendre les rencontres Scolo', disabled: !simulatedHouse.value, run: resumeEncounters },
    ],
  }
  const global = {
    id: 'progress', title: 'Toute la progression', context: 'global' as const,
    actions: [{ id: 'reset-all', label: 'Repartir en nouveau visiteur', tone: 'reset' as const, run: resetEverything }],
  }
  if (inScolo.value) return [scolo, global]
  const studioDev = studio.value ? devStudioSection(studio.value) : []
  if (inStudio.value) return [...studioDev, global]
  const resume = { id: 'live', label: 'Reprendre les visites de la campagne', run: resumeBank }
  if (inBank.value && simulatedBank.value) return [
    { id: 'memebank', title: 'La banque', context: 'interior' as const, actions: [resume] }, global,
  ]
  if (inInterior.value) return [global]
  return [
    {
      id: 'memebank', title: 'La banque', context: 'map' as const, focus: selected.value === 'memebank',
      status: `${bankState.value.counts.curiosity ?? '—'}/${bank.value.goal} visites`,
      note: bank.value.simulated ? 'Simulation locale active.' : 'Une action démarre une simulation sur cette carte uniquement.',
      actions: [
        ...(simulatedBank.value ? [resume] : []),
        { id: 'visit', label: '+1 visite', disabled: !bankLoaded.value, run: () => bankAction('contribute', 'curiosity') },
        { id: 'open', label: 'Lever le rideau', disabled: !bankLoaded.value || bankUnlocked.value, run: () => bankAction('scenario', 'discovered') },
        { id: 'beta', label: 'Coffre VHS ouvert (final)', disabled: !bankLoaded.value, run: () => bankAction('scenario', 'beta') },
        { id: 'reset', label: 'Réinitialiser la banque', tone: 'reset' as const, disabled: !bankLoaded.value, run: () => bankAction('scenario', 'new') },
      ],
    },
    ...(depotFeed.value?.active === false ? [{
      id: 'quilivreou', title: 'Le hangar', context: 'map' as const, focus: selected.value === 'quilivreou',
      status: depotRepaired.value ? 'réparé' : 'à l’arrêt',
      actions: [
        { id: 'repaired', label: 'Dépôt réparé (final)', disabled: depotRepaired.value, run: () => presetDepot('repaired') },
        { id: 'reset', label: 'Réinitialiser le dépôt', tone: 'reset' as const, run: () => presetDepot('start') },
      ],
    }] : []),
    ...studioDev, scolo, global,
  ]
}

function resetMap() {
  rememberGuide()
  selected.value = null
  panel.value = null
  map.value?.resetView()
}

async function closePanel() {
  if (!panel.value) return
  const wasGuide = panel.value === 'guide'
  const backToHelp = wasGuide && guideFromHelp
  rememberGuide()
  panel.value = backToHelp ? 'help' : null
  sourcesOpen.value = false
  await nextTick()
  if (!alive || inInterior.value) return
  if (backToHelp && panel.value === 'help') replayGuideButton.value?.focus({ preventScroll: true })
  else if (!panel.value) (wasGuide ? placesButton.value : panelTrigger)?.focus({ preventScroll: true })
}

async function closePlace() {
  selected.value = null
  await nextTick()
  if (!alive || inInterior.value || selected.value || panel.value) return
  const triggerVisible = placeTrigger?.isConnected && placeTrigger.getClientRects().length && !placeTrigger.closest('[aria-hidden="true"], [inert], .is-offscreen')
  if (triggerVisible) placeTrigger?.focus({ preventScroll: true })
  else placesButton.value?.focus({ preventScroll: true })
}

function escapePanel(event: KeyboardEvent) {
  if (inInterior.value || (!panel.value && !selected.value)) return
  event.preventDefault()
  event.stopPropagation()
  if (panel.value) void closePanel()
  else void closePlace()
}

async function togglePanel(next: 'places' | 'help', event: MouseEvent) {
  if (panel.value === next) return closePanel()
  rememberGuide()
  sourcesOpen.value = false
  panelTrigger = event.currentTarget as HTMLElement
  selected.value = null
  panel.value = next
  await nextTick()
  if (alive && panel.value === next) (next === 'help' ? helpTitle.value : placesTitle.value)?.focus({ preventScroll: true })
}
</script>

<template>
  <main class="maco-game" @keydown.esc="escapePanel">
    <a class="game-skip" :href="inRecordShop ? '#shop-newsletter' : inBank ? '#bank-missions' : inScolo ? '#scolo-missions' : inStudio ? '#studio-stages' : '#project-access'">{{ inRecordShop ? 'Aller à la newsletter' : inStudio ? 'Aller aux étapes' : inScolo ? 'Aller aux mini-jeux' : inBank ? 'Aller aux Komisyon' : 'Aller aux lieux' }}</a>
    <header class="game-header">
      <NuxtLink to="/" class="site-return"><GameIcon name="back" :size="16" /><span>Retour au site</span></NuxtLink>
      <h1>Maco’misyon<span aria-hidden="true">.</span></h1>
    </header>

    <!-- eslint-disable-next-line vue/no-v-html -- static markup with an allowlisted local URL, see noScriptLink -->
    <noscript v-html="noScriptLink" />
    <section class="game-console" :class="{ 'is-interior': inInterior }" aria-label="Le monde de Maco’misyon">
      <div v-if="inInterior" class="console-topline" :class="{ 'house-bar': inScolo || inStudio }">
        <button ref="backButton" class="world-back" type="button" @click="leavePlace"><GameIcon name="back" />Retour au monde</button>
        <div v-if="inScolo" id="scolo-tools" />
        <div v-else-if="inStudio" id="studio-tools" />
      </div>

      <div ref="gameStage" class="game-stage">
        <div v-show="!inInterior" class="world-layer" :class="{ 'has-place': currentPlace && !panel }">
          <ClientOnly>
            <MacomisyonJarryMap v-if="!(inScolo || inStudio || studioPending || inRecordShop || recordShopPending) || loaded" ref="map" :active="!inInterior" :scolo-ready="scoloState.ready" :record-shop-open="recordShopOpen === true" :bank-state="bankState" :repaired="depotRepaired" :selected="selected" @vue:before-mount="startMap" @select="selectPlace" @ready="loaded = true; mapError = false" @error="mapError = true" />
          </ClientOnly>
          <MacomisyonWorldLoading v-if="!inInterior && !loaded && !mapError" class="map-loading" status="Chargement de la carte…" />
          <div v-if="mapError" class="world-loading world-fallback" role="status"><GameIcon name="map" :size="40" /><strong>La vue 3D est indisponible.</strong><span>Ouverture de la version sans carte…</span><a class="game-button" :href="journal" @click="measure.journal('fallback')">Voir les lieux</a></div>

          <div class="map-title"><h2>Découvre<br> mes projets</h2><p>Choisis un lieu sur la carte.</p></div>
          <div class="map-tools" aria-label="Commandes de la carte">
            <button type="button" title="Zoomer" aria-label="Zoomer" :disabled="!loaded || mapError" @click="map?.zoomBy(1.2)"><GameIcon name="plus" /></button>
            <button type="button" title="Dézoomer" aria-label="Dézoomer" :disabled="!loaded || mapError" @click="map?.zoomBy(1 / 1.2)"><GameIcon name="minus" /></button>
            <button type="button" title="Recentrer" aria-label="Recentrer la carte" :disabled="!loaded || mapError" @click="resetMap"><GameIcon name="locate" /></button>
          </div>
          <nav class="map-tabs" aria-label="Explorer les lieux">
            <button id="project-access" ref="placesButton" type="button" :aria-expanded="panel === 'places'" aria-controls="places-panel" @click="togglePanel('places', $event)"><GameIcon name="map" :size="18" />Les lieux</button>
            <button type="button" :aria-expanded="panel === 'help'" aria-controls="help-panel" aria-label="À propos — Comment explorer la carte" @click="togglePanel('help', $event)"><GameIcon name="help" :size="18" />À propos</button>
          </nav>

          <Transition name="map-window" @before-leave="(el: Element) => el.setAttribute('inert', '')">
            <section v-if="panel === 'guide'" id="map-guide" key="guide" class="map-window guide-panel" aria-labelledby="guide-title">
              <div class="panel-title">
                <h2 id="guide-title" ref="guideTitle" tabindex="-1">Prendre la carte en main</h2>
                <button type="button" aria-label="Passer le guide" @click="closePanel"><GameIcon name="close" /></button>
              </div>
              <ol class="guide-steps">
                <li><GameIcon name="locate" /><span class="touch-tip">Glisse avec un doigt pour déplacer la carte. Pince à deux doigts pour zoomer.</span><span class="mouse-tip">Glisse à la souris et zoome à la molette. Au clavier, utilise les flèches et les touches + et −.</span></li>
                <li><GameIcon name="map" /><span class="touch-tip">Touche un repère ou passe par « Les lieux » pour ouvrir une fiche.</span><span class="mouse-tip">Clique sur un repère ou passe par « Les lieux » pour ouvrir une fiche.</span></li>
              </ol>
              <button type="button" class="guide-start" @click="closePanel">Explorer la carte<GameIcon name="arrow" :size="17" /></button>
              <a class="guide-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">Carte © OpenStreetMap contributors</a>
            </section>
            <section v-else-if="panel === 'places'" id="places-panel" key="places" class="map-panel" aria-labelledby="places-title">
              <div class="panel-title"><h2 id="places-title" ref="placesTitle" tabindex="-1">Les lieux</h2><button type="button" aria-label="Fermer les lieux" @click="closePanel"><GameIcon name="close" /></button></div>
              <p>Choisis un lieu pour le repérer et découvrir sa fiche.</p>
              <ul><li v-for="place in worldPlaces" :key="place.id"><button type="button" class="place-row" @click="selectPlace(place.id, 'list')"><span class="place-letter" :class="{ muted: !place.available && !place.kind }"><GameIcon :name="place.icon" :size="24" /></span><span><strong>{{ place.name }}</strong><small>{{ placeStatus(place) }}</small></span><GameIcon :name="place.available || place.kind ? 'arrow' : 'lock'" :size="18" /></button></li></ul>
            </section>
            <section v-else-if="panel === 'help'" id="help-panel" key="help" class="map-panel help-panel" aria-labelledby="help-title">
              <div class="panel-title"><h2 id="help-title" ref="helpTitle" tabindex="-1">À propos</h2><button type="button" aria-label="Fermer l’aide" @click="closePanel"><GameIcon name="close" /></button></div>
              <p>Choisis un repère sur la carte ou dans « Les lieux ». Sa fiche indique ce que tu peux y faire.</p>
              <p class="keyboard-help">Au clavier, utilise Tab pour atteindre la carte, les flèches pour la déplacer, + et − pour zoomer, et Début pour recentrer.</p>
              <button ref="replayGuideButton" type="button" class="replay-guide" @click="showGuide">Revoir le guide<GameIcon name="arrow" :size="16" /></button>
              <section class="map-sources" aria-labelledby="map-sources-title">
                <h3><button id="map-sources-title" type="button" :aria-expanded="sourcesOpen" aria-controls="map-sources" @click="sourcesOpen = !sourcesOpen">La carte et ses sources<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" /></svg></button></h3>
                <div id="map-sources" class="sources-collapse" :class="{ expanded: sourcesOpen }" :inert="!sourcesOpen" :aria-hidden="!sourcesOpen">
                  <div class="sources-body">
                    <p>Les rues, la végétation et le relief suivent la géographie réelle. Les bâtiments des projets sont imaginaires ; les autres hauteurs sont estimées quand elles ne sont pas renseignées.</p>
                    <ul>
                      <li><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a> — rues, bâtiments, végétation et littoral. Données sous <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL 1.0</a>.</li>
                      <li><a href="https://geoservices.ign.fr/rgealti" target="_blank" rel="noopener noreferrer">© IGN — RGE ALTI®</a> — relief terrestre. Données consultées le 22 octobre 2026 via la Géoplateforme. <a href="https://github.com/etalab/licence-ouverte/blob/master/LO.md" target="_blank" rel="noopener noreferrer">Licence Ouverte 2.0</a>.</li>
                      <li><a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener noreferrer">Terrain Tiles — Mapzen / AWS Open Data</a> — complément du relief. Données SRTM et GMTED2010 fournies par l’U.S. Geological Survey. <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener noreferrer">Sources et licences</a>.</li>
                    </ul>
                  </div>
                </div>
              </section>
            </section>
          </Transition>
          <section v-if="currentPlace && !panel" :key="currentPlace.id" ref="placeWindow" class="project-dock place-detail" :class="{ 'bank-closed': selected === 'memebank' && !bankUnlocked }" aria-labelledby="place-detail-title">
            <header class="place-detail-bar">
              <GameIcon :name="currentPlace.icon" :size="26" />
              <h2 id="place-detail-title" ref="placeTitle" tabindex="-1">{{ currentPlace.name }}</h2>
              <button type="button" aria-label="Fermer la fiche du lieu" @click="closePlace"><GameIcon name="close" /></button>
            </header>
            <div class="place-detail-content">
              <p>{{ currentPlace.description }}</p>
              <div v-if="selected === 'memebank' && (!bankUnlocked || !isBankDemo(bankFeed))" class="bank-curiosity" role="status">
                <span>{{ bankLoaded ? bank.label : 'Chargement des visites…' }}</span>
              </div>
              <button v-if="currentPlace.available && currentPlace.interior" ref="enterButton" type="button" class="enter-depot" :disabled="entering" @click="enterPlace">{{ entering ? 'On y va…' : currentPlace.enterLabel }}<GameIcon name="arrow" /></button>
              <button v-else-if="!currentPlace.externalUrl && !currentPlace.kind" type="button" class="closed-place" @click="selectPlace('quilivreou', 'card')"><GameIcon name="lock" :size="16" />Lieu fermé<span>Approcher le hangar</span></button>
              <a v-if="currentPlace.externalUrl && currentPlace.externalLabel" class="enter-depot" :class="{ 'place-site': currentPlace.interior }" v-bind="measure.cardLink(currentPlace)" target="_blank" rel="noopener noreferrer" :aria-label="`${currentPlace.externalLabel} (nouvel onglet)`">
                {{ currentPlace.externalLabel }}<GameIcon v-if="currentPlace.kind === 'external'" name="external" />
              </a>
            </div>
          </section>
        </div>

        <LazyMacomisyonScoloHouse v-if="inScolo" :inert="loadingInterior" :state="scoloState" :feed="houseFeed" :simulated="!!simulatedHouse" :feed-status="simulatedHouse ? 'ready' : feedStatus" @ready="interiorReady = true" @unavailable="interiorError = $event" />
        <LazyMacomisyonRecordShopHouse v-if="inRecordShop" :inert="loadingInterior" @ready="interiorReady = true" @closed="recordShopOpen = false" @unavailable="interiorError = $event" />
        <LazyMacomisyonStudioHouse v-if="inStudio && studio" :inert="loadingInterior" :project="studio.project" :stages="studioProgress" :photos="studio.photos" :total="studio.total" :seed="studio.seed" :more="moreStudioPhotos" :simulated="!!simulatedStudio" @ready="interiorReady = true" @unavailable="interiorError = $event" />
        <ClientOnly v-if="inBank">
          <LazyMacomisyonMemeBank :inert="loadingInterior" :state="bankState" @ready="interiorReady = true" @unavailable="interiorError = $event" @action="bankAction" />
        </ClientOnly>
        <ClientOnly v-if="inDepot">
          <LazyMacomisyonDepotQ v-if="depotFeed" :key="depotFeed.active ? 'live' : 'demo'" :inert="loadingInterior" :stale="depotError" :shared-state="depotFeed.active ? depotFeed : null" @ready="interiorReady = true" @unavailable="interiorError = $event" @state-change="demoRepaired = $event.repaired" />
          <div v-else-if="depotError" class="world-loading" role="status">
            <strong>La progression du dépôt est indisponible.</strong>
            <button type="button" class="game-button" @click="refreshDepot">Réessayer</button>
          </div>
        </ClientOnly>
        <MacomisyonWorldLoading
          v-if="loadingInterior"
          :status="inDepot ? 'Ouverture du dépôt…' : inBank ? 'Ouverture de la banque…' : inRecordShop ? 'Ouverture du disquaire…' : inStudio ? 'Ouverture du studio…' : 'Ouverture de la maison…'"
        />
      </div>
    </section>

    <footer class="game-footer">
      <span v-if="inInterior" class="interior-name">{{ inDepot ? 'QuiLivreOù · Le Dépôt Q' : inBank ? 'Memebank · Le casse du sérieux' : inRecordShop ? 'Le disquaire' : inStudio ? studio?.project.title + ' · La maison sur l’eau' : 'Scolo · La maison aux cartons' }}</span>
      <a class="journal-link" :href="journal" @click="measure.journal('link')" @click.exact="measure.leavePage('journal')">Version sans carte</a>
      <a class="feedback-link" href="https://tally.so/r/WJzDrJ" target="_blank" rel="noopener noreferrer" @click="measure.feedback()" @auxclick.middle="measure.feedback()">Signaler un bug ou une amélioration</a>
    </footer>
    <p class="game-live" aria-live="polite">{{ liveMessage }}</p>
    <ClientOnly><MacomisyonDevPanel :context="devContext" /></ClientOnly>

  </main>
</template>

<style scoped>
.maco-game { --game-ink: #173b3c; --game-yellow: #ffcf43; --game-paper: #f1ebd3; position: relative; display: flex; flex-direction: column; width: 100%; min-height: 680px; height: 100svh; height: 100dvh; padding: 0 32px; overflow: hidden; background: #101b1c; color: var(--game-paper); font-family: 'Space Grotesk', sans-serif; isolation: isolate; }
.maco-game *, .maco-game *::before, .maco-game *::after { box-sizing: border-box; }
.maco-game ::selection { background: var(--game-yellow); color: var(--game-ink); }
.maco-game button { font: inherit; cursor: pointer; }
.maco-game button:disabled { cursor: default; opacity: .5; }
.maco-game :is(button, a):focus-visible { outline: 3px solid var(--game-yellow); outline-offset: 4px; }
/* Headings only receive focus programmatically, to announce a new window. */
.maco-game [tabindex='-1']:focus { outline: none; }
.game-header { width: 100%; max-width: 1480px; margin: 0 auto; height: 84px; flex-shrink: 0; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; }
.game-header h1 { font: 400 clamp(27px, 3.8vw, 44px)/1 Tanker, sans-serif; letter-spacing: .015em; color: var(--game-yellow); margin: 0; }
.game-header h1 span { color: var(--game-paper); }
.site-return { justify-self: start; display: inline-flex; align-items: center; gap: 9px; min-height: 44px; text-decoration: none; color: var(--game-paper); font-size: 12px; font-weight: 500; }
.site-return:hover { color: var(--game-yellow); }
.game-console { display: flex; flex: 1; flex-direction: column; min-height: 0; width: 100%; max-width: 1480px; margin: 0 auto; overflow: hidden; border-radius: 18px 18px 5px 5px; border: 2px solid #4c6057; background: var(--game-ink); box-shadow: 0 22px 48px #0005; }
.console-topline { position: relative; display: flex; justify-content: space-between; align-items: center; height: 43px; flex-shrink: 0; padding: 0 18px; background: var(--game-ink); color: var(--game-paper); border-bottom: 1px solid #ffffff24; }
.world-back { display: flex; align-items: center; justify-content: center; gap: 7px; min-height: 40px; background: none; border: 0; padding: 4px 0; font-size: 11px !important; color: var(--game-paper); }
.world-back { font-weight: 600 !important; }
.game-console .house-bar { height: 44px; padding-right: 4px; }
.game-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; background: #cae0ca; }
.world-layer { position: absolute; inset: 0; }
@media (scripting: none) {
  .maco-game :is(.game-console, .game-skip, .game-footer) { display: none; }
}
.maco-game :deep(.journal-access) { display: grid; place-items: center; padding: 28px; margin: 12px; background: var(--game-ink); color: var(--game-yellow); text-decoration: underline; }
.journal-link { display: inline-flex; align-items: center; min-height: 44px; flex-shrink: 0; font-size: 12px; text-decoration: underline; text-underline-offset: 2px; }
.feedback-link { display: inline-flex; align-items: center; min-height: 44px; text-align: right; margin-left: auto; color: inherit; font-size: 11px; text-decoration: underline; text-underline-offset: 2px; }
.map-title { position: absolute; left: 30px; top: 23px; color: #143c3e; pointer-events: none; }
.map-title h2 { margin: 0; font: 400 clamp(32px, 3.5vw, 52px)/.92 Tanker, sans-serif; letter-spacing: -.02em; }
.map-title p { color: inherit; margin: 10px 0 0; font-size: 12px; line-height: 1.4; }
.map-tools { position: absolute; display: flex; flex-direction: column; right: 18px; top: 20px; border: 1px solid #23474b; background: #f1ebd3; }
.map-tools button { display: grid; place-items: center; width: 44px; height: 44px; background: none; border: 0; color: #183d3e; }
.map-tools button + button { border-top: 1px solid #23474b40; }
.map-tools button:hover { background: #ffcf43; }
.map-tabs { position: absolute; left: 22px; bottom: 20px; display: flex; gap: 7px; z-index: 3; }
.map-tabs button { display: inline-flex; gap: 9px; align-items: center; justify-content: center; min-height: 44px; min-width: 44px; padding: 0 13px; border: 1px solid #21474b; background: var(--game-paper); color: #173b3c; font-weight: 600; font-size: 12px; }
.map-tabs button[aria-expanded='true'], .map-tabs button:hover { background: var(--game-yellow); }
.world-loading { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; background: #cadfcc; color: #173b3c; padding: 30px; text-align: center; }
.world-loading strong { font: 400 36px/1.1 Tanker, sans-serif; }
.world-loading span { max-width: 32ch; font-size: 14px; }
.world-fallback { z-index: 2; }
.world-fallback .game-button { min-height: 44px; padding: 10px 20px; margin-top: 12px; background: #173b3c; color: #f1ebd3; border: 0; }
.map-panel, .guide-panel { position: absolute; left: 22px; bottom: 75px; width: min(360px, calc(100% - 44px)); max-height: calc(100% - 100px); overflow-y: auto; overscroll-behavior: contain; overflow-wrap: anywhere; background: #173b3c; color: var(--game-paper); border: 1px solid #718a74; padding: 20px; box-shadow: 0 12px 30px #11242440; z-index: 4; scrollbar-color: #ffcf43 #173b3c; scrollbar-width: thin; }
.panel-title { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.panel-title h2 { color: var(--game-yellow); margin: 0; font: 400 32px/1 Tanker, sans-serif; letter-spacing: 0; }
.panel-title button { background: none; color: var(--game-paper); display: grid; place-items: center; flex-shrink: 0; border: 0; width: 44px; height: 44px; }
.map-panel p { color: var(--game-paper); margin: 12px 0; font-size: 13px; line-height: 1.55; }
.map-panel ul { list-style: none; margin: 20px 0 0; padding: 0; }
.place-row { display: flex; align-items: center; gap: 13px; padding: 14px 0; width: 100%; text-align: left; border: 0; border-top: 1px solid #8aa79755; background: none; color: var(--game-paper); }
.place-row > span:nth-child(2) { flex: 1; }
.place-row strong { display: block; font-size: 14px; }
.place-row small { display: block; color: #c9d6c6; margin-top: 4px; font-size: 11px; }
.place-letter { display: grid; place-items: center; height: 42px; width: 42px; color: var(--game-ink); background: var(--game-yellow); font: 400 32px/1 Tanker, sans-serif; }
.place-letter.muted { background: #a3b5a2; }

.help-panel .keyboard-help { color: #c9d6c6; font-size: 12px; }
.help-panel { scroll-padding-top: 60px; scroll-padding-bottom: 12px; }
.help-panel .panel-title { position: sticky; top: 0; z-index: 1; background: var(--game-ink); }
.help-panel h3 { margin: 20px 0 10px; color: var(--game-yellow); font-size: 14px; line-height: 1.4; }
.map-sources { border-top: 1px solid #8aa79755; margin-top: 18px; }
.map-sources h3 { margin: 0; }
#map-sources-title, .replay-guide { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 5px 0; color: var(--game-paper); background: none; border: 0; text-align: left; }
#map-sources-title { font-size: 13px; font-weight: 700; }
#map-sources-title svg { transition: transform .25s ease; }
#map-sources-title[aria-expanded=true] svg { transform: rotate(180deg); }
.replay-guide { width: fit-content; font-size: 13px; text-decoration: underline; text-underline-offset: 3px; }
.sources-collapse { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows .25s cubic-bezier(.2,.72,.22,1), opacity .2s ease; }
.sources-collapse.expanded { grid-template-rows: 1fr; opacity: 1; }
.sources-body { min-height: 0; overflow: hidden; }
.map-window-enter-active { transition: transform .28s cubic-bezier(.16,1,.3,1), opacity .2s ease-out; }
.map-window-leave-active { pointer-events: none; transition: transform .17s ease-in, opacity .15s ease-in; }
.map-window-enter-from, .map-window-leave-to { opacity: 0; transform: translateY(22px); }
.guide-panel { width: min(345px, calc(100% - 44px)); border-top: 4px solid var(--game-yellow); }
.guide-steps { list-style: none; padding: 0; margin: 12px 0 18px; display: grid; gap: 15px; }
.guide-steps li { display: flex; align-items: flex-start; gap: 12px; font-size: 13px; line-height: 1.5; }
.guide-steps svg { color: var(--game-yellow); flex-shrink: 0; margin-top: 2px; }
.touch-tip { display: none; }
@media (pointer: coarse) { .touch-tip { display: inline; } .mouse-tip { display: none; } }
.guide-start { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; width: 100%; padding: 8px 14px; background: var(--game-yellow); color: var(--game-ink); font-weight: 700 !important; border: 0; }
.guide-credit { display: inline-block; padding: 8px 0 0; color: #ced8c8; font-size: 11px; text-underline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .map-window-enter-active, .map-window-leave-active, .sources-collapse, #map-sources-title svg { transition: none; }
  .map-window-enter-from, .map-window-leave-to { transform: none; }
}
.map-sources ul { margin: 12px 0 0; }
.map-sources li { margin: 14px 0 0; font-size: 12px; line-height: 1.6; }
.map-sources a { color: var(--game-paper); text-decoration: underline; text-underline-offset: 3px; }
.map-sources a:hover { color: var(--game-yellow); }
/* A non-modal window follows the selection while the map remains interactive. */
.place-detail { position: absolute; left: calc(50% + 48px); top: max(12px, calc(50% - 76px)); width: min(360px, calc(50% - 118px)); max-height: calc(50% + 64px); display: flex; flex-direction: column; z-index: 4; overflow: hidden; background: var(--game-ink); color: var(--game-paper); border-radius: 2px; box-shadow: 0 18px 44px #081c16a8; animation: place-reveal .22s cubic-bezier(.16,1,.3,1); }
.place-detail-bar { display: flex; align-items: center; gap: 12px; flex-shrink: 0; padding: 12px 8px 12px 20px; background: #37513f; color: var(--game-yellow); }
.place-detail-bar > svg { flex-shrink: 0; }
.place-detail-bar h2 { flex: 1; min-width: 0; margin: 0; font: 400 30px/1.05 Tanker, sans-serif; letter-spacing: .01em; overflow-wrap: anywhere; text-wrap: balance; }
.place-detail-bar button { display: grid; place-items: center; flex-shrink: 0; width: 44px; height: 44px; border: 0; background: none; color: var(--game-paper); }
.place-detail-bar button:hover { background: var(--game-ink); color: var(--game-yellow); }
.place-detail-content { min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 20px; scrollbar-color: #c9b675 var(--game-ink); scrollbar-width: thin; }
.place-detail-content > p { margin: 0; font-size: 14px; line-height: 1.65; color: var(--game-paper); }
.place-detail-content > :is(.enter-depot, .bank-curiosity, .closed-place) { margin-top: 20px; }
.place-detail .enter-depot { width: 100%; gap: 12px; justify-content: space-between; }
.place-detail .place-site { justify-content: center; }
.place-detail button.enter-depot + .place-site { margin-top: 4px; background: transparent; color: var(--game-yellow); text-decoration: underline; text-underline-offset: 4px; }
.place-detail .closed-place { max-width: none; width: 100%; justify-content: flex-start; padding: 10px 0; }
.has-place .map-title { display: none; }
@keyframes place-reveal { from { opacity: .65; transform: translateX(12px); } to { opacity: 1; transform: translateX(0); } }
@media (prefers-reduced-motion: reduce) { .place-detail { animation: none; } }
.enter-depot { display: flex; align-items: center; justify-content: center; gap: 20px; min-height: 50px; flex-shrink: 0; padding: 10px 20px; border: 0; background: var(--game-yellow); color: #143c3e; font-size: 13px !important; font-weight: 700 !important; text-decoration: none; }
.enter-depot:hover { background: #ffe292; }
.bank-curiosity { display: grid; gap: 8px; min-width: 0; color: var(--game-paper); }
.bank-curiosity > span { font-size: 12px; font-variant-numeric: tabular-nums; }
.bank-curiosity small { font-size: 10px; color: #cfdbc9; }
.closed-place { border: 0; background: transparent; color: #d4dfce; display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 50px; padding: 5px 10px; flex-wrap: wrap; max-width: 160px; font-size: 12px !important; }
.closed-place span { display: block; color: var(--game-yellow); font-size: 10px; }
.game-footer { min-height: 45px; max-width: 1480px; width: 100%; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 16px; color: #b4c1b5; font-size: 10px; }
.game-live, .game-skip { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.game-skip:focus { width: auto; height: auto; clip-path: none; left: 20px; top: 20px; margin: 0; padding: 15px; background: #ffcf43; color: #173b3c; z-index: 20; }
@media (max-width: 1100px) {

  .place-detail-bar { padding: 8px 8px 8px 16px; }
  .place-detail-bar h2 { font-size: 26px; }
  .place-detail-content { padding: 16px; }
  .place-detail-content > p { font-size: 13px; }
  .place-detail-content > :is(.enter-depot, .bank-curiosity, .closed-place) { margin-top: 16px; }
  @keyframes place-reveal { from { opacity: .65; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
}
@media (min-width: 1600px) { .maco-game { padding-top: 10px; padding-bottom: 12px; } }
@media (max-width: 700px) {
  .maco-game { min-height: 560px; padding: 0; }
  .game-header { height: 64px; padding: 0 15px; column-gap: 6px; }
  .game-header h1 { font-size: 29px; }
  .site-return { gap: 4px; line-height: 1.2; }
  .game-console { border-left: 0; border-right: 0; border-radius: 0; }
  .console-topline { padding: 0 14px; height: 39px; }
  .map-title { left: 18px; top: 18px; }
  .map-title h2 { font-size: 32px; }
  .map-title p { font-size: 10px; margin-top: 6px; }
  .map-tools { right: 12px; top: 15px; }
  .place-detail { top: 50%; left: 0; right: 0; margin-inline: auto; width: min(390px, calc(100% - 28px)); max-height: calc(50% - 65px); }
  .map-tools button { height: 44px; width: 44px; }
  .map-tabs { left: 14px; bottom: 13px; }
  .map-panel, .guide-panel { left: 14px; bottom: 65px; width: calc(100% - 28px); padding: 16px; }
  .bank-curiosity { grid-column: 1 / -1; min-width: 0; }
  .enter-depot, .closed-place { grid-column: 1 / -1; min-height: 44px; width: 100%; max-width: none; font-size: 12px !important; }
  .closed-place span { font-size: 11px; }
  .game-footer { padding: 0 15px; min-height: 28px; font-size: 8px; gap: 8px; }
  .interior-name { display: none; }
}
@media (max-height: 600px) and (min-width: 701px) {
  .maco-game { min-height: 450px; }
  .game-header { height: 56px; }
  .game-footer { min-height: 25px; }
}
@media (max-width: 700px) and (max-height: 700px) and (orientation: portrait) {
  .place-detail.bank-closed { top: auto; bottom: 65px; max-height: calc(100% - 220px); }
}
@media (orientation: landscape) and (max-width: 700px) and (max-height: 500px) {
  .map-loading { padding-bottom: 56px; }
}
@media (orientation: landscape) and (max-height: 500px) {
  .maco-game { min-height: 100svh; padding: 0; }
  .game-header { height: 44px; padding: 0 14px; }
  .game-footer { min-height: 24px; padding: 0 14px; }
  .interior-name { display: none; }
  .console-topline { height: 36px; }
  .place-detail { left: calc(50% + 40px); right: auto; margin: 0; top: max(8px, calc(50% - 76px)); width: min(320px, calc(50% - 106px)); max-height: calc(50% + 68px); }
  .bank-closed .place-detail-content { padding-block: 8px; }
  .bank-closed .place-detail-content > p { line-height: 1.35; }
  .bank-closed .place-detail-content > :is(.bank-curiosity, .place-site) { margin-top: 6px; }
  .map-tools { top: 8px; right: 10px; }
  .map-title { top: 10px; }
}
</style>
