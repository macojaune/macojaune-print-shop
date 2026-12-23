import { drawPhotos, readStudio, studioEnabled, studioOrigin } from '../../../utils/studio-feed.mjs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { studioOpen, shootareasOrigin } = useRuntimeConfig(event)
  // Closed: say nothing about what is behind the door.
  if (!studioEnabled(studioOpen)) return { open: false }
  const { photos, ...studio } = await readStudio(studioOrigin(shootareasOrigin))
  const seed = Math.floor(Math.random() * 1_000_000)
  return { ...studio, seed, total: photos.length, photos: drawPhotos(photos, seed) }
})
