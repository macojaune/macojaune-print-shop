import { getReadyDepotClient } from '../../../utils/depot-client.mjs'
import { administerVisits, visitsActor } from '../../../utils/visits-admin.mjs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const actor = visitsActor(getHeader(event, 'authorization'), process.env.MACOMISYON_ADMIN_TOKEN_HASHES)
  if (!actor) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  const body = await readBody(event)
  try {
    return await administerVisits(await getReadyDepotClient(), actor, body, process.env)
  } catch (error) {
    const code = (error as { statusCode?: number }).statusCode
    throw createError({ statusCode: code === 400 || code === 409 ? code : 503, statusMessage: 'Visit operation failed' })
  }
})
