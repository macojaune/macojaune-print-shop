import { fetchScoloEncounters, scoloSite } from '../../utils/scolo-feed.mjs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { scoloOrigin, scoloCampaignStart } = useRuntimeConfig()
  const origin = scoloSite(scoloOrigin)
  if (!origin) throw createError({ statusCode: 503, statusMessage: 'Scolo is not configured' })
  try {
    return { encounters: await fetchScoloEncounters(origin, scoloCampaignStart) }
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Scolo unavailable' })
  }
})
