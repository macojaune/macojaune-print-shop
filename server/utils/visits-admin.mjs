import { createHash, timingSafeEqual } from 'node:crypto'
import { configureVisits, syncVisits, visitCampaign, visitJournal } from './macomisyon-visits.mjs'

export function visitsActor(header, hashes) {
  const match = /^Bearer ([a-zA-Z0-9._~+/-]+=*)$/.exec(header || '')
  if (!match || !hashes) return null
  let credentials
  try { credentials = JSON.parse(hashes) } catch { return null }
  if (!credentials || typeof credentials !== 'object' || Array.isArray(credentials)) return null
  const digest = createHash('sha256').update(match[1]).digest()
  for (const [actor, hash] of Object.entries(credentials)) {
    if (actor !== 'automatic' && /^[a-zA-Z0-9_-]{1,80}$/.test(actor)
      && typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash)
      && timingSafeEqual(Buffer.from(hash, 'hex'), digest)) return actor
  }
  return null
}

export async function administerVisits(client, actor, body, env) {
  const { action, dryRun, input } = body ?? {}
  if (!actor || !body || typeof dryRun !== 'boolean'
    || Object.keys(body).length !== (action === 'configure' ? 3 : 2)
    || !['state', 'journal', 'sync', 'configure'].includes(action)
    || (dryRun && !['configure', 'sync'].includes(action))) {
    throw Object.assign(new Error('Invalid operation'), { statusCode: 400 })
  }
  const enabled = env.MACOMISYON_VISITS_ENABLED === 'true'
  if (action === 'state') {
    return { enabled, credentialsConfigured: !!env.MACOMISYON_UMAMI_TOKEN, campaign: await visitCampaign(client) }
  }
  if (action === 'journal') return visitJournal(client)
  if (action === 'configure') return configureVisits(client, actor, input, dryRun)
  if (!enabled) throw Object.assign(new Error('Visits disabled'), { statusCode: 409 })
  const result = await syncVisits(client, { actor, token: env.MACOMISYON_UMAMI_TOKEN, force: true, dryRun })
  if (result.decision === 'unavailable') throw Object.assign(new Error('Unavailable'), { statusCode: 503 })
  if (['scheduled', 'unconfigured', 'superseded'].includes(result.decision)) {
    throw Object.assign(new Error('Campaign not ready'), { statusCode: 409 })
  }
  return result
}
