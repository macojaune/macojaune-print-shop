import { readRecordShop, recordShopEnabled } from '../../../../utils/record-shop-feed.mjs'

export default defineEventHandler(async event => {
  const { recordShopOpen, stayconnectOrigin } = useRuntimeConfig(event)
  const missing = () => createError({ statusCode: 404, statusMessage: 'Not found' })
  if (!recordShopEnabled(recordShopOpen)) throw missing()
  const { cover } = await readRecordShop(stayconnectOrigin)
  const image = cover(getRouterParam(event, 'id'))
  if (!image) throw missing()
  try {
    const body = await image
    setResponseHeaders(event, {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    })
    return body
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Cover unavailable' })
  }
})
