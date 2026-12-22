// Only this server-side projection knows the names of unreleased games.
const labels = new Map([['sandale', 'Sandale'], ['coutelas', 'Coutelas'], ['digrain', 'Digrain']])
// The legacy endpoint includes appearances from before betting opened.
const campaignOpening = '2026-10-28T00:00:00-04:00'

function check(valid) {
  if (!valid) throw new Error('Invalid Scolo feed')
}

function instant(value) {
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value))
  const time = Date.parse(value)
  check(Number.isFinite(time) && new Date(value.slice(0, 10)).toISOString().startsWith(value.slice(0, 10)))
  return time
}

function count(value) {
  check(Number.isSafeInteger(value) && value >= 0)
  return value
}

function link(value, origin, hidden) {
  check(typeof value === 'string' && /^(?:https?:\/\/|[/?#])/i.test(value))
  const url = new URL(value, origin)
  check(url.origin === origin && !url.username && !url.password)
  check(!hidden || !/digrain/i.test(decodeURIComponent(url.href)))
  return url.href
}

function podium(top, hidden) {
  check(Array.isArray(top) && top.length <= 3)
  return top.map(({ rank, name, score }, index) => {
    check(rank === index + 1 && typeof name === 'string' && name.trim() && name.length <= 100)
    if (typeof score === 'string') check(score.trim() && score.length <= 60 && (!hidden || !/digrain/i.test(score)))
    else count(score)
    if (hidden && /digrain/i.test(name)) name = 'Joueur'
    return { rank, name, score }
  })
}

function houseData({ lastEncounterAt, session, pot, games }, origin) {
  if (lastEncounterAt !== null) check(instant(lastEncounterAt) <= Date.now())
  if (session !== null) {
    const { startedAt, status, participants } = session
    check((startedAt === null || instant(startedAt) <= Date.now()) && ['open', 'closed'].includes(status))
    session = { startedAt, status, participants: count(participants) }
  }
  if (pot !== null) count(pot)
  check(Array.isArray(games) && games.length <= labels.size)
  const ids = new Set(games.map(game => game.id))
  check(ids.size === games.length)
  const hidden = !ids.has('digrain')
  const unlocked = games.map(({ id, playUrl, rankingUrl, top }) => {
    check(labels.has(id))
    return {
      id, label: labels.get(id), playUrl: link(playUrl, origin, hidden),
      rankingUrl: link(rankingUrl, origin, hidden), top: podium(top, hidden),
    }
  })
  return { origin, lastEncounterAt, session, pot, games: unlocked }
}

async function read(origin, path, request) {
  const response = await request(new URL('/api/macomisyon/' + path, origin), {
    redirect: 'error', signal: AbortSignal.timeout(1800),
  })
  check(response.ok)
  return response.json()
}

export function scoloSite(value) {
  try {
    const url = new URL(value)
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
      && url.pathname === '/' && !url.search && !url.hash) return url.origin
  } catch { /* Missing or invalid configuration. */ }
  return null
}

async function legacyData(origin, start, request) {
  const since = instant(start || campaignOpening)
  const { encounters } = await read(origin, 'encounters', request)
  check(Array.isArray(encounters))
  const now = Date.now()
  let latest = -Infinity
  const campaign = encounters.flatMap(({ weapon, occurredAt }) => {
    const time = instant(occurredAt)
    check(time <= now)
    latest = Math.max(latest, time)
    return labels.has(weapon) && time >= since ? [{ weapon, occurredAt }] : []
  })
  return { encounters: campaign, lastEncounterAt: Number.isFinite(latest) ? new Date(latest).toISOString() : null }
}

export async function fetchScoloEncounters(origin, start, request = fetch) {
  return (await legacyData(origin, start, request)).encounters
}

export async function fetchScoloHouse(origin, start, request = fetch) {
  try {
    return houseData(await read(origin, 'house', request), origin)
  } catch {
    // Older Scolo versions only publish dated uses. They give no evidence of
    // a current session, prize pool, replay links or scores.
    const { encounters, lastEncounterAt } = await legacyData(origin, start, request)
    const ids = new Set(encounters.map(entry => entry.weapon))
    const games = [...labels].filter(([id]) => ids.has(id)).map(([id, label]) => ({
      id, label, playUrl: null, rankingUrl: null, top: null,
    }))
    return { origin, lastEncounterAt, session: null, pot: null, games }
  }
}
