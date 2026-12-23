import { drawPhotos, readStudio, studioEnabled, studioOrigin } from '../../../utils/studio-feed.mjs'

// The next photos of a visitor's draw. It never ends: after the last photo, a
// new shuffled round starts.
export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { studioOpen, shootareasOrigin } = useRuntimeConfig(event)
  if (!studioEnabled(studioOpen)) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const query = getQuery(event)
  const [seed, offset] = [Number(query.seed), Number(query.offset)]
  if (![seed, offset].every(value => Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid draw' })
  }
  const { photos } = await readStudio(studioOrigin(shootareasOrigin))
  return { photos: drawPhotos(photos, seed, offset) }
})
