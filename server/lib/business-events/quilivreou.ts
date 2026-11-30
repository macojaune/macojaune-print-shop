import type { BusinessEventV1 } from './envelope'

const user = /^qlo:user:[1-9][0-9]{0,15}$/
const shop = /^qlo:shop:[1-9][0-9]{0,15}$/
const review = /^qlo:review:[1-9][0-9]{0,15}$/
const territories = ['guadeloupe', 'martinique', 'guyane', 'reunion', 'mayotte', 'nouvelle-caledonie', 'polynesie']

const fields = new Map([
  ['user.registered', ['territory']],
  ['shop.created', ['deliveryStatus', 'territoryCount', 'hasInitialReview']],
  ['review.created', ['deliveryStatus', 'territory', 'shopId']],
  ['review.updated', ['deliveryStatus', 'territory', 'shopId']],
])

export function acceptsQuilivreouEvent(event: BusinessEventV1) {
  const allowed = fields.get(event.type)
  if (event.source !== 'quilivreou' || !allowed || !user.test(event.actorId)) return false
  if (event.type === 'user.registered' && event.actorId !== event.subjectId) return false
  if (event.type === 'shop.created' && !shop.test(event.subjectId)) return false
  if (event.type.startsWith('review.') && !review.test(event.subjectId)) return false
  const data = event.data
  return Object.keys(data).every(key => allowed.includes(key))
    && (data.territory === undefined || territories.includes(String(data.territory)))
    && (data.deliveryStatus === undefined || ['ships', 'does_not_ship'].includes(String(data.deliveryStatus)))
    && (data.shopId === undefined || shop.test(String(data.shopId)))
    && (data.territoryCount === undefined || (typeof data.territoryCount === 'number' && Number.isInteger(data.territoryCount) && data.territoryCount >= 1 && data.territoryCount <= territories.length))
    && (data.hasInitialReview === undefined || typeof data.hasInitialReview === 'boolean')
}
