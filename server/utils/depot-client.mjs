import { createClient } from '@libsql/client'

import { initializeStore } from './macomisyon-store.mjs'

let client
let ready
export function getDepotClient() {
  const url = process.env.MACOMISYON_DB_URL
  if (!url) throw new Error('MACOMISYON_DB_URL is required')
  return client ??= createClient({ url, authToken: process.env.MACOMISYON_DB_AUTH_TOKEN })
}

export function getReadyDepotClient() {
  const database = getDepotClient()
  return ready ??= initializeStore(database).then(() => database).catch(error => {
    ready = undefined
    throw error
  })
}
