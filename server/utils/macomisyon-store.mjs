import { setTimeout as wait } from 'node:timers/promises'
import { depotGoals, depotRequires } from '../../app/lib/macomisyon/depot/campaign.mjs'

const missions = Object.keys(depotGoals)
const qloTypes = new Map([
  ['user.registered', 'inscrits'],
  ['shop.created', 'boutiques'],
  ['review.created', 'retours'],
])

// Activation and receipts share one database clock and one serial write order.
const nowSql = "strftime('%Y-%m-%dT%H:%M:%fZ','now')"
const schema = [
  `CREATE TABLE IF NOT EXISTS visit_campaigns (
    id TEXT PRIMARY KEY, actor TEXT NOT NULL, reason TEXT NOT NULL,
    place TEXT NOT NULL, settings TEXT NOT NULL, created_at TEXT NOT NULL,
    checked_at INTEGER, synced_at INTEGER, visitors INTEGER, pageviews INTEGER,
    decision TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS visit_journal (
    campaign TEXT NOT NULL REFERENCES visit_campaigns(id), actor TEXT NOT NULL,
    until_ms INTEGER NOT NULL, recorded_at TEXT NOT NULL, decision TEXT NOT NULL,
    metrics TEXT, failure TEXT, PRIMARY KEY(campaign, until_ms)
  )`,
  `CREATE TABLE IF NOT EXISTS depot_q_campaign (
    id INTEGER PRIMARY KEY CHECK(id = 1), started_at TEXT NOT NULL,
    repaired_at TEXT, revealed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS depot_q_missions (
    id TEXT PRIMARY KEY CHECK(id IN ('inscrits', 'boutiques', 'retours')),
    baseline INTEGER NOT NULL CHECK(baseline >= 0),
    goal INTEGER NOT NULL CHECK(goal > 0), requires TEXT,
    count INTEGER NOT NULL DEFAULT 0 CHECK(count BETWEEN 0 AND 9007199254740991),
    completed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS depot_q_inbox (
    source TEXT NOT NULL, id TEXT NOT NULL, body_hash TEXT NOT NULL,
    type TEXT NOT NULL, occurred_at TEXT NOT NULL, received_at TEXT NOT NULL,
    mission TEXT, decision TEXT NOT NULL, PRIMARY KEY(source, id)
  )`,
  `CREATE TABLE IF NOT EXISTS depot_q_operations (
    id TEXT PRIMARY KEY, action TEXT NOT NULL, actor TEXT NOT NULL,
    reason TEXT NOT NULL, parameters TEXT NOT NULL, created_at TEXT NOT NULL
  )`,
]

export async function initializeStore(client) {
  if (client.protocol === 'file') await client.execute('PRAGMA journal_mode=WAL')
  await client.batch(schema, 'write')
}

export async function writeStore(client, fn, { dryRun = false } = {}) {
  // A mounted SQLite volume can report transient contention at BEGIN or COMMIT.
  // Closing an uncommitted transaction rolls it back before retrying.
  for (let attempt = 0; ; attempt++) {
    let tx
    try {
      tx = await client.transaction('write')
      const result = await fn(tx)
      if (dryRun) await tx.rollback()
      else await tx.commit()
      return result
    } catch (error) {
      if (error.code !== 'SQLITE_BUSY' || attempt >= 12) throw error
    } finally {
      tx?.close()
    }
    await wait(Math.min(100, 5 * (attempt + 1)) + Math.random() * 15)
  }
}

async function resolveThresholds(tx) {
  // Keep unlocked milestones durable across later catalogue corrections. A
  // locked mission can already have enough contributions when its parent opens.
  await tx.execute(`WITH RECURSIVE eligible(id) AS (
    SELECT id FROM depot_q_missions
      WHERE completed_at IS NOT NULL OR (count >= goal AND requires IS NULL)
    UNION
    SELECT m.id FROM depot_q_missions m JOIN eligible e ON m.requires = e.id
      WHERE m.count >= m.goal
  )
  UPDATE depot_q_missions SET completed_at = ${nowSql}
    WHERE completed_at IS NULL AND id IN (SELECT id FROM eligible)`)
  await tx.execute(`UPDATE depot_q_campaign SET repaired_at = ${nowSql}
    WHERE repaired_at IS NULL
      AND (SELECT COUNT(*) FROM depot_q_missions WHERE completed_at IS NOT NULL) = 3`)
}

export async function acceptEvent(client, event, hash) {
  return writeStore(client, async tx => {
    const { id, source, type, occurredAt } = event
    const prior = (await tx.execute({
      sql: 'SELECT body_hash, mission FROM depot_q_inbox WHERE source = ? AND id = ?',
      args: [source, id],
    })).rows[0]
    if (prior) {
      if (prior.body_hash !== hash) {
        throw Object.assign(new Error('Event identifier already has different content'), { code: 'EVENT_CONFLICT' })
      }
      return { duplicate: true, projected: prior.mission !== null }
    }

    const campaign = (await tx.execute(`SELECT started_at, ${nowSql} AS received_at FROM depot_q_campaign`)).rows[0]
    const mappedMission = source === 'quilivreou' ? qloTypes.get(type) : null
    let decision = 'projected'
    if (!mappedMission) decision = 'journal_only'
    else if (!campaign) decision = 'inactive'
    else if (occurredAt < campaign.started_at) decision = 'before_activation'
    // A sender clock ahead of ours must not unlock a scheduled campaign early.
    // Leave the identifier available for the sender's retry after launch.
    else if (campaign.received_at < campaign.started_at) throw new Error('Campaign not started')
    const mission = decision === 'projected' ? mappedMission : null

    await tx.execute({
      sql: `INSERT INTO depot_q_inbox(source,id,body_hash,type,occurred_at,received_at,mission,decision)
            VALUES(?,?,?,?,?,${nowSql},?,?)`,
      args: [source, id, hash, type, occurredAt, mission, decision],
    })
    if (mission) {
      await tx.execute({ sql: 'UPDATE depot_q_missions SET count = count + 1 WHERE id = ?', args: [mission] })
      await resolveThresholds(tx)
    }
    return { duplicate: false, projected: mission !== null }
  })
}

export async function readState(client) {
  const { rows } = await client.execute(`SELECT c.repaired_at,c.revealed_at,m.*
    FROM depot_q_campaign c CROSS JOIN depot_q_missions m ORDER BY m.rowid`)
  if (!rows.length) return { active: false }
  const values = key => Object.fromEntries(rows.map(row => [row.id, row[key]]))
  return {
    active: true, counts: values('count'), goals: values('goal'), requires: values('requires'),
    completed: rows.filter(row => row.completed_at !== null).map(row => row.id),
    repaired: rows[0].repaired_at !== null, revealed: rows[0].revealed_at !== null,
  }
}

function integer(value, min, label) {
  if (!Number.isSafeInteger(value) || value < min) throw new Error(`Invalid ${label}`)
  return value
}

function missionMap(input, validate) {
  if (!input || Object.keys(input).length !== missions.length) throw new Error('Expected three mission settings')
  return Object.fromEntries(missions.map(id => [id, validate(input[id], id)]))
}

function rules(input) {
  const goals = missionMap(input.goals, value => integer(value, 1, 'goal'))
  const requires = missionMap(input.requires, value => {
    if (value !== null && !missions.includes(value)) throw new Error('Unknown dependency')
    return value
  })
  for (const id of missions) {
    const seen = new Set()
    for (let parent = id; parent !== null; parent = requires[parent]) {
      if (seen.has(parent)) throw new Error('Cyclic mission dependency')
      seen.add(parent)
    }
  }
  return { goals, requires }
}

function campaignStart(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)
    || !Number.isFinite(Date.parse(value))
    || new Date(value).toISOString() !== value.replace(/(\d\d:\d\d:\d\d)Z$/, '$1.000Z')) {
    throw new Error('Invalid campaign startAt')
  }
  return new Date(value).toISOString()
}

function officeInput(action, input) {
  for (const key of ['id', 'actor', 'reason']) {
    if (typeof input[key] !== 'string' || !input[key].trim() || input[key].length > 300) {
      throw new Error(`Missing or invalid operation ${key}`)
    }
  }
  if (action === 'activate') {
    if (Object.keys(input).some(key => !['id', 'actor', 'reason', 'goals', 'requires', 'baseline', 'startAt'].includes(key))) {
      throw new Error('Unknown activation setting')
    }
    return {
      ...(input.goals === undefined && input.requires === undefined
        ? { goals: depotGoals, requires: depotRequires } : rules(input)),
      baseline: missionMap(input.baseline, value => integer(value, 0, 'baseline')),
      ...(input.startAt === undefined ? {} : { startAt: campaignStart(input.startAt) }),
    }
  }
  if (input.startAt !== undefined) throw new Error('Campaign startAt is immutable')
  if (action === 'configure') return rules(input)
  if (action === 'correct') {
    if (!missions.includes(input.mission) || !input.delta) throw new Error('Invalid correction')
    return { mission: input.mission, delta: integer(input.delta, Number.MIN_SAFE_INTEGER, 'delta') }
  }
  if (action === 'reveal') return {}
  throw new Error('Unknown operation')
}

// This operator API is only called from a CLI using the dedicated DB credentials.
export async function administerDepot(client, action, input, { dryRun = false } = {}) {
  const parameters = officeInput(action, input)
  const encoded = JSON.stringify(parameters)
  const report = async (tx, duplicate) => dryRun ? { dryRun, duplicate, state: await readState(tx) } : { duplicate }
  return writeStore(client, async tx => {
    const prior = (await tx.execute({ sql: 'SELECT * FROM depot_q_operations WHERE id = ?', args: [input.id] })).rows[0]
    if (prior) {
      if (prior.action !== action || prior.actor !== input.actor || prior.reason !== input.reason || prior.parameters !== encoded) {
        throw new Error('Operation identifier already used')
      }
      return report(tx, true)
    }
    const campaign = (await tx.execute('SELECT * FROM depot_q_campaign')).rows[0]
    if (action === 'activate') {
      if (campaign) throw new Error('Campaign already activated')
      await tx.execute({
        sql: `INSERT INTO depot_q_campaign(id, started_at) VALUES (1, COALESCE(?, ${nowSql}))`,
        args: [parameters.startAt ?? null],
      })
      for (const id of missions) {
        await tx.execute({
          sql: 'INSERT INTO depot_q_missions(id,baseline,goal,requires) VALUES(?,?,?,?)',
          args: [id, parameters.baseline[id], parameters.goals[id], parameters.requires[id]],
        })
      }
    } else {
      if (!campaign) throw new Error('Campaign inactive')
      if (action === 'configure') {
        for (const id of missions) {
          await tx.execute({ sql: 'UPDATE depot_q_missions SET goal=?,requires=? WHERE id=?',
            args: [parameters.goals[id], parameters.requires[id], id] })
        }
      } else if (action === 'correct') {
        await tx.execute({ sql: 'UPDATE depot_q_missions SET count=count+? WHERE id=?', args: [parameters.delta, parameters.mission] })
      } else {
        if (!campaign.repaired_at) throw new Error('Depot not repaired')
        await tx.execute(`UPDATE depot_q_campaign SET revealed_at=COALESCE(revealed_at,${nowSql})`)
      }
      await resolveThresholds(tx)
    }
    await tx.execute({
      sql: `INSERT INTO depot_q_operations(id,action,actor,reason,parameters,created_at) VALUES(?,?,?,?,?,${nowSql})`,
      args: [input.id, action, input.actor, input.reason, encoded],
    })
    return report(tx, false)
  }, { dryRun })
}
