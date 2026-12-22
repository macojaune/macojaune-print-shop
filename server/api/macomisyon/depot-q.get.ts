import { getReadyDepotClient } from '../../utils/depot-client.mjs'
import { readState } from '../../utils/macomisyon-store.mjs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!process.env.MACOMISYON_DB_URL) return { active: false }
  try {
    return await readState(await getReadyDepotClient())
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Depot state unavailable' })
  }
})
