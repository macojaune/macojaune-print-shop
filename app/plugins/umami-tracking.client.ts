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
  function send(name?: string, data?: UmamiPayload) {
    // An interior can unmount just after the router changed the site URL.
    const current = name?.startsWith('mm_') ? (data?.view === 'journal' ? journalPath : mapPath) : path
    const macomisyon = current === mapPath || current === journalPath
    const page = {
      url: macomisyon ? location.origin + current : location.href,
      title: macomisyon ? (current === mapPath ? 'Maco’misyon' : 'Maco’misyon sans carte') : document.title,
      referrer,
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
    else if (pending.length < 32) pending.push(deliver)
  }
  const script = document.querySelector('script[data-website-id]')
  script?.addEventListener('load', () => pending.splice(0).forEach(deliver => deliver()), { once: true })
  script?.addEventListener('error', () => { pending.length = 0 }, { once: true })

  // The journal uses ordinary links for no-JS access. A new document for
  // another door on that same page is still a single page view.
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  if (path !== journalPath || referrer !== location.origin + journalPath || navigation?.type === 'reload') send()
  const removeHook = useRouter().afterEach((to, _from, failure) => {
    if (failure || pagePath(to.path) === path) return
    referrer = location.origin + path
    path = pagePath(to.path)
    send()
  })

  const trackUmami = (event: string, payload: UmamiPayload = {}) => send(event, sanitizePayload(payload))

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
