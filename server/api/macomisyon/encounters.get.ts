export default defineEventHandler(async () => {
  const { scoloOrigin } = useRuntimeConfig()
  if (!scoloOrigin) throw createError({ statusCode: 503, statusMessage: 'Scolo is not configured' })
  try {
    return await $fetch<{ encounters: { weapon: string, occurredAt: string }[] }>('/api/macomisyon/encounters', {
      baseURL: scoloOrigin, timeout: 5000, retry: 0,
    })
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Scolo unavailable' })
  }
})
