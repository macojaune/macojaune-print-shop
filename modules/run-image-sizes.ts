import { defineNuxtModule } from "nuxt/kit"
import { fetchRunImageIndex, fetchRunImageSize, mapRunImageRefs } from "../lib/run-image-index.mjs"

type Size = [number, number]

// Adds "#<width>x<height>" to every run photo while the content is parsed, so that pages can
// compute their image URLs without shipping a lookup table. See docs/run-image-r2-pipeline.md.
export default defineNuxtModule({
  meta: { name: "run-image-sizes" },
  setup(_options, nuxt) {
    let index: Promise<Record<string, Size>> | undefined

    const loadIndex = async () => {
      const sizes = await fetchRunImageIndex()
      if (!sizes) throw new Error("Run image index missing on R2. Run `npm run run-images:sync`.")
      return sizes as Record<string, Size>
    }

    // @nuxt/content does not type this hook on the Nuxt instance.
    const hook = nuxt.hook as unknown as (name: string, callback: (context: {
      collection: { name: string }
      content: Record<string, unknown>
    }) => Promise<void>) => void

    hook("content:file:afterParse", async ({ collection, content }) => {
      if (collection.name !== "runs") return

      index ||= loadIndex()
      const sizes = await index
      const missing = new Set<string>()
      mapRunImageRefs(content, (src: string) => {
        if (!sizes[src]) missing.add(src)
        return src
      })

      for (const src of missing) {
        const size = await fetchRunImageSize(src)
        if (size) sizes[src] = size as Size
        else console.warn(`[run-image-sizes] No R2 manifest for ${src}`)
      }

      Object.assign(content, mapRunImageRefs(content, (src: string) => {
        const size = sizes[src]
        return size ? `${src}#${size[0]}x${size[1]}` : src
      }))
    })
  },
})
