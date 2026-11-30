import { readFile } from 'node:fs/promises'
import { getDepotClient } from '../server/utils/depot-client.mjs'
import { administerDepot, initializeStore, readState } from '../server/utils/macomisyon-store.mjs'

const [action, file] = process.argv.slice(2)
const client = getDepotClient()
try {
  if (action === 'init') {
    await initializeStore(client)
  } else if (action === 'state') {
    console.log(JSON.stringify(await readState(client)))
  } else if (action === 'journal') {
    const { rows } = await client.execute('SELECT source,id,type,occurred_at,received_at,mission,decision FROM depot_q_inbox ORDER BY rowid DESC LIMIT 100')
    console.log(JSON.stringify(rows))
  } else if (file && ['activate', 'configure', 'correct', 'reveal'].includes(action)) {
    const input = JSON.parse(await readFile(file, 'utf8'))
    console.log(JSON.stringify(await administerDepot(client, action, input)))
  } else {
    throw new Error('Usage: node scripts/macomisyon-depot.mjs init|state|journal|activate|configure|correct|reveal [operation.json]')
  }
} finally {
  client.close()
}
