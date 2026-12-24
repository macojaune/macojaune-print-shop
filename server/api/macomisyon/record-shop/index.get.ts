import { readRecordShop, recordShopEnabled } from '../../../utils/record-shop-feed.mjs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { recordShopOpen, stayconnectOrigin } = useRuntimeConfig(event)
  const open = recordShopEnabled(recordShopOpen)
  // The map and the list only need the state of the door.
  if (!open || getQuery(event).door === '1') return { open }
  return (await readRecordShop(stayconnectOrigin)).feed
})
