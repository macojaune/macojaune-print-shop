import { readFile } from 'node:fs/promises'
import { getDepotClient } from '../server/utils/depot-client.mjs'
import { administerDepot, initializeStore, readState } from '../server/utils/macomisyon-store.mjs'

function fail(error) {
  process.exitCode = 1
  console.error(JSON.stringify({ error }))
}

async function run() {
  const [action, ...args] = process.argv.slice(2)
  const mutation = ['activate', 'configure', 'correct', 'reveal'].includes(action)
  const dryRun = args.at(-1) === '--dry-run'
  if (dryRun) args.pop()
  if (mutation ? args.length !== 1 || !args[0] || args[0].startsWith('-')
    : !['init', 'state', 'journal'].includes(action) || dryRun || args.length) {
    return fail('invalid_arguments')
  }

  let input
  if (mutation) {
    try {
      input = JSON.parse(await readFile(args[0], 'utf8'))
    } catch {
      return fail('invalid_operation_file')
    }
  }

  const client = getDepotClient()
  try {
    if (action === 'init') {
      await initializeStore(client)
      return { initialized: true }
    }
    if (action === 'state') {
      const state = await readState(client)
      if (!state.active) return state
      const { rows } = await client.execute('SELECT started_at FROM depot_q_campaign')
      return { ...state, startAt: rows[0].started_at }
    }
    if (action === 'journal') {
      const { rows } = await client.execute('SELECT source,id,type,occurred_at,received_at,mission,decision FROM depot_q_inbox ORDER BY rowid DESC LIMIT 100')
      return rows
    }
    return await administerDepot(client, action, input, { dryRun })
  } finally {
    client.close()
  }
}

try {
  const result = await run()
  if (result !== undefined) console.log(JSON.stringify(result))
} catch {
  fail('depot_operation_failed')
}
