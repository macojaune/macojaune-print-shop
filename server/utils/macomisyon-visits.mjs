import { isDeepStrictEqual } from 'node:util'
import { writeStore } from './macomisyon-store.mjs'
import { fetchCampaignStats, macojauneWebsiteId, UmamiError, validVisitSource } from './umami-visits.mjs'

const cacheMs = 60_000
const pending = new WeakMap()
const timestamp = "strftime('%Y-%m-%dT%H:%M:%fZ','now')"

export function visitSettings(input) {
  const { id, reason, place, websiteId = macojauneWebsiteId, hostname, campaign, paths, startAt, ...extra } = input ?? {}
  if (Object.keys(extra).length || !validVisitSource({ websiteId, campaign, paths })
    || typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)
    || typeof reason !== 'string' || !reason.trim() || reason.length > 300
    || place !== 'bank'
    || typeof hostname !== 'string' || !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(hostname) || hostname.length > 253
    || typeof startAt !== 'string' || !Number.isFinite(Date.parse(startAt))
    || new Date(startAt).toISOString() !== startAt.replace(/(\d\d:\d\d:\d\d)Z$/, '$1.000Z')) {
    throw Object.assign(new Error('Invalid campaign'), { statusCode: 400 })
  }
  return { websiteId, hostname, ...(campaign ? { campaign } : {}), paths: [...paths].sort(), startAt: new Date(startAt).toISOString() }
}

function storedSettings(encoded) {
  // Campaigns recorded before website selection always queried Macojaune.
  return { websiteId: macojauneWebsiteId, ...JSON.parse(encoded) }
}

export async function configureVisits(client, actor, input, dryRun) {
  const settings = visitSettings(input)
  const { id, reason, place } = input
  const configure = async tx => {
    const prior = (await tx.execute({ sql: 'SELECT * FROM visit_campaigns WHERE id=?', args: [id] })).rows[0]
    if (prior && (prior.actor !== actor || prior.reason !== reason || prior.place !== place
      || !isDeepStrictEqual(storedSettings(prior.settings), settings))) {
      throw Object.assign(new Error('Campaign identifier already used'), { statusCode: 409 })
    }
    if (!prior && !dryRun) {
      await tx.execute({
        sql: `INSERT INTO visit_campaigns(id,actor,reason,place,settings,created_at) VALUES(?,?,?,?,?,${timestamp})`,
        args: [id, actor, reason, place, JSON.stringify(settings)],
      })
    }
    return { dryRun, duplicate: !!prior, id, place, ...settings }
  }
  return dryRun ? configure(client) : writeStore(client, configure)
}

export async function visitCampaign(client, place = 'bank') {
  const result = await client.execute({
    sql: 'SELECT * FROM visit_campaigns WHERE place = ? ORDER BY rowid DESC LIMIT 1', args: [place],
  })
  const row = result.rows[0]
  return row ? { ...row, settings: storedSettings(row.settings) } : null
}

export async function visitJournal(client) {
  const { rows } = await client.execute(`SELECT campaign,actor,until_ms,recorded_at,decision,metrics,failure
    FROM visit_journal ORDER BY rowid DESC LIMIT 100`)
  return rows.map(row => ({ ...row, metrics: JSON.parse(row.metrics) }))
}

export function visitProgress(row) {
  const ready = row?.decision === 'projected' || row?.decision === 'unchanged'
  return { active: true, status: ready ? 'ready' : 'unavailable', curiosity: row?.visitors ?? null }
}

async function project(client, campaign, { actor, token, dryRun, request, now }) {
  // The network call is outside the write transaction shared with the depot.
  let metrics = null, failure = null
  try {
    metrics = await fetchCampaignStats(campaign.settings, now, token, request)
  } catch (error) {
    // Only our fixed error codes may reach the private journal.
    failure = error instanceof UmamiError ? error.message : 'unavailable'
  }
  if (dryRun) return { dryRun, metrics, decision: metrics ? 'preview' : 'unavailable' }
  return writeStore(client, async tx => {
    const current = await visitCampaign(tx, campaign.place)
    const superseded = current.id !== campaign.id || (current.checked_at !== null && current.checked_at >= now)
    const decision = superseded ? 'superseded'
      : !metrics ? 'unavailable'
        : metrics.visitors === current.visitors && metrics.pageviews === current.pageviews ? 'unchanged' : 'projected'
    await tx.execute({
      sql: `INSERT INTO visit_journal(campaign,actor,until_ms,recorded_at,decision,metrics,failure)
            VALUES(?,?,?,${timestamp},?,?,?) ON CONFLICT(campaign,until_ms) DO NOTHING`,
      args: [campaign.id, actor, now, decision, metrics ? JSON.stringify(metrics) : null, failure],
    })
    if (!superseded) {
      // Absolute snapshot since publication, never an increment. A failed
      // refresh advances the retry deadline but leaves the last success intact.
      await tx.execute({
        sql: `UPDATE visit_campaigns SET checked_at=?,decision=?,synced_at=coalesce(?,synced_at),
          visitors=coalesce(?,visitors),pageviews=coalesce(?,pageviews) WHERE id=?`,
        args: [now, decision, metrics ? now : null, metrics?.visitors ?? null, metrics?.pageviews ?? null, campaign.id],
      })
    }
    return { decision, metrics, campaign: await visitCampaign(tx, campaign.place) }
  })
}

export async function syncVisits(client, {
  actor = 'automatic', token = process.env.MACOMISYON_UMAMI_TOKEN, dryRun = false,
  force = false, request, now = Date.now(),
} = {}) {
  const campaign = await visitCampaign(client)
  if (!campaign) return { decision: 'unconfigured', campaign }
  if (now < Date.parse(campaign.settings.startAt)) return { decision: 'scheduled', campaign }
  if (!force && !dryRun) {
    if (campaign.checked_at !== null && now - campaign.checked_at < cacheMs) return { decision: 'cached', campaign }
    const running = pending.get(client)
    if (running?.id === campaign.id) return running.promise
  }
  const promise = project(client, campaign, { actor, token, dryRun, request, now })
  if (force || dryRun) return promise
  pending.set(client, { id: campaign.id, promise })
  try {
    return await promise
  } finally {
    if (pending.get(client)?.promise === promise) pending.delete(client)
  }
}
