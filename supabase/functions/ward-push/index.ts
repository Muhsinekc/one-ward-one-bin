import webpush from 'npm:web-push@3.6.7'
import postgres from 'npm:postgres@3.4.7'
import { createClient } from 'npm:@supabase/supabase-js@2.121.0'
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
async function keys() {
  const [existing] = await db`select * from owob.push_keys`
  if (existing) return existing
  const pair = webpush.generateVAPIDKeys()
  await db`insert into owob.push_keys values(true,${pair.publicKey},${pair.privateKey}) on conflict do nothing`
  return (await db`select * from owob.push_keys`)[0]
}
function valid(endpoint: string) {
  const url = new URL(endpoint)
  return (
    url.protocol === 'https:' &&
    !url.port &&
    !url.username &&
    !url.password &&
    [
      'fcm.googleapis.com',
      'updates.push.services.mozilla.com',
      'web.push.apple.com',
    ].includes(url.hostname)
  )
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST' || Number(req.headers.get('content-length')) > 8192)
    return reply({}, 400)
  try {
    const { ticket, op, subscription } = await req.json()
    if (ticket) {
      const [row] =
        await db`delete from owob.delivery where ticket=${ticket} and created>now()-interval '5 minutes' returning person`
      if (!row) return reply({}, 403)
      if (!row.person) return reply({}, 403)
      const pair = await keys()
      const rows =
        await db`select subscription from owob.subscriptions s join auth.sessions a on a.id=s.session_id and a.user_id=s.person where s.person=${row.person} and (a.not_after is null or a.not_after>now()) limit 5`
      for (const { subscription: sub } of rows) {
        if (!valid(sub.endpoint)) continue
        try {
          await webpush.sendNotification(
            sub,
            JSON.stringify({
              title: 'One Ward One Bin',
              body: 'Open Alerts to see a ward update.',
            }),
            {
              vapidDetails: {
                subject: origin + '/one-ward-one-bin/',
                publicKey: pair.public_key,
                privateKey: pair.private_key,
              },
              TTL: 600,
              timeout: 4000,
            },
          )
        } catch (e) {
          console.error('Push failed', e.statusCode || e.name)
        }
      }
      return reply({ ok: true })
    }
    if (req.headers.get('origin') !== origin) return reply({}, 403)
    if (op === 'key') return reply({ key: (await keys()).public_key })
    const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1]
    if (!token) return reply({}, 401)
    const {
      data: { user },
    } = await service.auth.getUser(token)
    if (!user) return reply({}, 401)
    const session = JSON.parse(
      atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')),
    ).session_id
    if (!session) return reply({}, 401)
    const endpoint = subscription?.endpoint
    if (
      typeof endpoint !== 'string' ||
      endpoint.length > 1500 ||
      !valid(endpoint)
    )
      return reply({}, 400)
    if (op === 'off') {
      await db`delete from owob.subscriptions where person=${user.id} and endpoint=${endpoint}`
      return reply({ ok: true })
    }
    if (
      op !== 'on' ||
      !/^[-_a-zA-Z0-9]{87}$/.test(subscription.keys?.p256dh) ||
      !/^[-_a-zA-Z0-9]{22}$/.test(subscription.keys?.auth)
    )
      return reply({}, 400)
    const clean = {
      endpoint,
      keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
    }
    const [saved] =
      await db`insert into owob.subscriptions(endpoint,person,session_id,subscription) select ${endpoint},${user.id},${session},${db.json(clean)} where exists(select from auth.sessions where id=${session} and user_id=${user.id} and (not_after is null or not_after>now())) and (select count(*) from owob.subscriptions where person=${user.id} and endpoint<>${endpoint})<5 on conflict(endpoint) do update set session_id=excluded.session_id,subscription=excluded.subscription where owob.subscriptions.person=excluded.person returning person`
    return saved ? reply({ ok: true }) : reply({}, 409)
  } catch (e) {
    console.error('Push request failed', e?.code || e?.name)
    return reply({}, 400)
  }
})
