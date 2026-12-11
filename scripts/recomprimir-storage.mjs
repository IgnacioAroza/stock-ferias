// Recompresses images in the Supabase Storage bucket "productos", keeping the
// same path, name and format so stored URLs stay valid.
//
// Usage (env vars come from the shell, never hardcoded):
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//     node scripts/recomprimir-storage.mjs            # dry run (default)
//   ... node scripts/recomprimir-storage.mjs --apply  # overwrite objects
//
// Take a full bucket backup BEFORE running with --apply.
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const BUCKET = 'productos'
const MAX_SIDE = 1200
const QUALITY = 80
const MIN_SAVING = 0.1 // only overwrite if at least 10% smaller
const apply = process.argv.includes('--apply')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}
const supabase = createClient(url, key, { auth: { persistSession: false } })
const storage = supabase.storage.from(BUCKET)

async function* walk(prefix = '') {
  let offset = 0
  for (;;) {
    const { data, error } = await storage.list(prefix, { limit: 100, offset })
    if (error) throw error
    if (!data.length) return
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name
      if (item.id === null) yield* walk(path) // folder
      else yield { path, size: item.metadata?.size ?? 0, type: item.metadata?.mimetype }
    }
    if (data.length < 100) return
    offset += 100
  }
}

function pipelineFor(buf, type) {
  const img = sharp(buf, { failOn: 'none' }).rotate().resize({
    width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true,
  })
  if (type === 'image/png') return img.png({ compressionLevel: 9, palette: true })
  if (type === 'image/webp') return img.webp({ quality: QUALITY })
  if (type === 'image/jpeg') return img.jpeg({ quality: QUALITY, mozjpeg: true })
  return null
}

let before = 0, after = 0, changed = 0, skipped = 0, failed = 0
for await (const f of walk()) {
  before += f.size
  try {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { after += f.size; skipped++; console.log(`skip (type ${f.type}): ${f.path}`); continue }
    const { data: blob, error } = await storage.download(f.path)
    if (error) throw error
    const buf = Buffer.from(await blob.arrayBuffer())
    const res = await pipelineFor(buf, f.type).toBuffer()
    if (res.length > buf.length * (1 - MIN_SAVING)) { after += buf.length; skipped++; continue }
    if (apply) {
      const { error: upErr } = await storage.upload(f.path, res, {
        upsert: true, contentType: f.type, cacheControl: '3600',
      })
      if (upErr) throw upErr
    }
    after += res.length
    changed++
    console.log(`${apply ? 'compressed' : 'would compress'} ${f.path}: ${(buf.length / 1024).toFixed(0)} KB -> ${(res.length / 1024).toFixed(0)} KB`)
  } catch (e) {
    failed++
    after += f.size
    console.error(`FAILED ${f.path}: ${e.message ?? e}`)
  }
}
const mb = n => (n / 1048576).toFixed(1)
console.log(`\n${apply ? 'APPLIED' : 'DRY RUN'}: ${mb(before)} MB -> ${mb(after)} MB | changed ${changed}, skipped ${skipped}, failed ${failed}`)
