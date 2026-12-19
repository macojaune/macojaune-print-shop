// The same public website id as the existing tracker in layouts/default.vue and links.vue.
// Only this fixed HTTPS origin may receive the server's read-only bearer token.
const statsUrl = 'https://analytics.macojaune.com/api/websites/0b0e019d-fed5-4e0d-aa0b-01c8811b7a53/stats'

export class UmamiError extends Error {}

export async function fetchCampaignStats(settings, endAt, token, request = fetch) {
  if (!token) throw new UmamiError('missing_token')
  const { paths, hostname, campaign, startAt } = settings
  const signal = AbortSignal.timeout(4500)
  async function stats(path) {
    const url = new URL(statsUrl)
    url.search = new URLSearchParams({
      startAt: String(Date.parse(startAt)), endAt: String(endAt),
      hostname: 'eq.' + hostname, query: 'eq.utm_campaign=' + campaign,
      eventType: '1', ...(path ? { path: 'eq.' + path } : {}),
    })
    const response = await request(url, {
      headers: { Authorization: 'Bearer ' + token }, redirect: 'error', signal,
    })
    if (!response.ok) throw new UmamiError([401, 403].includes(response.status) ? 'access_denied' : 'upstream_error')
    // Umami 3.0.3. Never interpret a v2 response (different filters) as v3.
    const { visitors, pageviews } = await response.json()
    if (!Number.isSafeInteger(visitors) || visitors < 0 || !Number.isSafeInteger(pageviews)
      || pageviews < visitors || (visitors === 0 && pageviews !== 0)) throw new UmamiError('invalid_stats')
    return { visitors, pageviews }
  }

  // Distinct session ids cannot be summed across paths. With several aliases,
  // use the campaign-wide distinct count ONLY if every view belongs to our list.
  const [byPath, all] = await Promise.all([
    Promise.all(paths.map(stats)), paths.length > 1 ? stats() : null,
  ])
  const total = all ?? byPath[0]
  if (total.pageviews !== byPath.reduce((sum, item) => sum + item.pageviews, 0)
    || total.visitors > byPath.reduce((sum, item) => sum + item.visitors, 0)
    || byPath.some(item => item.visitors > total.visitors)) throw new UmamiError('inconsistent_paths')
  return { ...total, paths: paths.map((path, i) => ({ path, ...byPath[i] })) }
}
