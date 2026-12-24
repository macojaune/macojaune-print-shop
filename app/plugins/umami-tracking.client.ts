type UmamiPayload = Record<string, string | number | boolean | null | undefined>

declare global {
  interface Window {
    umami?: {
      track?: (build: (defaults: object) => object) => Promise<void> | void
    }
  }
}

const toSnakeCase = (value: string) =>
  value
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toLowerCase()

const sanitizePayload = (payload: UmamiPayload) =>
  Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined && value !== ''),
  ) as UmamiPayload

const getDestinationType = (destination: string) => {
  if (!destination) {
    return ''
  }

  if (destination.startsWith('http://') || destination.startsWith('https://')) {
    try {
      const url = new URL(destination)
      return url.origin === window.location.origin ? 'internal' : 'external'
    } catch {
      return 'external'
    }
  }

  if (destination.startsWith('/')) {
    return 'internal'
  }

  return ''
}

const createDatasetPayload = (element: HTMLElement) => {
  const payload: UmamiPayload = {}

  for (const [key, rawValue] of Object.entries(element.dataset)) {
    if (!key.startsWith('umami') || key === 'umamiEvent') {
      continue
    }

    const payloadKey = toSnakeCase(key.slice('umami'.length))
    payload[payloadKey] = rawValue
  }

  return payload
}

const mapPath = '/macomisyon'
const journalPath = mapPath + '/sans-carte'
const pagePath = (path: string) => path === mapPath + '/' || path === journalPath + '/' ? path.slice(0, -1) : path
const isMacomisyon = (path: string) => path === mapPath || path === journalPath
const pendingCampaignKey = 'macomisyon:pending-campaign'

function campaignQuery(search: string) {
  const params = new URLSearchParams(search)
  const campaign = new URLSearchParams()
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    const [value, duplicate] = params.getAll(key)
    if (value && duplicate === undefined && /^[a-zA-Z0-9._-]{1,64}$/.test(value)) campaign.set(key, value)
  }
  return campaign.size ? '?' + campaign.toString() : ''
}

// Native journal links replace the document, including its in-memory queue.
// Only recover a tagged page view still waiting for the script in this tab.
function takePendingCampaign(referrer: string) {
  try {
    const saved = sessionStorage.getItem(pendingCampaignKey)
    if (!saved) return
    sessionStorage.removeItem(pendingCampaignKey)
    const { path, query, expires } = JSON.parse(saved)
    if (!isMacomisyon(path) || referrer !== location.origin + path || !Number.isFinite(expires) || expires <= Date.now()) return
    const campaign = campaignQuery(query)
    if (campaign) return { path, campaign }
  } catch { /* Storage can be disabled. */ }
}

function referrerUrl(value: string) {
  if (!value) return ''
  try {
    const url = new URL(value)
    return url.origin === location.origin ? url.origin + pagePath(url.pathname) : url.origin
  } catch { return '' }
}

export default defineNuxtPlugin(() => {
  // Umami's automatic listener would count both our data attributes and
  // history changes for ?lieu=. Own both streams here, across all layouts.
  let path = pagePath(location.pathname)
  let referrer = referrerUrl(document.referrer)
  const pending: Array<() => void> = []
  function send(current: string, options: { name?: string, data?: UmamiPayload, campaign?: string, from?: string } = {}) {
    const { name, data, campaign = '', from = referrer } = options
    const macomisyon = isMacomisyon(current)
    const page = {
      url: macomisyon ? location.origin + current + campaign : location.href,
      title: macomisyon ? (current === mapPath ? 'Maco’misyon' : 'Maco’misyon sans carte') : document.title,
      referrer: from,
    }
    const deliver = () => {
      try {
        const result = window.umami?.track?.(defaults => ({
          ...defaults, ...page, ...(name ? { name, data } : {}),
        }))
        result?.catch(() => {})
      } catch { /* A blocked tracker must never affect navigation. */ }
    }
    if (window.umami?.track) deliver()
    else if (pending.length < 32) {
      pending.push(deliver)
      if (campaign) {
        window.addEventListener('pagehide', () => {
          const index = pending.indexOf(deliver)
          if (index < 0) return
          try {
            sessionStorage.setItem(pendingCampaignKey, JSON.stringify({
              path: current, query: campaign, expires: Date.now() + 30_000,
            }))
            pending.splice(index, 1)
          } catch { /* Never block navigation for analytics. */ }
        }, { once: true })
      }
    }
  }
  const script = document.querySelector('script[data-website-id]')
  script?.addEventListener('load', () => pending.splice(0).forEach(deliver => deliver()), { once: true })
  script?.addEventListener('error', () => { pending.length = 0 }, { once: true })

  // The journal uses ordinary links for no-JS access. A new document for
  // another door on that same page is still a single page view.
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const internal = referrer === location.origin + mapPath || referrer === location.origin + journalPath
  const arrival = !navigation || navigation.type === 'navigate'
  const resume = (internal || isMacomisyon(path)) && takePendingCampaign(referrer)
  if (resume && arrival) send(resume.path, { campaign: resume.campaign, from: '' })
  if (path !== journalPath || referrer !== location.origin + journalPath || navigation?.type === 'reload') {
    const campaign = isMacomisyon(path) && arrival && !internal ? campaignQuery(location.search) : ''
    send(path, { campaign })
  }
  const removeHook = useRouter().afterEach((to, _from, failure) => {
    if (failure || pagePath(to.path) === path) return
    referrer = location.origin + path
    path = pagePath(to.path)
    send(path)
  })

  const trackUmami = (event: string, payload: UmamiPayload = {}) => {
    // An interior can unmount just after the router changed the site URL.
    const current = event.startsWith('mm_') ? (payload.view === 'journal' ? journalPath : mapPath) : path
    send(current, { name: event, data: sanitizePayload(payload) })
  }

  if (import.meta.client) {
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      const element = target?.closest<HTMLElement>('[data-umami-event]')

      if (!element) {
        return
      }

      const destination = element.dataset.umamiDestination
        || (element instanceof HTMLAnchorElement ? element.href : '')
        || element.getAttribute('href')
        || ''

      const label = element.dataset.umamiLabel
        || element.getAttribute('aria-label')
        || element.textContent?.replace(/\s+/g, ' ').trim()
        || ''

      trackUmami(element.dataset.umamiEvent || 'Click', {
        source_path: window.location.pathname,
        source_url: window.location.href,
        destination,
        destination_type: element.dataset.umamiDestinationType || getDestinationType(destination),
        label,
        ...createDatasetPayload(element),
      })
    }

    document.addEventListener('click', onClick, true)

    if (import.meta.hot) {
      import.meta.hot.dispose(() => {
        removeHook()
        document.removeEventListener('click', onClick, true)
      })
    }
  }

  return {
    provide: {
      trackUmami,
    },
  }
})
