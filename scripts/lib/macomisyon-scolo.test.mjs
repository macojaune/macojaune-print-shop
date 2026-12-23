import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchScoloEncounters, fetchScoloHouse, scoloSite } from '../../server/utils/scolo-feed.mjs'

// Simulated Scolo responses. No accounts, scores or real upstream requests.
const origin = 'https://scolo.example.test'
const start = '2026-10-28T00:00:00-04:00'
const lastEncounterAt = '2026-11-30T20:01:00.000Z'
const session = { startedAt: lastEncounterAt, status: 'open', participants: 8 }
const top = [
  { rank: 1, name: 'Test A', score: '00:23.1' },
  { rank: 2, name: 'Test B', score: '00:20.8' },
  { rank: 3, name: 'Test C', score: '00:17.2' },
]
const sandale = { id: 'sandale', playUrl: '/?jeu=sandale', rankingUrl: origin + '/?classement=sandale', top }
const house = { lastEncounterAt, session, pot: 42, games: [sandale] }
const encounters = [
  { weapon: 'sandale', occurredAt: lastEncounterAt },
  { weapon: 'digrain', occurredAt: '2025-11-30T10:00:00Z' },
  { weapon: 'coutelas', occurredAt: '2026-10-28T04:00:00Z', internalId: 'private' },
  { weapon: 'sandale', occurredAt: '2026-11-30T10:00:00Z' },
]
const simulated = data => async () => Response.json(data)

test('simulated house exposes only public fields and games actually unlocked by Scolo', async () => {
  const data = await fetchScoloHouse(origin, start, async (url, options) => {
    assert.equal(url.href, origin + '/api/macomisyon/house')
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal)
    return Response.json({
      ...house, nextGame: 'digrain', session: { ...session, private: true },
      games: [{ ...sandale, label: 'ignored', top: top.map(row => ({ ...row, userId: 123 })) }],
    })
  })
  assert.deepEqual(data, { origin, ...house, games: [{ ...sandale, label: 'Sandale', playUrl: origin + sandale.playUrl }] })
  const empty = { lastEncounterAt: null, session: null, pot: null, games: [] }
  assert.deepEqual(await fetchScoloHouse(origin, start, simulated(empty)), { ...empty, origin })
  const closed = { ...empty, session: { ...session, startedAt: null, status: 'closed', participants: 0 }, pot: 0 }
  assert.deepEqual(await fetchScoloHouse(origin, start, simulated(closed)), { ...closed, origin })
})

test('simulated missing or unreachable house falls back to dated campaign uses, without invented values', async () => {
  for (const fail of [() => new Response(null, { status: 404 }), () => { throw new Error('timeout') }]) {
    const calls = []
    const data = await fetchScoloHouse(origin, start, async url => {
      calls.push(url.href)
      return calls.length === 1 ? fail() : Response.json({ encounters })
    })
    assert.deepEqual(calls, [origin + '/api/macomisyon/house', origin + '/api/macomisyon/encounters'])
    assert.deepEqual(data, {
      origin, lastEncounterAt, session: null, pot: null, games: [
        { id: 'sandale', label: 'Sandale', playUrl: null, rankingUrl: null, top: null },
        { id: 'coutelas', label: 'Coutelas', playUrl: null, rankingUrl: null, top: null },
      ],
    })
  }
  const legacy = await fetchScoloEncounters(origin, start, simulated({ encounters }))
  assert.doesNotMatch(JSON.stringify(legacy), /digrain|private/i)
  const none = await fetchScoloHouse(origin, start, simulated({ encounters: [] }))
  assert.deepEqual(none, { origin, lastEncounterAt: null, session: null, pot: null, games: [] })
  const prior = simulated({ encounters: [encounters[1]] })
  assert.deepEqual(await fetchScoloEncounters(origin, '', prior), [])
  assert.deepEqual(await fetchScoloHouse(origin, '', prior), {
    origin, lastEncounterAt: '2025-11-30T10:00:00.000Z', session: null, pot: null, games: [],
  })
  const other = { weapon: 'other', occurredAt: '2026-12-01T04:30:00.000Z' }
  const latest = await fetchScoloHouse(origin, start, simulated({ encounters: [...encounters, other] }))
  assert.equal(latest.lastEncounterAt, other.occurredAt)
  assert.equal(latest.games.length, 2)
})

test('simulated leaderboard and links never disclose the locked game before the provider unlocks it', async () => {
  const row = { ...top[0], name: 'Team DIGRAIN' }
  const game = { ...sandale, top: [row] }
  const data = await fetchScoloHouse(origin, start, simulated({ ...house, games: [game] }))
  assert.doesNotMatch(JSON.stringify(data), /digrain/i)
  const next = { id: 'digrain', playUrl: '/?jeu=digrain', rankingUrl: '/?classement=digrain', top: [] }
  const released = await fetchScoloHouse(origin, start, simulated({ ...house, games: [game, next] }))
  assert.deepEqual(released.games[0].top, [row])
  assert.equal(released.games[1].label, 'Digrain')
})

test('invalid simulated house records cannot be used when the legacy feed is also unavailable', async () => {
  for (const invalid of [
    { pot: -5 }, { pot: '12' }, { lastEncounterAt: '2025-02-31T02:12:34Z' },
    { session: { ...session, status: 'draft' } }, { session: { ...session, participants: null } },
    { games: [sandale, sandale] }, { games: [{ ...sandale, id: 'unknown' }] },
    { games: [{ ...sandale, top: [{ ...top[0], score: null }] }] },
    { games: [{ ...sandale, top: [top[1]] }] }, { games: [{ ...sandale, top: [...top, top[2]] }] },
    ...['//other.test', 'https://scolo.example.test.evil.test', 'http://scolo.example.test/',
      'https://user:pass@scolo.example.test/', 'javascript:alert(1)', '/?jeu=Dig%72ain', ''].flatMap(url => [
      { games: [{ ...sandale, playUrl: url }] }, { games: [{ ...sandale, rankingUrl: url }] },
    ]),
  ]) {
    await assert.rejects(fetchScoloHouse(origin, start, simulated({ ...house, ...invalid })))
  }
  await assert.rejects(fetchScoloHouse(origin, start, simulated({ encounters: [{ weapon: 'sandale', occurredAt: null }] })))
  await assert.rejects(fetchScoloEncounters(origin, 'invalid', simulated({ encounters })))
})

test('only an HTTP(S) origin is accepted for Scolo', () => {
  assert.equal(scoloSite(origin + '/'), origin)
  assert.equal(scoloSite('http://127.0.0.1:3100'), 'http://127.0.0.1:3100')
  for (const value of ['', undefined, 'file:///local', 'https://api:token@test.invalid',
    origin + '/api', origin + '?secret', origin + '#anchor']) assert.equal(scoloSite(value), null)
})
