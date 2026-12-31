// Operator-only, run from a trusted checkout on a private machine. Never run in Pages or CI.
import { createClient } from '@supabase/supabase-js'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  realpathSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  existsSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
function dest(input) {
  if (!input)
    throw Error('Choose an existing private directory on encrypted storage.')
  const folder = realpathSync(input)
  let dir = folder
  for (;;) {
    if (dir === root || existsSync(join(dir, '.git')))
      throw Error('Choose a location outside version control.')
    if (dir === dirname(dir)) break
    dir = dirname(dir)
  }
  return folder
}
function refs(snapshot) {
  const { people, posts, wards } = snapshot.content
  if (!Array.isArray(wards) || !Array.isArray(posts) || !Array.isArray(people))
    throw Error('Invalid application data.')
  const keys = new Set(
    [
      ...people.map((p) => p.avatar),
      ...posts.flatMap((p) => [p.media, p.after_photo]),
    ].filter(Boolean),
  )
  for (const key of keys)
    if (!/^[0-9a-f-]{36}\/[0-9a-z_-]+\.(jpg|jpeg|png|webm|mp4)$/i.test(key))
      throw Error('Unexpected media name. Check the source privately.')
  return [...keys]
}
export async function save(folder, snapshot, download) {
  const media = refs(snapshot)
  const out = mkdtempSync(join(dest(folder), 'owob-private-'))
  const write = (file, bytes) =>
    writeFileSync(join(out, file), bytes, { flag: 'wx', mode: 0o600 })
  const json = JSON.stringify(snapshot)
  write('records.json', json)
  mkdirSync(join(out, 'media'), { mode: 0o700 })
  const files = []
  for (const path of media) {
    const bytes = await download(path)
    if (!bytes?.length) throw Error('Missing attachment. Export incomplete.')
    write('media/' + files.length, bytes)
    files.push({ path, sha256: digest(bytes) })
  }
  write(
    'manifest.json',
    JSON.stringify({ created: new Date(), sha256: digest(json), files }),
  )
  verify(out)
  return out
}
export function verify(path) {
  const dir = dest(path),
    manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
  const records = readFileSync(join(dir, 'records.json'))
  if (digest(records) !== manifest.sha256)
    throw Error('Records checksum failed.')
  const media = refs(JSON.parse(records))
  if (media.length !== manifest.files.length) throw Error('Missing files.')
  for (const [i, key] of media.entries()) {
    if (
      key !== manifest.files[i].path ||
      digest(readFileSync(join(dir, 'media', String(i)))) !==
        manifest.files[i].sha256
    )
      throw Error('Media check failed.')
  }
  return media.length
}
async function run() {
  const [mode, folder] = process.argv.slice(2)
  if (mode === 'verify') {
    console.log('Verified linked media', verify(folder))
    return
  }
  if (mode !== 'save')
    throw Error('Choose save or verify, then give a private directory.')
  dest(folder)
  const env = process.env
  if (
    !env.PGHOST ||
    !env.PGUSER ||
    !env.PGDATABASE ||
    !env.OWOB_STORAGE_KEY ||
    env.PGSSLMODE !== 'verify-full'
  )
    throw Error(
      'Private database connection or storage key missing. See OPERATIONS.md.',
    )
  const output = execFileSync(
    'psql',
    [
      '-XAtw',
      '--set',
      'ON_ERROR_STOP=1',
      '-c',
      "select json_build_object('day',day,'content',content) from owob.snapshots where day>=current_date-1 order by day desc limit 1",
    ],
    {
      encoding: 'utf8',
      maxBuffer: 64000000,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...env, OWOB_STORAGE_KEY: '' },
    },
  )
  if (!output.trim()) throw Error('No recent checkpoint. Review the schedule.')
  const client = createClient(
    'https://ogwlouufkyoabdnuccmv.supabase.co',
    env.OWOB_STORAGE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
  const snapshot = JSON.parse(output)
  const dir = await save(folder, snapshot, async (key) => {
    const { data, error } = await client.storage
      .from('ward-media')
      .download(key)
    if (error)
      throw Error(
        'Attachment unavailable. Review deletions and access before retrying.',
      )
    return Buffer.from(await data.arrayBuffer())
  })
  console.log('Application checkpoint verified', snapshot.day, dir)
}
if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  run().catch((e) => {
    console.error(
      e.code || e.message?.startsWith('Command failed')
        ? 'Export failed. Check the database connection and private destination.'
        : e.message,
    )
    process.exitCode = 1
  })
}
