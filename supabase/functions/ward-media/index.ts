import { inspect } from './inspect.js'
import { createClient } from 'npm:@supabase/supabase-js@2.121.0'
import postgres from 'npm:postgres@3.4.7'
const origin = 'https://muhsinekc.github.io'
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers':
    'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}
const reply = (data: unknown, status = 200) =>
  Response.json(data, { headers, status })
const db = postgres(Deno.env.get('SUPABASE_DB_URL')!, {
  prepare: false,
  max: 1,
  idle_timeout: 10,
})
const service = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
)
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST' || req.headers.get('origin') !== origin)
    return reply({}, 403)
  const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if (!token) return reply({}, 401)
  try {
    const {
      data: { user },
      error,
    } = await service.auth.getUser(token)
    if (error || !user) return reply({}, 401)
    const uid = user.id
    const { data: claims } = await service.auth.getClaims(token)
    if (!claims?.claims.session_id) return reply({}, 401)
    const [session] =
      await db`select 1 from auth.sessions where id=${claims.claims.session_id} and user_id=${uid} and (not_after is null or not_after>now())`
    if (!session) return reply({}, 401)
    if (req.headers.get('content-type')?.startsWith('application/json')) {
      const { discard } = await req.json()
      if (typeof discard !== 'string' || !discard.startsWith(uid + '/'))
        return reply({}, 400)
      const deleted =
        await db`delete from owob.uploads where person=${uid} and path=${discard} and not exists(select from owob.posts where media=${discard} or after_photo=${discard}) and not exists(select from owob.people where avatar=${discard}) returning path`
      if (!deleted.length) return reply({}, 409)
      for (const b of ['ward-media', 'ward-recovery'])
        await service.storage.from(b).remove([discard])
      return reply({ removed: true })
    }
    const type = req.headers.get('content-type')?.split(';')[0] || ''
    if (
      !['image/jpeg', 'video/mp4', 'video/webm'].includes(type) ||
      Number(req.headers.get('content-length')) > 31457280
    )
      return reply({}, 415)
    const reader = req.body?.getReader()
    if (!reader) return reply({}, 400)
    const chunks: Uint8Array[] = []
    let length = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > 31457280) {
        await reader.cancel()
        return reply({}, 413)
      }
      chunks.push(value)
    }
    let checked
    try {
      checked = inspect(
        new Uint8Array(await new Blob(chunks).arrayBuffer()),
        type,
      )
    } catch {
      return reply({}, 415)
    }
    const path = uid + '/' + crypto.randomUUID() + '.' + checked.ext
    const reserved = await db.begin(async (sql) => {
      await sql`select pg_advisory_xact_lock(712300)`
      const [row] = await sql`insert into owob.uploads(person,path,bytes)
   select ${uid},${path},${checked.file.size}
   where (select count(*) from owob.uploads where person=${uid} and created>now()-interval '1 hour')<10
   and (select coalesce(sum(bytes),0) from owob.uploads where person=${uid})+${length}<=100000000
   and (select coalesce(sum(bytes),0) from owob.uploads)+${length}<=350000000 returning path`
      return row
    })
    if (!reserved) return reply({}, 429)
    try {
      for (const bucket of ['ward-recovery', 'ward-media']) {
        const result = await service.storage
          .from(bucket)
          .upload(path, checked.file, { contentType: type, upsert: false })
        if (result.error) throw Error('upload')
      }
    } catch {
      for (const bucket of ['ward-media', 'ward-recovery'])
        await service.storage.from(bucket).remove([path])
      await db`delete from owob.uploads where path=${path}`
      return reply({}, 503)
    }
    return reply({ path })
  } catch (e) {
    console.error('ward-media', e?.code || e?.name)
    return reply({}, 400)
  }
})
