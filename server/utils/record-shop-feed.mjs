import { createHash } from 'node:crypto'
import sharp from 'sharp'

// Only the inside of the shop reveals the project. Keep the newsletter on
// the same environment as the catalogue.
const site = 'https://stayconnect.marvinl.com'
const sources = [site, 'https://dev-stayconnect.marvinl.com']
const sourceFor = value => sources.find(source => value === source || value === source + '/')
const columns = 6, rows = 4, size = 96
const project = {
  title: 'StayConnect',
  description: 'Retrouve les sorties musicales des Antilles et de Guyane. Inscris-toi pour les recevoir par mail.',
  welcome: 'Bienvenue ! Tu veux recevoir les nouveautés des Antilles et de Guyane par mail ?',
  next: 'Si on y arrive, on prépare les comptes.',
  reached: 'Prochaine étape, la création de compte.',
  action: 'Je m’inscris à la newsletter',
}
const stages = [
  { id: 'newsletter', title: 'Newsletter', goal: 25, description: 'Chaque inscription depuis l’ouverture du disquaire allume un peu plus l’enseigne.' },
  { id: 'account', title: 'Création de compte', description: 'Si on atteint l’objectif, tu pourras bientôt créer ton compte.' },
  { id: 'community', title: 'Le coin des passionnés', description: 'Ensuite, tu pourras laisser des commentaires, donner ton avis et créer tes playlists.' },
]

export function recordShopEnabled(value) {
  return value === true || value === 'true'
}

const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null
const text = value => typeof value === 'string' && value.length <= 200 ? value.trim() : ''

function day(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value))) return null
  return new Date(value).toISOString().slice(0, 10) === value ? value : null
}

function instant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null
  return day(value.slice(0, 10)) && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null
}

function releaseLink(value, origin) {
  if (typeof value !== 'string' || value.length > 500) return null
  try {
    const url = new URL(value)
    if (url.origin !== origin && url.origin !== site) return null
    if (url.username || url.password || url.search || url.hash || !/^\/sorties\/[^/]+\/?$/.test(url.pathname)) return null
    return url.href
  } catch {
    return null
  }
}

// Enforce the limit on the bytes received, including chunked or compressed bodies.
async function download(request, url, type, limit) {
  const response = await request(url, { signal: AbortSignal.timeout(3500), redirect: 'error' })
  const contentType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (!response.ok || !response.body || contentType !== type || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel()
    throw new Error('Invalid response')
  }
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > limit) throw new Error('Response too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function thumbnail(request, url) {
  const bytes = await download(request, url, 'image/jpeg', 2_000_000)
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('Invalid cover')
  return sharp(bytes, { limitInputPixels: 4_000_000 })
    .resize(384, 384, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 }).toBuffer()
}

// Workers share the index iterator. A bad or absent cover leaves its own
// transparent square so the following records never shift to another bin.
async function renderAtlas(releases, cover) {
  const queue = releases.entries(), tiles = []
  async function fill() {
    for (const [index, item] of queue) {
      if (!item.cover) continue
      try {
        const image = await cover(item.id)
        const input = await sharp(image).resize(size, size).raw().toBuffer()
        tiles.push({
          input, raw: { width: size, height: size, channels: 3 },
          left: (index % columns) * size, top: Math.floor(index / columns) * size,
        })
      } catch { /* Leave this tile transparent. */ }
    }
  }
  await Promise.all(Array.from({ length: columns }, fill))
  const create = { width: size * columns, height: size * rows, channels: 4, background: 'transparent' }
  return sharp({ create }).composite(tiles).webp({ quality: 84 }).toBuffer()
}

function shop(data, origin, request) {
  const releases = new Map(), covers = new Map()
  for (const item of data.releases) {
    const id = text(item?.id), title = text(item?.title), artist = text(item?.artist)
    const date = day(item?.date), url = releaseLink(item?.url, origin)
    if (!/^[\w-]{1,128}$/.test(id) || !title || !artist || !date || !url || releases.has(id)) continue
    // The CDN serves JPEGs on this exact path. No URL from the browser is
    // fetched, and only the local path leaves the server.
    const image = item.cover
    if (typeof image === 'string' && /^https:\/\/i\.scdn\.co\/image\/[a-f0-9]{40}$/.test(image)) covers.set(id, { image })
    const cover = covers.has(id) ? '/api/macomisyon/record-shop/cover/' + id : null
    releases.set(id, { id, title, artist, date, url, cover })
    if (releases.size === columns * rows) break
  }
  const cells = [...releases.keys()].map(id => [id, covers.get(id)?.image])
  const version = covers.size ? createHash('sha256').update(JSON.stringify(cells)).digest('hex') : null
  const feed = {
    open: true, project: { ...project, url: origin + '/?utm_source=macomisyon#newsletter-section' }, stages,
    newsletter: { count: count(data.newsletter?.count), since: instant(data.newsletter?.since) },
    releases: [...releases.values()],
    atlas: version ? '/api/macomisyon/record-shop/atlas/' + version : null,
    totals: { releases: count(data.totals?.releases), artists: count(data.totals?.artists) },
    updatedAt: instant(data.updatedAt),
  }
  // At most one thumbnail per validated release for the lifetime of this feed.
  function cover(id) {
    const entry = covers.get(id)
    if (!entry) return null
    entry.pending ??= thumbnail(request, entry.image).catch(error => {
      delete entry.pending
      throw error
    })
    return entry.pending
  }
  let pending
  function atlas(id) {
    if (!version || id !== version) return null
    pending ??= renderAtlas(feed.releases, cover).catch(error => {
      pending = null
      throw error
    })
    return pending
  }
  return { feed, cover, atlas }
}

// Share one read per origin. During a failure only the last real releases
// survive (one hour at most). Never infer progress from missing data.
export function createRecordShopReader({ request = fetch, now = Date.now } = {}) {
  const cache = new Map()
  const read = async value => {
    const origin = sourceFor(value)
    if (!origin) return shop({ releases: [] }, site, request)
    const entry = cache.get(origin) ?? {}
    if (entry.pending) return entry.pending
    if (now() < entry.nextRead) return entry.current
    cache.set(origin, entry)
    entry.pending = download(request, origin + '/api/macomisyon/record-shop', 'application/json', 256_000)
      .then(bytes => {
        const data = JSON.parse(bytes.toString('utf8'))
        if (!Array.isArray(data?.releases)) throw new Error('Missing releases')
        entry.current = shop(data, origin, request)
        entry.nextRead = now() + 300_000
        entry.expires = now() + 3_600_000
        return entry.current
      })
      .catch(() => {
        const empty = shop({ releases: [] }, origin, request)
        if (now() < entry.expires) {
          const { releases, atlas, updatedAt } = entry.current.feed
          entry.current = { ...entry.current, feed: { ...empty.feed, releases, atlas, updatedAt } }
          entry.nextRead = Math.min(now() + 30_000, entry.expires)
        } else {
          entry.current = empty
          entry.nextRead = now() + 30_000
        }
        return entry.current
      })
      .finally(() => { delete entry.pending })
    return entry.pending
  }
  // Only serve a version that this server has already listed. A guessed or
  // expired ID must never initiate a catalogue or CDN request.
  read.atlas = (value, id) => {
    const entry = cache.get(sourceFor(value))
    return entry && now() < entry.expires ? entry.current.atlas(id) : null
  }
  return read
}

export const readRecordShop = createRecordShopReader()
