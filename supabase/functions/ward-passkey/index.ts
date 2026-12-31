import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from 'npm:@simplewebauthn/server@13.2.2'
import { createClient } from 'npm:@supabase/supabase-js@2.121.0'
import postgres from 'npm:postgres@3.4.7'
const rpID = 'muhsinekc.github.io'
const origin = 'https://' + rpID
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers':
    'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}
const reply = (body: unknown, status = 200) =>
  Response.json(body, { headers, status })
const db = postgres(Deno.env.get('SUPABASE_DB_URL')!, {
  prepare: false,
  max: 1,
  idle_timeout: 10,
})
const url = Deno.env.get('SUPABASE_URL')!
const authOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
}
async function hash(code: string) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(code),
  )
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
}
Deno.serve(async (req) => {
  if (req.headers.get('origin') !== origin) return reply({}, 403)
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (
    req.method !== 'POST' ||
    !req.headers.get('content-type')?.startsWith('application/json') ||
    Number(req.headers.get('content-length')) > 65536
  )
    return reply({}, 400)
  let stage = 'request'
  try {
    const { kind, id, response, recovery, backupFor, eraseFor } =
      await req.json()
    if (kind !== 'register' && kind !== 'login') return reply({}, 400)
    const purpose = eraseFor
      ? 'erase'
      : backupFor
        ? 'backup'
        : recovery
          ? 'recover'
          : 'signin'
    if (!id) {
      const remote =
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
      const source = await hash(
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')! +
          '|' +
          Math.floor(Date.now() / 3600000) +
          '|' +
          remote,
      )
      stage = 'challenge'
      const options =
        kind === 'register'
          ? await generateRegistrationOptions({
              rpID,
              rpName: 'One Ward One Bin',
              userName: 'Ward member ' + crypto.randomUUID().slice(0, 8),
              attestationType: 'none',
              authenticatorSelection: {
                residentKey: 'required',
                userVerification: 'required',
              },
            })
          : await generateAuthenticationOptions({
              rpID,
              userVerification: 'required',
            })
      const row = await db.begin(async (sql) => {
        await sql`select pg_advisory_xact_lock(702134)`
        await sql`delete from owob.challenges where created < now()-interval '5 minutes'`
        const [r] =
          await sql`insert into owob.challenges(challenge,kind,source,purpose) select ${options.challenge},${kind},${source},${purpose} where (select count(*) from owob.challenges where source=${source} and kind=${kind})<${kind === 'register' ? 15 : 45} and (select count(*) from owob.challenges where kind=${kind}) < ${kind === 'register' ? 40 : 200} returning id`
        return r
      })
      return row ? reply({ id: row.id, options }) : reply({}, 429)
    }
    stage = 'consume'
    const [challenge] =
      await db`update owob.challenges set used=true where id=${id} and kind=${kind} and (purpose=${purpose} or (purpose='signin' and ${purpose} in ('backup','recover'))) and not used and created>now()-interval '3 minutes' returning challenge`
    if (!challenge || typeof response?.id !== 'string') return reply({}, 401)
    const expected = {
      response,
      expectedOrigin: origin,
      expectedRPID: rpID,
      expectedChallenge: challenge.challenge,
      requireUserVerification: true,
    }
    const admin = createClient(
      url,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      authOptions,
    ).auth.admin
    let uid: string
    let email: string
    if (kind === 'register') {
      stage = 'register'
      const result = await verifyRegistrationResponse(expected)
      if (!result.verified || !result.registrationInfo) return reply({}, 401)
      const key = result.registrationInfo.credential
      if (
        (await db`select 1 from owob.passkeys where credential=${key.id}`)
          .length
      )
        return reply({}, 409)
      if (recovery !== undefined) {
        if (
          typeof recovery !== 'string' ||
          !/^([0-9a-f]{8}-){7}[0-9a-f]{8}$/.test(recovery)
        )
          return reply({}, 401)
        const digest = await hash(recovery)
        const [owner] =
          await db`update owob.passkeys set credential=${key.id},public_key=${btoa(String.fromCharCode(...key.publicKey))},counter=${key.counter},recovery_hash=null where recovery_hash=${digest} returning person`
        if (!owner) return reply({}, 401)
        uid = owner.person
        const account = await admin.getUserById(uid)
        email = account.data.user?.email || ''
        if (!email.endsWith('@ward.passkey.invalid')) return reply({}, 403)
      } else {
        stage = 'account'
        email = crypto.randomUUID() + '@ward.passkey.invalid'
        const created = await admin.createUser({ email, email_confirm: true })
        if (!created.data.user) throw Error(created.error?.code)
        uid = created.data.user.id
        stage = 'store'
        try {
          await db`insert into owob.passkeys(credential,person,public_key,counter) values(${key.id},${uid},${btoa(String.fromCharCode(...key.publicKey))},${key.counter})`
        } catch (e) {
          await admin.deleteUser(uid)
          throw e
        }
      }
    } else {
      stage = 'login'
      const [key] =
        await db`select * from owob.passkeys where credential=${response.id}`
      if (!key) return reply({}, 401)
      const result = await verifyAuthenticationResponse({
        ...expected,
        credential: {
          id: key.credential,
          publicKey: Uint8Array.from(atob(key.public_key), (c) =>
            c.charCodeAt(0),
          ),
          counter: Number(key.counter),
        },
      })
      if (!result.verified) return reply({}, 401)
      const updated =
        await db`update owob.passkeys set counter=${result.authenticationInfo.newCounter} where credential=${response.id} and counter=${key.counter} returning person`
      if (!updated.length) return reply({}, 401)
      uid = key.person
      if (eraseFor) {
        if (eraseFor !== uid || backupFor) return reply({}, 403)
        const [staff] = await db`select 1 from owob.staff where person=${uid}`
        if (staff) return reply({ handover: true }, 409)
        await db`select owob.erase_member(${uid})`
        const objects =
          await db`select path from owob.uploads where person=${uid}`
        const service = createClient(
          url,
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
          authOptions,
        )
        for (const bucket of ['ward-media', 'ward-recovery']) {
          for (let i = 0; i < objects.length; i += 100) {
            const removed = await service.storage
              .from(bucket)
              .remove(objects.slice(i, i + 100).map((r) => r.path))
            if (removed.error) throw Error('cleanup')
          }
        }
        const removed = await admin.deleteUser(uid)
        if (removed.error) throw Error('account')
        return reply({ erased: true })
      }
      if (backupFor) {
        if (backupFor !== uid) return reply({}, 403)
        const code = Array.from(
          crypto.getRandomValues(new Uint32Array(8)),
          (v) => v.toString(16).padStart(8, '0'),
        ).join('-')
        const digest = await hash(code)
        const rows =
          await db`update owob.passkeys set recovery_hash=${digest} where person=${uid} and credential=${response.id} returning person`
        if (!rows.length) return reply({}, 403)
        return reply({ code })
      }
      const account = await admin.getUserById(uid)
      email = account.data.user?.email || ''
      if (!email.endsWith('@ward.passkey.invalid')) return reply({}, 403)
    }
    stage = 'session'
    const link = await admin.generateLink({ type: 'magiclink', email })
    if (link.data.user?.id !== uid) throw Error(link.error?.code)
    const { data, error } = await createClient(
      url,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      authOptions,
    ).auth.verifyOtp({
      type: 'email',
      token_hash: link.data.properties.hashed_token,
    })
    if (!data.session || data.user?.id !== uid) throw Error(error?.code)
    if (recovery) await admin.signOut(data.session.access_token, 'others')
    return reply({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    })
  } catch (e) {
    console.error(stage, e?.code || e?.name)
    return reply({ stage }, 400)
  }
})
