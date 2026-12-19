import { readFile } from 'node:fs/promises'

function fail(error, statusCode) {
  process.exitCode = 1
  console.error(JSON.stringify({ error, statusCode }))
}

async function run() {
  const [action, ...args] = process.argv.slice(2)
  const dryRun = args.at(-1) === '--dry-run'
  if (dryRun) args.pop()
  if (!['state', 'journal', 'sync', 'configure'].includes(action)
    || (dryRun && !['sync', 'configure'].includes(action))
    || (action === 'configure' ? args.length !== 1 || args[0].startsWith('-') : args.length !== 0)) {
    return fail('Usage: node scripts/macomisyon-visits.mjs state | journal | sync [--dry-run] | configure operation.json [--dry-run]')
  }

  const token = process.env.MACOMISYON_ADMIN_TOKEN
  if (!token || !/^[a-zA-Z0-9._~+/-]+=*$/.test(token)) return fail('invalid_MACOMISYON_ADMIN_TOKEN')
  let url
  try {
    url = new URL(process.env.MACOMISYON_ADMIN_URL)
  } catch {
    return fail('invalid_MACOMISYON_ADMIN_URL')
  }
  const loopback = ['localhost', '[::1]'].includes(url.hostname) || /^127\.\d+\.\d+\.\d+$/.test(url.hostname)
  if (url.href !== url.origin + '/' || !(url.protocol === 'https:' || (url.protocol === 'http:' && loopback))) {
    return fail('invalid_MACOMISYON_ADMIN_URL')
  }

  const body = { action, dryRun }
  if (action === 'configure') {
    try {
      body.input = JSON.parse(await readFile(args[0], 'utf8'))
    } catch {
      return fail('invalid_operation_file')
    }
    if (!body.input || typeof body.input !== 'object' || Array.isArray(body.input)) return fail('invalid_operation_file')
  }

  const response = await fetch(new URL('/api/macomisyon/admin/visits', url), {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) return fail('admin_request_failed', response.status)
  const output = JSON.stringify(await response.json())
  if (output.includes(token)) return fail('unsafe_admin_response')
  console.log(output)
}

// Neither fetch errors nor server error bodies are safe to print verbatim.
await run().catch(() => fail('admin_unavailable'))
