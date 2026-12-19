import { encountersSince } from '../../../app/lib/macomisyon/scolo/model.js'

export default defineEventHandler(async () => {
  const { scoloOrigin, scoloCampaignStart } = useRuntimeConfig()
  if (!scoloOrigin) throw createError({ statusCode: 503, statusMessage: 'Scolo is not configured' })
  let feed: { encounters: { weapon: string, occurredAt: string }[] }
  try {
    feed = await $fetch<typeof feed>('/api/macomisyon/encounters', {
      baseURL: scoloOrigin, timeout: 5000, retry: 0,
    })
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Scolo unavailable' })
  }
  return { encounters: encountersSince(feed?.encounters, scoloCampaignStart) }
})
