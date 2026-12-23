// The project's name, copy and goals stay in this server module. While the
// studio is closed, neither the API nor the client bundles contain them.
const site = 'https://shootareas.marvinl.com'
// ShootAreas serves its photos from these two buckets only.
const photoHosts = ['https://cdn.macojaune.com', 'https://pub-e7433b3fddc842f6a86936e0c66597b5.r2.dev']
const drawSize = 12
const maxPhotos = 2000

const project = {
  title: 'ShootAreas',
  description: 'J’ai réuni les endroits où j’ai déjà fait des photos. Pour chacun, je note l’accès, la lumière et ce que ça donne en image. Sers-t’en pour préparer ton prochain shooting, et ajoute les lieux que tu connais.',
  action: 'Trouver un lieu',
}

// Proposed goals, from the lightest gesture to the most involved. `id` is also
// the key of the matching count in the feed. Removing a line removes the stage
// from the panels and from the scene.
const stages = [
  {
    id: 'accounts', label: 'Équipe', title: 'L’équipe au complet', goal: 10, unit: 'comptes créés',
    todo: 'Le pélican pose devant des chaises vides. Crée ton compte pour rejoindre l’équipe.',
    done: 'Perche, casquette et opinions sur tout : l’équipe est là.',
    action: 'Créer mon compte', path: '/sign-up',
  },
  {
    id: 'reviews', label: 'Lumière', title: 'La bonne lumière', goal: 5, unit: 'avis publiés',
    todo: 'Les projecteurs sont éteints. Tu es déjà passé sur un des lieux ? Raconte l’accès, l’heure et la lumière.',
    done: 'Les projecteurs sont allumés. On sait à quelle heure venir.',
    action: 'Choisir un lieu à raconter', path: '/spots',
  },
  {
    id: 'spots', label: 'Repérages', title: 'Le mur de repérages', goal: 5, unit: 'lieux ajoutés par des éclaireurs',
    todo: 'Le mur est presque vide. Chaque lieu ajouté sur ShootAreas y gagne sa punaise.',
    done: 'Le mur est couvert de lieux à essayer.',
    action: 'Ajouter un lieu', path: '/nouveau-lieu',
  },
]

// Cover photo of every public spot, read on ShootAreas on 22 December 2026, all
// credited to Macojaune. Used until ShootAreas exposes its own feed.
const snapshot = [
  ['plage-paul-thomas-dite-bosco', 'Plage Paul Thomas, dite Bosco', 'Deshaies', 'secret-spot/re-edit/fullsize/apercu_dsc08950-a4498c30e1', 1280, 'secret-spot'],
  ['fort-fleur-d-epee', 'Fort Fleur d’Épée', 'Le Gosier', 'jessica-family/dsc08042-8f5887cb4c', 1280, 'jessica-family'],
  ['plage-de-saint-felix', 'Plage de Saint-Félix', 'Le Gosier', 'st-felix/dsc06624-22ec6bc937', 1080, 'octavia-vol-au-vent'],
  ['port-de-peche-de-baie-mahault', 'Port de pêche de Baie-Mahault', 'Baie-Mahault', 'joranie-island-karma/insta__8262151-dedcb8fe26', 1080, 'joranie-island-karma'],
  ['the-green-hostel', 'The Green Hostel', 'Pointe-à-Pitre', 'green-hostel/insta_dsc07648-ef43e68210', 1080, 'octavia-green-hostel'],
  ['centre-des-arts-et-de-la-culture', 'Centre des arts et de la culture', 'Pointe-à-Pitre', 'danse-centre-des-arts/insta_dsc07804-6d8d112484', 1080, 'danse-centre-des-arts'],
  ['ancien-centre-de-thalassotherapie-de-montal', 'Ancien centre de thalassothérapie de Montal', 'Le Moule', 'eva/mco04529-cbf8e0b044', 1280, 'eva'],
  ['depot-automobile-de-jarry', 'Dépôt automobile de Jarry', 'Baie-Mahault', 'wreck/insta-05986-587266c70f', 1080, 'wreck'],
  ['ancien-chantier-jeep-et-alpine', 'Ancien chantier Jeep et Alpine', 'Baie-Mahault', 'runs-backfill/insta_dsc07780-4732a5e6ac', 1280, 'dorures'],
  ['maison-abandonnee-du-bourg', 'Maison abandonnée du bourg', 'Port-Louis', 'loisa/insta_mco02358-2c6f5c99a8', 1280, 'loisa'],
  ['bourg-de-petit-bourg', 'Bourg de Petit-Bourg', 'Petit-Bourg', 'keebo/insta_dsc00583-725d4b2333', 1080, 'keebo'],
  ['anse-duquery', 'Anse Duquery', 'Trois-Rivières', 'mao-guylo/insta-04883-176e47d342', 1080, 'mao-guylo'],
  ['cascade-de-la-coulisse', 'Cascade de La Coulisse', 'Trois-Rivières', 'mao-guylo/insta-05227-0da55d0e7a', 1080, 'mao-guylo'],
  ['passerelle-de-la-trace-de-moreau', 'Passerelle de la trace de Moreau', 'Goyave', 'kingmaax-moreau/instagram/censored/insta_9082379-censored-64ebc783c5', 1280, 'kingmaax-moreau'],
  ['pont-ferroviaire-de-moko', 'Pont ferroviaire de Moko', 'Lamentin', 'aurelie/dsc06719-7bddae88eb', 1080, 'aurelie'],
  ['champ-de-prise-d-eau', 'Champ de Prise d’Eau', 'Petit-Bourg', 'l-and-w/ig_23062022-sh05847-b19360d8fc', 1280, 'l-and-w'],
  ['gue-de-la-kassaverie-a-duquerry', 'Gué de la Kassaverie à Duquerry', 'Petit-Bourg', 'soley-pikannaj/mco00227-e2a2d5fdd0', 1280, 'soley-pikannaj'],
  ['jardin-creole-pres-du-canyon-de-la-moustique', 'Jardin créole près du canyon de la Moustique', 'Petit-Bourg', 'promenons-nous-dans-les-bois/dsc03567-021ff46b1e', 1280, 'loverz-promenons-nous-dans-les-bois'],
  ['plage-de-galets', 'Plage de galets', 'Vieux-Habitants', 'move/insta_mco00083-5e3f74855c', 1280, 'syldie-ombrages'],
  ['plantation-grand-cafe', 'Plantation Grand Café', 'Capesterre-Belle-Eau', 'bananeraie/insta_dsc00384-5bb0213129', 1080, 'louloune-bananeraie'],
  ['habitation-l-oiseau', 'Habitation L’Oiseau', 'Vieux-Habitants', 'fanm-kreyol/_8081323-a53c3e530c', 1280, 'fanm-kreyol'],
  ['le-relais-du-moulin', 'Le Relais du Moulin', 'Sainte-Anne', 'joranie-relais-du-moulin/insta_dsc07557-fdb37d6ab1', 1080, 'joranie-relais-du-moulin'],
  ['jardin-de-balata', 'Jardin de Balata', 'Fort-de-France', 'jardins-de-balata/insta_dsc01721-32b4b6667d', 1080, 'jardins-de-balata'],
  ['jardin-botanique-de-deshaies', 'Jardin botanique de Deshaies', 'Deshaies', 'jardin-botanique/insta-04207-cad9271895', 1080, 'joranie-jardin-botanique'],
  ['maison-de-la-mangrove', 'Maison de la mangrove', 'Les Abymes', 'joranie-maison-de-la-mangrove/insta_dsc06137-71e3977f22', 1080, 'joranie-maison-de-la-mangrove'],
  ['parcours-sportif-de-birmingham', 'Parcours sportif de Birmingham', 'Baie-Mahault', 'joranie-island-karma/insta__8262033-b01d242b5d', 1080, 'joranie-island-karma'],
  ['terrasse-du-kapok', 'Terrasse du Kapok', 'Les Abymes', 'louloune-night-shopper/instagram/dsc04166-1-77ddbfb0ef', 1080, 'louloune-night-shopper'],
  ['parking-de-gifi-a-dothemare', 'Parking de GiFi à Dothémare', 'Les Abymes', 'louloune-night-shopper/2022/dsc04402-70817a69e9', 1280, 'louloune-night-shopper'],
  ['entre-2-o', 'Entre 2 Ô', 'Bouillante', 'kingmaax-xraaf-all-night-long/dsc06046-e445468cdb', 1280, 'kingmaax-xraaf-all-night-long'],
  ['blue-bamboo-bungalows', 'Blue Bamboo Bungalows', 'Le Moule', 'ingrid/mco01436-2-d465ecf4c5', 1280, 'ingrid'],
  ['maison-victoire', 'Maison Victoire', 'Pointe-à-Pitre', 'david-drumeau-maison-victoire/mco02266-afe163a3d6', 1280, 'david-drumeau-maison-victoire'],
  ['plage-de-l-anse-de-nogent', 'Plage de l’anse de Nogent', 'Sainte-Rose', 'jessica-mom-to-be/insta-05454-ad64a45da5', 1080, 'jessica-mom-to-be'],
  ['plage-de-roseau', 'Plage de Roseau', 'Capesterre-Belle-Eau', 'linley-desiree/insta_dsc08167-79e3b9962d', 1080, 'linley-desiree'],
  ['allee-dumanoir', 'Allée Dumanoir', 'Capesterre-Belle-Eau', 'linley-desiree/insta_dsc07895-d27223ebb7', 1080, 'linley-desiree'],
  ['usine-grosse-montagne', 'Usine Grosse Montagne', 'Lamentin', 'kingmaaax-grosse-montagne/dsc03146-1e5846b5ff', 1280, 'kingmaax-grosse-montagne'],
].map(([slug, title, city, run, size, series]) => ({
  id: slug, slug, title, city, creditName: 'Macojaune', creditUrl: 'https://macojaune.com/series/' + series,
  image: `https://cdn.macojaune.com/pictures/runs/${run}/detail-${size}.webp`,
}))

function check(valid) {
  if (!valid) throw new Error('Invalid studio feed')
}

function text(value, limit) {
  check(typeof value === 'string' && value.trim() && value.length <= limit)
  return value.trim()
}

const isId = value => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)

// Rebuild each photo field by field: positions, addresses, notes and account
// ids never reach the visitor, even if the source sends them.
export function publicPhoto(photo, origin) {
  const id = text(photo?.id, 140)
  const slug = text(photo.slug, 120)
  check(isId(id) && isId(slug))
  const image = new URL(text(photo.image, 500))
  check(photoHosts.includes(image.origin) && !image.username && !image.password && /\.(?:webp|jpe?g)$/i.test(image.pathname))
  let creditUrl = null
  if (photo.creditUrl) {
    const url = new URL(text(photo.creditUrl, 500))
    check(url.protocol === 'https:' && !url.username && !url.password)
    creditUrl = url.href
  }
  return {
    id, slug, title: text(photo.title, 120), city: text(photo.city, 80), image: image.href,
    creditName: text(photo.creditName, 80), creditUrl, url: origin + '/lieux/' + slug,
    photo: '/api/macomisyon/studio/photo/' + id,
  }
}

// Each counter can be connected on its own. A missing or odd one stays unknown.
function publicCounts(counts) {
  const known = Object.fromEntries(stages.map(({ id }) => {
    const value = counts?.[id]
    return [id, Number.isSafeInteger(value) && value >= 0 ? value : null]
  }))
  return Object.values(known).some(value => value !== null) ? known : null
}

/** Only an explicit NUXT_STUDIO_OPEN=true opens the door. */
export function studioEnabled(value) {
  return value === true || value === 'true'
}

export function studioOrigin(value) {
  try {
    const url = new URL(value || site)
    if (url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash) return url.origin
  } catch { /* Invalid configuration: use the public site. */ }
  return site
}

const options = () => ({ redirect: 'error', signal: AbortSignal.timeout(2500) })

async function readFeed(origin, request) {
  const photos = new Map()
  let counts = null
  for (let offset = 0; offset !== null && offset < maxPhotos;) {
    const response = await request(new URL(`/api/macomisyon/studio?offset=${offset}&limit=48`, origin), options())
    check(response.ok)
    const page = await response.json()
    check(Array.isArray(page.photos))
    // One unusable photo does not empty the line.
    for (const item of page.photos) {
      try {
        const photo = publicPhoto(item, origin)
        photos.set(photo.id, photo)
      } catch { /* Skip it. */ }
    }
    counts ??= publicCounts(page.counts)
    const next = page.nextOffset ?? null
    check(next === null || (Number.isSafeInteger(next) && next > offset))
    offset = next
  }
  check(photos.size)
  return { photos: [...photos.values()], counts }
}

// The public list tells which spots are still online. When it cannot be read,
// it proves nothing and the snapshot stays complete.
async function readSnapshot(origin, request) {
  const photos = snapshot.map(photo => publicPhoto(photo, origin))
  let online = []
  try {
    const response = await request(new URL('/spots', origin), options())
    if (response.ok) {
      const page = await response.text()
      online = photos.filter(({ slug }) => page.includes(`"/lieux/${slug}"`))
    }
  } catch { /* Keep every photo. */ }
  return { photos: online.length ? online : photos, counts: null }
}

export async function fetchStudio(origin, request = fetch) {
  let feed
  try {
    feed = await readFeed(origin, request)
  } catch {
    feed = await readSnapshot(origin, request)
  }
  return {
    open: true,
    project: { ...project, url: origin },
    stages: stages.map(({ path, ...stage }) => ({ ...stage, url: origin + path })),
    ...feed,
  }
}

// Small seeded generator (mulberry32): the same seed always deals the same deck.
function shuffle(list, seed) {
  const deck = [...list]
  let state = seed
  const random = () => {
    state = state + 0x6d2b79f5 | 0
    let value = Math.imul(state ^ state >>> 15, 1 | state)
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value
    return ((value ^ value >>> 14) >>> 0) / 4294967296
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

/**
 * Twelve photos of an endless draw. Every photo comes out once per round.
 * The original address stays here: an upload path can contain an account id.
 */
export function drawPhotos(photos, seed, offset = 0) {
  if (!photos.length) return []
  const decks = new Map()
  return Array.from({ length: drawSize }, (_, index) => {
    const round = Math.floor((offset + index) / photos.length)
    if (!decks.has(round)) decks.set(round, shuffle(photos, seed + round))
    const photo = { ...decks.get(round)[(offset + index) % photos.length] }
    delete photo.image
    return photo
  })
}

/** Shares one read between visitors, and between the feed and its photos. */
export function createStudioReader({ request = fetch, now = Date.now, freshness = 300000 } = {}) {
  let entry
  return origin => {
    if (!entry || entry.origin !== origin || now() - entry.at >= freshness) {
      entry = { origin, at: now(), data: fetchStudio(origin, request) }
    }
    return entry.data
  }
}

export const readStudio = createStudioReader()
