import { createHash } from 'node:crypto'
import { MAX_EVENT_BYTES } from '../../../lib/business-events/envelope'
import { acceptsQuilivreouEvent } from '../../../lib/business-events/quilivreou'
import { EventVerificationError, verifyBusinessEventRequest } from '../../../lib/business-events/signing'
import { getReadyDepotClient } from '../../../utils/depot-client.mjs'
import { acceptEvent } from '../../../utils/macomisyon-store.mjs'

export default defineEventHandler(async request => {
  const source = getRouterParam(request, 'source')
  if (source !== 'quilivreou') throw createError({ statusCode: 404 })
  const secret = process.env.MACOMISYON_QUILIVREOU_SECRET
  if (!secret || Buffer.byteLength(secret) < 32 || Buffer.byteLength(secret) > 4096 || !process.env.MACOMISYON_DB_URL) {
    throw createError({ statusCode: 503, statusMessage: 'Receiver not configured' })
  }
  if (getHeader(request, 'content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw createError({ statusCode: 415 })
  if (Number(getHeader(request, 'content-length')) > MAX_EVENT_BYTES) throw createError({ statusCode: 413 })

  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of request.node.req.iterator({ destroyOnReturn: false })) {
    length += chunk.length
    if (length > MAX_EVENT_BYTES) throw createError({ statusCode: 413 })
    chunks.push(chunk)
  }
  const body = Buffer.concat(chunks, length)
  let event
  try {
    event = verifyBusinessEventRequest({ body, headers: { get: name => getHeader(request, name) ?? null }, secret })
  } catch (error) {
    throw createError({ statusCode: error instanceof EventVerificationError && error.code !== 'idempotency_key_mismatch' ? 401 : 400 })
  }
  if (!acceptsQuilivreouEvent(event)) throw createError({ statusCode: 400, statusMessage: 'Unsupported event' })
  try {
    return await acceptEvent(await getReadyDepotClient(), event, createHash('sha256').update(body).digest('hex'))
  } catch (error) {
    if ((error as { code?: string }).code === 'EVENT_CONFLICT') throw createError({ statusCode: 409 })
    throw createError({ statusCode: 503, statusMessage: 'Receiver unavailable' })
  }
})
