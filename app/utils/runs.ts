import { DEFAULT_ASSET_BASE_URL } from "../../lib/asset-url"
import { RUN_MEDIA_PREFIX, isAbsoluteUrl } from "./run-media"

type GalleryImage = {
  src?: string
  alt?: string
  caption?: string
  orientation?: string
}

export type SeriesGalleryTile = {
  src: string
  alt: string
  caption?: string
  orientation?: string
  productSlug?: string
  productTitle?: string
}

export type RunImageVariantName = "thumb" | "card" | "detail" | "social"

type RunImageSource = { src: string; width: number; height: number }

// Widths published on R2 for each variant, besides the master width.
// Keep in sync with variantPresets in server/utils/r2-images.ts.
const variantWidths: Record<RunImageVariantName, number[]> = {
  thumb: [320, 640],
  card: [480, 768, 1080],
  detail: [768, 1280, 1680],
  social: [1200],
}

export type ProductLike = {
  title?: string
  slug?: string
  heroImage?: string
  images?: string[]
  gallery?: GalleryImage[]
}

export type RunLike = {
  title?: string
  slug?: string
  coverImage?: string
  heroImage?: string
  products?: ProductLike[]
  gallery?: GalleryImage[]
}

export function slugifyRunValue(value: string | undefined) {
  return (value || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
}

export function getGallerySources(gallery?: GalleryImage[]) {
  return (gallery || [])
    .map((image) => image?.src)
    .filter((src): src is string => Boolean(src))
}

export function getProductImages(product?: ProductLike) {
  const gallerySources = getGallerySources(product?.gallery)

  if (gallerySources.length > 0) {
    return gallerySources
  }

  return (product?.images || []).filter((src): src is string => Boolean(src))
}

export function getProductHeroImage(product?: ProductLike) {
  return product?.heroImage || getProductImages(product)[0] || ""
}

function dedupeSeriesGalleryTiles(tiles: SeriesGalleryTile[]) {
  const seen = new Set<string>()

  return tiles.filter((tile) => {
    if (!tile.src || seen.has(tile.src)) {
      return false
    }

    seen.add(tile.src)
    return true
  })
}

export function getSeriesGalleryTiles(run?: RunLike) {
  if (!run) {
    return []
  }

  const productTiles = (run.products || []).flatMap((product) => {
    const galleryTiles = (product.gallery || [])
      .map((image) => ({
        src: image?.src || "",
        alt: image?.alt || product.title || run.title || "",
        caption: image?.caption || "",
        orientation: image?.orientation,
        productSlug: product.slug,
        productTitle: product.title,
      }))
      .filter((tile): tile is SeriesGalleryTile => Boolean(tile.src))

    if (galleryTiles.length > 0) {
      return galleryTiles
    }

    return getProductImages(product).map((src) => ({
      src,
      alt: product.title || run.title || "",
      productSlug: product.slug,
      productTitle: product.title,
    }))
  })

  if (productTiles.length > 0) {
    return dedupeSeriesGalleryTiles(productTiles)
  }

  const runGalleryTiles = (run.gallery || [])
    .map((image) => ({
      src: image?.src || "",
      alt: image?.alt || run.title || "",
      caption: image?.caption || "",
      orientation: image?.orientation,
    }))
    .filter((tile): tile is SeriesGalleryTile => Boolean(tile.src))

  return dedupeSeriesGalleryTiles(runGalleryTiles)
}

export function getSeriesCoverImage(run?: RunLike) {
  if (!run) {
    return ""
  }

  return (
    run.coverImage ||
    run.heroImage ||
    getGallerySources(run.gallery)[0] ||
    getProductHeroImage(run.products?.[0]) ||
    ""
  )
}

export function getSeriesHeroImage(run?: RunLike) {
  return run?.heroImage || getSeriesCoverImage(run)
}

// Run photos carry their master size ("/media/runs/<asset-id>#<width>x<height>"),
// added at build time by modules/run-image-sizes.ts.
function getVariantSources(src: string | undefined, variant: RunImageVariantName): RunImageSource[] {
  const match = src?.startsWith(RUN_MEDIA_PREFIX) ? src.match(/^([^#]+)#(\d+)x(\d+)$/) : null

  if (!match) {
    return []
  }

  const assetId = match[1]!.slice(RUN_MEDIA_PREFIX.length)
  const masterWidth = Number(match[2])
  const masterHeight = Number(match[3])

  return [...variantWidths[variant].filter((width) => width < masterWidth), masterWidth].map((width) => ({
    src: `${DEFAULT_ASSET_BASE_URL}/pictures/runs/${assetId}/${variant}-${width}.webp`,
    width,
    height: Math.round((masterHeight * width) / masterWidth),
  }))
}

export function getRunImageUrl(
  src: string | undefined,
  variant: RunImageVariantName = "detail",
) {
  return getVariantSources(src, variant).at(-1)?.src || src || ""
}

export function isAbsoluteImageUrl(src: string | undefined) {
  return isAbsoluteUrl(src)
}

export function getRunImageSrcSet(
  src: string | undefined,
  variant: RunImageVariantName = "detail",
) {
  return getVariantSources(src, variant).map((entry) => `${entry.src} ${entry.width}w`).join(", ")
}

export function getRunImageDimensions(
  src: string | undefined,
  variant: RunImageVariantName = "detail",
) {
  const largest = getVariantSources(src, variant).at(-1)

  return {
    width: largest?.width,
    height: largest?.height,
  }
}
