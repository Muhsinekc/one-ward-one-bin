import { DatabaseSync } from 'node:sqlite'
import {
  copyFileSync,
  mkdirSync,
  existsSync,
  constants,
  writeFileSync,
  readFileSync,
} from 'node:fs'
import { join, resolve, relative, isAbsolute, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'

const [action, sourceArg, destArg] = process.argv.slice(2)
if (!['backup', 'restore'].includes(action))
  throw Error('Choose backup or restore.')
const restoring = action === 'restore'
if (restoring && (!sourceArg || !destArg))
  throw Error('Specify snapshot folder and a NEW destination folder.')
const src = resolve(restoring ? sourceArg : process.env.DATA_DIR || 'data')
const dest = resolve(
  restoring
    ? destArg
    : sourceArg ||
        join('backups', new Date().toISOString().replaceAll(':', '-')),
)
const rel = relative(resolve('public'), dest)
if (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep))
  throw Error('Backup files must stay outside public.')
if (existsSync(dest))
  throw Error('Choose a new directory. Nothing was overwritten.')
const database = 'community.sqlite'
const source = join(src, database)
const manifestName = 'snapshot.json'
const manifest = restoring
  ? JSON.parse(readFileSync(join(src, manifestName), 'utf8'))
  : null
async function digest(file) {
  const hash = createHash('sha256')
  for await (const part of createReadStream(file)) hash.update(part)
  return hash.digest('hex')
}
if (restoring && (await digest(source)) !== manifest[database])
  throw Error('Database integrity check failed.')
const db = new DatabaseSync(source, { readOnly: true })
const lock = restoring ? null : new DatabaseSync(source)
const files = {}
try {
  lock?.exec('BEGIN IMMEDIATE')
  if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok')
    throw Error('SQLite integrity check failed.')
  const media = db
    .prepare(
      "SELECT media file FROM posts WHERE media LIKE '/media/%' UNION SELECT photo FROM comparisons",
    )
    .all()
  mkdirSync(resolve(dest, '..'), { recursive: true })
  mkdirSync(dest, { mode: 0o700 })
  const output = join(dest, database)
  if (restoring) copyFileSync(source, output, constants.COPYFILE_EXCL)
  else {
    db.prepare('VACUUM INTO ?').run(output)
    const copy = new DatabaseSync(output)
    try {
      copy.exec('DELETE FROM sessions; VACUUM')
    } finally {
      copy.close()
    }
  }
  for (const { file } of media) {
    if (!/^\/media\/[a-f0-9]{48}\.(jpg|png|webm|mp4)$/.test(file))
      throw Error('Unexpected media path')
    const name = file.slice(7)
    copyFileSync(join(src, name), join(dest, name), constants.COPYFILE_EXCL)
  }
  if (lock) lock.exec('COMMIT')
  for (const file of [database, ...media.map((m) => m.file.slice(7))]) {
    files[file] = await digest(join(dest, file))
    if (restoring && files[file] !== manifest[file])
      throw Error('Media integrity check failed. Do not use this destination.')
  }
  writeFileSync(
    join(dest, restoring ? 'restored.json' : manifestName),
    JSON.stringify(files, null, 2),
  )
  console.log(
    restoring ? 'Restored' : 'Backed up',
    media.length,
    'media files and database at',
    dest,
  )
} finally {
  lock?.close()
  db.close()
}
