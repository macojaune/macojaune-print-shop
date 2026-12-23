// The project's name, copy and goals stay in this server module. While the
// studio is closed, neither the API nor the client bundles contain them.
const site = 'https://shootareas.marvinl.com'
const photoHost = 'https://cdn.macojaune.com'
const maxSpots = 6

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
    id: 'visits', label: 'Curieux', title: 'Les curieux sur l’eau', goal: 100, unit: 'visites de ShootAreas',
    todo: 'Pas un bateau devant la terrasse. Une visite sur ShootAreas compte déjà.',
    done: 'Des bateaux se sont arrêtés pour regarder. Le pélican adore.',
    action: 'Faire un tour sur ShootAreas', path: '/',
  },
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
    id: 'spots', label: 'Repérages', title: 'Le mur de repérages', goal: 5, unit: 'lieux ajoutés par des visiteurs',
    todo: 'Le mur est presque vide. Chaque lieu ajouté sur ShootAreas y gagne sa punaise.',
    done: 'Le mur est couvert de lieux à essayer.',
    action: 'Ajouter un lieu', path: '/nouveau-lieu',
  },
]

// Public spots read on ShootAreas on 22 December 2026, all with photos credited
// to Macojaune. Used until ShootAreas exposes its own feed.
const run = (path, size) => `${photoHost}/pictures/runs/${path}/detail-${size}.webp`
const series = slug => 'https://macojaune.com/series/' + slug
const snapshot = [
  { slug: 'plage-paul-thomas-dite-bosco', title: 'Plage Paul Thomas, dite Bosco', city: 'Deshaies', image: run('secret-spot/re-edit/fullsize/apercu_dsc08950-a4498c30e1', 1280), creditName: 'Macojaune', creditUrl: series('secret-spot') },
  { slug: 'bourg-de-petit-bourg', title: 'Bourg de Petit-Bourg', city: 'Petit-Bourg', image: run('keebo/insta_dsc00711-8d1551c0b5', 1080), creditName: 'Macojaune', creditUrl: series('keebo') },
  { slug: 'fort-fleur-d-epee', title: 'Fort Fleur d’Épée', city: 'Le Gosier', image: run('jessica-family/dsc07903-bfad5f978c', 1280), creditName: 'Macojaune', creditUrl: series('jessica-family') },
  { slug: 'plage-de-l-anse-de-nogent', title: 'Plage de l’anse de Nogent', city: 'Sainte-Rose', image: run('kimouno/insta_p7290028-2-26dbcef51e', 1080), creditName: 'Macojaune', creditUrl: series('kimouno') },
  { slug: 'parcours-sportif-de-birmingham', title: 'Parcours sportif de Birmingham', city: 'Baie-Mahault', image: run('joranie-island-karma/insta__8262033-b01d242b5d', 1080), creditName: 'Macojaune', creditUrl: series('joranie-island-karma') },
  { slug: 'maison-victoire', title: 'Maison Victoire', city: 'Pointe-à-Pitre', image: run('david-drumeau-maison-victoire/mco02266-afe163a3d6', 1280), creditName: 'Macojaune', creditUrl: series('david-drumeau-maison-victoire') },
]

function check(valid) {
  if (!valid) throw new Error('Invalid studio feed')
}

function text(value, limit) {
  check(typeof value === 'string' && value.trim() && value.length <= limit)
  return value.trim()
}

// Rebuild each spot field by field: positions, addresses, notes and account ids
// never reach the visitor, even if the source sends them.
export function publicSpot(spot, origin) {
  const slug = text(spot?.slug, 120)
  check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
  const image = new URL(text(spot.image, 500))
  check(image.origin === photoHost && !image.username && !image.password && /\.(?:webp|jpe?g)$/i.test(image.pathname))
  let creditUrl = null
  if (spot.creditUrl) {
    const url = new URL(text(spot.creditUrl, 500))
    check(url.protocol === 'https:' && !url.username && !url.password)
    creditUrl = url.href
  }
  return {
    slug, title: text(spot.title, 120), city: text(spot.city, 80), image: image.href,
    creditName: text(spot.creditName, 80), creditUrl, url: origin + '/lieux/' + slug,
    photo: '/api/macomisyon/studio/photo/' + slug,
  }
}

// Each counter can be connected on its own. A missing one stays unknown.
function publicCounts(counts) {
  if (counts === null || counts === undefined) return null
  return Object.fromEntries(stages.map(({ id }) => {
    const value = counts[id] ?? null
    check(value === null || (Number.isSafeInteger(value) && value >= 0))
    return [id, value]
  }))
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

const options = method => ({ method, redirect: 'error', signal: AbortSignal.timeout(2500) })

async function readFeed(origin, request) {
  const response = await request(new URL('/api/macomisyon/studio', origin), options('GET'))
  check(response.ok)
  const { spots, counts } = await response.json()
  check(Array.isArray(spots) && spots.length)
  const list = spots.slice(0, maxSpots).map(spot => publicSpot(spot, origin))
  check(new Set(list.map(spot => spot.slug)).size === list.length)
  return { spots: list, counts: publicCounts(counts) }
}

// A spot withdrawn from ShootAreas answers 404: drop its print. An unreachable
// site proves nothing, so the snapshot stays complete.
async function readSnapshot(origin, request) {
  const spots = snapshot.map(spot => publicSpot(spot, origin))
  const gone = await Promise.all(spots.map(async spot => {
    try {
      return [404, 410].includes((await request(spot.url, options('HEAD'))).status)
    } catch { return false }
  }))
  return { spots: spots.filter((_, index) => !gone[index]), counts: null }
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
