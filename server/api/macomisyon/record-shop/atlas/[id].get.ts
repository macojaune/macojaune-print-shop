import { readRecordShop, recordShopEnabled } from '../../../../utils/record-shop-feed.mjs'

export default defineEventHandler(async event => {
  const { recordShopOpen, stayconnectOrigin } = useRuntimeConfig(event)
  const image = recordShopEnabled(recordShopOpen) && readRecordShop.atlas(stayconnectOrigin, getRouterParam(event, 'id'))
  if (!image) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  try {
    const body = await image
    setResponseHeaders(event, {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    })
    return body
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Atlas unavailable' })
  }
})
