import { getReadyDepotClient } from '../../utils/depot-client.mjs'
import { syncVisits, visitProgress } from '../../utils/macomisyon-visits.mjs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (process.env.MACOMISYON_VISITS_ENABLED !== 'true') {
    return { active: false, status: 'disabled', curiosity: null }
  }
  try {
    const { campaign } = await syncVisits(await getReadyDepotClient())
    return visitProgress(campaign)
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Bank state unavailable' })
  }
})
