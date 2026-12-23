# Run Image R2 Pipeline

This repo now uses a Cloudflare R2-backed run-image flow for run-catalog imports and delivery. Canonical run-image references are `/media/runs/*`; legacy `/pictures/*` run refs are migration input only, not a supported runtime fallback.

## Canonical Asset Model

- Run content stores images as canonical references under `/media/runs/<asset-id>`.
- Uploaded masters go to the private R2 prefix `masters/runs/<asset-id>/`.
- Public derivatives go to the public R2/CDN prefix `pictures/runs/<asset-id>/` by default.
- A public manifest is written to `manifests/runs/<asset-id>.json`.

## Runtime Flow

1. New run images are imported with the repository scripts (`npm run import:series`, `npm run upload:pictures`); there is no CMS upload path since TinaCMS was removed.
2. At runtime, [`server/utils/r2-images.ts`](/Users/marvinl/Documents/DEV/macojaune-web/server/utils/r2-images.ts) reads the public manifests from R2.
3. The canonical route [`server/routes/media/runs/[...assetId].ts`](/Users/marvinl/Documents/DEV/macojaune-web/server/routes/media/runs/[...assetId].ts) redirects `/media/runs/<asset-id>` to the best preview derivative.

## Build Flow

- [`scripts/backfill-run-images-to-r2.mjs`](/Users/marvinl/Documents/DEV/macojaune-web/scripts/backfill-run-images-to-r2.mjs) performs the catalog cutover by uploading legacy run masters directly to R2 with stable asset ids and rewriting `content/runs/*.md` to canonical `/media/runs/*` refs.
- The index `manifests/index/runs.json` on R2 maps each `/media/runs/<asset-id>` to its master `[width, height]`. It is not stored in Git. `npm run run-images:sync` adds the photos used in `content/runs` (`--dry-run` shows what would be added). Entries are only added, because DEV and PROD builds share this index.
- During the build, `modules/run-image-sizes.ts` reads the index and appends `#<width>x<height>` to every photo of the `runs` collection. A photo missing from the index is resolved from its own R2 manifest. The build fails if the index cannot be read.
- `app/utils/runs.ts` computes the responsive image URLs from that size. Its `variantWidths` must match `variantPresets` in `server/utils/r2-images.ts`. The browser never downloads the index.
- A local content cache created before a photo got its size still works through the `/media/runs/*` redirect; delete `.data/content` to refresh it.

## Required Environment

Set these for deploy and for any environment that needs R2 imports or R2-backed image resolution:

```bash
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
# or
R2_BUCKET_NAME=
NUXT_PUBLIC_MEDIA_BASE_URL=
# or
R2_PUBLIC_BASE_URL=
```

Optional overrides:

```bash
R2_MASTERS_PREFIX=masters/runs
R2_PUBLIC_PREFIX=pictures/runs
R2_MANIFEST_PREFIX=manifests/runs
```

## Migration Status

- The 7-series run catalog was backfilled to canonical `/media/runs/*` refs on 2026-03-27.
- Existing run content should now validate only against `/media/runs/*`; local `/pictures/*` run refs are considered invalid after cutover.
- New imports continue to use the same R2 manifest contract.
