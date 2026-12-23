// Shared by the build module and by scripts/sync-run-image-index.mjs.
// The index lives on R2 and maps "/media/runs/<asset-id>" to [width, height] of the master.
export const RUN_IMAGE_INDEX_KEY = "manifests/index/runs.json"
export const RUN_IMAGE_REF_PATTERN = /\/media\/runs\/[^\s"')#]+/g

const RUN_MEDIA_PREFIX = "/media/runs/"
const FETCH_ATTEMPTS = 3

export function resolveMediaBaseUrl(env = process.env) {
  return (
    env.NUXT_PUBLIC_MEDIA_BASE_URL ||
    env.R2_PUBLIC_BASE_URL ||
    env.NUXT_PUBLIC_ASSET_BASE_URL ||
    "https://cdn.macojaune.com"
  ).replace(/\/+$/, "")
}

async function fetchJson(url) {
  let lastError

  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })
      if (response.status === 404) return null
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return await response.json()
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, attempt * 500))
    }
  }

  throw new Error(`Unable to read ${url}: ${lastError?.message}`)
}

export function fetchRunImageIndex(baseUrl = resolveMediaBaseUrl()) {
  return fetchJson(`${baseUrl}/${RUN_IMAGE_INDEX_KEY}`)
}

// Fallback for a photo that is not in the index yet: its own R2 manifest.
export async function fetchRunImageSize(src, baseUrl = resolveMediaBaseUrl()) {
  const manifest = await fetchJson(`${baseUrl}/manifests/runs/${src.slice(RUN_MEDIA_PREFIX.length)}.json`)
  const largest = manifest?.detail?.webp?.at(-1)

  return largest?.width && largest?.height ? [largest.width, largest.height] : null
}

export function mapRunImageRefs(value, replace) {
  if (typeof value === "string") {
    return value.startsWith(RUN_MEDIA_PREFIX) && !/[\s#]/.test(value) ? replace(value) : value
  }
  if (Array.isArray(value)) return value.map((entry) => mapRunImageRefs(entry, replace))
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, mapRunImageRefs(entry, replace)]))
  }
  return value
}
