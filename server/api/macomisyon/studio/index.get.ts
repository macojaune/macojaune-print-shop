import { readStudio, studioEnabled, studioOrigin } from '../../../utils/studio-feed.mjs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { studioOpen, shootareasOrigin } = useRuntimeConfig(event)
  // Closed: say nothing about what is behind the door.
  if (!studioEnabled(studioOpen)) return { open: false }
  return await readStudio(studioOrigin(shootareasOrigin))
})
