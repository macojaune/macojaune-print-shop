import { readStudio, studioEnabled, studioOrigin } from '../../../../utils/studio-feed.mjs'

const maxBytes = 4_000_000

// WebGL textures need a same-origin image. Only the photos of the current feed
// can be requested, never an arbitrary address.
export default defineEventHandler(async event => {
  const { studioOpen, shootareasOrigin } = useRuntimeConfig(event)
  const missing = () => createError({ statusCode: 404, statusMessage: 'Not found' })
  if (!studioEnabled(studioOpen)) throw missing()
  const { photos } = await readStudio(studioOrigin(shootareasOrigin))
  const photo = photos.find(item => item.id === getRouterParam(event, 'id'))
  if (!photo) throw missing()
  try {
    const response = await fetch(photo.image, { redirect: 'error', signal: AbortSignal.timeout(8000) })
    const type = response.headers.get('content-type') || ''
    if (!response.ok || !/^image\/(?:webp|jpeg)$/.test(type) || Number(response.headers.get('content-length')) > maxBytes) throw new Error('Invalid photo')
    const body = Buffer.from(await response.arrayBuffer())
    if (body.length > maxBytes) throw new Error('Photo too large')
    setResponseHeaders(event, { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' })
    return body
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Photo unavailable' })
  }
})
