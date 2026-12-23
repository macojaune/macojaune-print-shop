// Keeps the photo index on R2 up to date with the photos used in content/runs.
// Entries are only added: DEV and PROD builds read the same index.
import { existsSync, promises as fs } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3"

import {
  RUN_IMAGE_INDEX_KEY,
  RUN_IMAGE_REF_PATTERN,
  fetchRunImageIndex,
  fetchRunImageSize,
  resolveMediaBaseUrl,
} from "../lib/run-image-index.mjs"

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const runsDir = path.join(repoRoot, "content", "runs")
const envPath = path.join(repoRoot, ".env")
const dryRun = process.argv.includes("--dry-run")
const CONCURRENCY = 20

if (existsSync(envPath)) process.loadEnvFile(envPath)

async function listRunImageRefs() {
  const files = (await fs.readdir(runsDir, { recursive: true })).filter((file) => file.endsWith(".md"))
  const contents = await Promise.all(files.map((file) => fs.readFile(path.join(runsDir, file), "utf8")))
  return [...new Set(contents.flatMap((content) => content.match(RUN_IMAGE_REF_PATTERN) || []))].sort()
}

async function uploadIndex(index) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT } = process.env
  const bucket = process.env.R2_BUCKET || process.env.R2_BUCKET_NAME
  const endpoint = R2_ACCOUNT_ID ? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : R2_ENDPOINT

  if (!endpoint || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !bucket) {
    throw new Error("New photos must be added to the index, but the R2 variables are missing.")
  }

  const client = new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  })

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: RUN_IMAGE_INDEX_KEY,
      Body: JSON.stringify(index),
      ContentType: "application/json",
      CacheControl: "no-cache",
    }),
  )
}

const baseUrl = resolveMediaBaseUrl()
const refs = await listRunImageRefs()
const index = (await fetchRunImageIndex(baseUrl)) || {}
const missing = refs.filter((src) => !index[src])
const unresolved = []

for (let start = 0; start < missing.length; start += CONCURRENCY) {
  await Promise.all(
    missing.slice(start, start + CONCURRENCY).map(async (src) => {
      const size = await fetchRunImageSize(src, baseUrl)
      if (size) index[src] = size
      else unresolved.push(src)
    }),
  )
}

if (unresolved.length) {
  throw new Error(`No R2 manifest for ${unresolved.length} photo(s):\n${unresolved.join("\n")}`)
}

if (missing.length && !dryRun) await uploadIndex(index)

console.log(
  JSON.stringify({ dryRun, referenced: refs.length, added: missing.length, total: Object.keys(index).length }),
)
