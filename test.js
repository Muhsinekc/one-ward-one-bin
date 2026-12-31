import { DatabaseSync } from 'node:sqlite'
import { execFileSync } from 'node:child_process'
import { states, sameWard, validPlace, options } from './public/india.js'
test('National location choices have no default and keep namesakes separate', () => {
  assert.equal(new Set(states).size, 36)
  assert.ok(states.includes('Lakshadweep'))
  assert.ok(!options().includes('selected'))
  assert.ok(validPlace('कोलकाता'))
  assert.ok(!validPlace('<script>'))
  const a = {
    province: 'Goa',
    district: 'North',
    council: 'Town',
    ward: 'Market Road',
  }
  assert.ok(sameWard(a, { ...a, ward: ' market  road ' }))
  for (const key of Object.keys(a))
    assert.ok(!sameWard(a, { ...a, [key]: 'Delhi' }))
})
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'owob-'))
process.env.CODESPACES = 'true'
process.env.CODESPACE_NAME = 'pilot-test'
process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN = 'app.github.dev'
process.env.PORT = '0'
process.env.MODERATOR_ID = '3'
const { default: server } = await import('./server.js')
if (!server.listening)
  await new Promise((resolve) => server.once('listening', resolve))
const url = 'http://127.0.0.1:' + server.address().port
const auth = {
  name: 'Resident',
  email: 'a@example.test',
  password: 'unique-test-only',
  ward: 'North',
  register: true,
}
const post = (route, body, cookie = '', origin = url) =>
  fetch(url + '/api/' + route, {
    method: 'POST',
    headers: {
      cookie,
      origin,
      ...(body instanceof FormData
        ? {}
        : { 'Content-Type': 'application/json' }),
    },
    body: body instanceof FormData ? body : JSON.stringify(body),
  })
const feed = async (cookie) =>
  (await fetch(url + '/api/feed', { headers: { cookie } })).json()
const session = async (data) => {
  const res = await post('auth', data)
  assert.equal(res.status, 200)
  return res.headers.get('set-cookie').split(';')[0]
}
test('Local service', async (t) => {
  t.after(() => server.close())
  const a = await session(auth)
  const b = await session({ ...auth, email: 'b@example.test' })
  await t.test(
    'ward board separates wards, updates individual reports and supports withdrawal',
    async () => {
      const area = { district: 'Kannur', council: 'Test council', ward: 3 }
      const read = async (body = {}, cookie = '') =>
        (await post('board', { ...area, ...body }, cookie)).json()
      assert.equal(
        (await post('board', { ...area, state: 'seen' })).status,
        401,
      )
      assert.equal((await post('board', { ...area, ward: 0 }, a)).status, 400)
      assert.equal((await read({ state: 'seen' }, a)).seen, 1)
      assert.equal((await read({ state: 'missed' }, b)).missed, 1)
      const changed = await read({ state: 'collected' }, a)
      assert.equal(changed.seen, 0)
      assert.equal(changed.collected, 1)
      assert.equal(changed.mine, 'collected')
      assert.equal((await read()).mine, null)
      assert.equal((await read({ ward: 4 })).missed, 0)
      assert.equal((await read({ state: 'withdraw' }, b)).missed, 0)
    },
  )
  await t.test('session, origin and credential checks', async () => {
    assert.equal(
      (await post('auth', auth, '', 'https://example.test')).status,
      403,
    )
    assert.equal(
      (await post('auth', { ...auth, register: false, password: 'incorrect' }))
        .status,
      401,
    )
    assert.equal((await post('posts', {})).status, 401)
    assert.equal((await feed(a)).user.name, auth.name)
    assert.equal((await feed('')).user, null)
  })
  const data = new FormData()
  data.set('kind', 'Issue')
  data.set('category', 'Damaged bin')
  data.set('description', 'Crack in the lid')
  data.set('body', 'Broken bin')
  data.set('ward', 'North')
  data.set('district', 'Kannur')
  await t.test('file validation and publication', async () => {
    data.set('media', new Blob(['invalid'], { type: 'image/png' }), 'image.png')
    assert.equal((await post('posts', data, a)).status, 400)
    data.set(
      'media',
      new Blob([readFileSync('public/cleanup.png')], { type: 'image/png' }),
      'test.png',
    )
    assert.equal((await post('posts', data, a)).status, 200)
  })
  const p = (await feed(a)).posts[0]
  const route = 'posts/' + p.id
  await t.test('district and author-only after photos', async () => {
    assert.equal(p.district, 'Kannur')
    const form = new FormData()
    form.set('after', data.get('media'))
    assert.equal((await post(route + '/after', form, b)).status, 403)
    assert.equal((await post(route + '/after', form, a)).status, 200)
    const photo = (await feed(b)).posts[0].after.photo
    assert.equal((await fetch(url + photo)).status, 200)
    assert.equal((await post(route, { action: 'removeAfter' }, b)).status, 403)
    assert.equal((await post(route, { action: 'removeAfter' }, a)).status, 200)
    assert.equal((await fetch(url + photo)).status, 404)
  })
  await t.test(
    'following, notifications and read state are account specific',
    async () => {
      const request = { target: p.author, follow: true }
      assert.equal((await post('follow', request, a)).status, 400)
      await post('follow', request, b)
      await post('follow', request, b)
      assert.equal((await feed(b)).subscriptions.length, 1)
      assert.equal((await feed(b)).alerts.length, 0)
      const inbox = (await feed(a)).alerts
      assert.equal(inbox.length, 1)
      assert.equal(inbox[0].event, 'follow')
      await post('read', { through: inbox[0].id }, a)
      assert.equal((await feed(a)).alerts[0].seen, 1)
      await post('follow', { ...request, follow: false }, b)
      assert.equal((await feed(b)).subscriptions.length, 0)
    },
  )
  await t.test(
    'independent resident confirmations are reversible and private',
    async () => {
      const confirm = { action: 'confirmIssue' }
      assert.equal((await post(route, confirm, a)).status, 403)
      assert.equal((await post(route, confirm, b)).status, 200)
      assert.equal((await feed('')).posts[0].confirmations, 1)
      assert.deepEqual((await feed(a)).posts[0].marks, [])
      await post(route, confirm, b)
      assert.equal((await feed(b)).posts[0].confirmations, 0)
      await post(route, confirm, b)
    },
  )
  await t.test(
    'only author can change an issue or remove its media',
    async () => {
      assert.equal(p.status, 'Reported')
      assert.equal(p.description, 'Crack in the lid')
      assert.equal(p.category, 'Damaged bin')
      assert.equal((await fetch(url + p.media)).status, 200)
      assert.equal((await post(route, { action: 'delete' }, b)).status, 403)
      const update = {
        action: 'status',
        body: 'Resolved',
        note: 'New lid installed',
      }
      assert.equal((await post(route, update, b)).status, 403)
      assert.equal((await post(route, update, a)).status, 200)
      assert.equal((await feed(b)).posts[0].status, 'Resolved')
      assert.equal((await feed(b)).posts[0].confirmations, 0)
      assert.equal(
        (await post(route, { action: 'confirmIssue' }, b)).status,
        400,
      )
      assert.equal(
        (await feed(b)).posts[0].history[0].note,
        'New lid installed',
      )
    },
  )
  await t.test('comments are shared and bookmarks private', async () => {
    await post(route, { action: 'save' }, b)
    await post(route, { action: 'comment', body: 'Thank you' }, b)
    assert.deepEqual((await feed(a)).posts[0].marks, [])
    assert.deepEqual((await feed(b)).posts[0].marks, ['save'])
    assert.equal((await feed(a)).posts[0].comments[0].body, 'Thank you')
  })
  await t.test(
    'only configured moderators can see flags and dismiss them',
    async () => {
      const mod = await session({ ...auth, email: 'moderator@example.test' })
      await post(route, { action: 'flag', body: 'Check the photo' }, b)
      assert.equal((await feed(a)).posts[0].flags, undefined)
      assert.equal((await feed('')).posts[0].flags, undefined)
      assert.deepEqual((await feed(mod)).posts[0].flags, ['Check the photo'])
      assert.equal((await post(route, { action: 'dismiss' }, a)).status, 403)
      assert.equal((await post(route, { action: 'dismiss' }, mod)).status, 200)
      assert.deepEqual((await feed(mod)).posts[0].flags, [])
      const commentId = (await feed(mod)).posts[0].comments[0].id
      assert.equal(
        (await post(route, { action: 'removeComment', commentId }, a)).status,
        403,
      )
      assert.equal(
        (await post(route, { action: 'removeComment', commentId }, mod)).status,
        200,
      )
      assert.equal((await feed(b)).posts[0].comments.length, 0)
    },
  )
  await t.test(
    'Codespaces accepts only its own HTTPS preview origin',
    async () => {
      const preview = 'https://pilot-test-0.app.github.dev'
      const login = { ...auth, register: false }
      const res = await post('auth', login, '', preview)
      assert.equal(res.status, 200)
      assert.match(res.headers.get('set-cookie'), /Secure/)
      assert.equal(
        (await post('auth', login, '', 'https://other-0.app.github.dev'))
          .status,
        403,
      )
      assert.equal(
        (await post('auth', login, '', preview.replace('https:', 'http:')))
          .status,
        403,
      )
    },
  )
  await t.test(
    'snapshot restores media and posts without sessions or overwriting',
    () => {
      const backup = join(process.env.DATA_DIR, 'snapshot'),
        restored = join(process.env.DATA_DIR, 'recovered')
      const snap = (...args) =>
        execFileSync(process.execPath, ['snapshot.js', ...args], {
          stdio: 'pipe',
        })
      snap('backup', backup)
      snap('restore', backup, restored)
      assert.throws(() => snap('restore', backup, restored))
      const copy = new DatabaseSync(join(restored, 'community.sqlite'), {
        readOnly: true,
      })
      assert.equal(copy.prepare('SELECT count(*) n FROM sessions').get().n, 0)
      assert.equal(
        copy.prepare('SELECT body FROM posts WHERE id=?').get(p.id).body,
        'Broken bin',
      )
      assert.deepEqual(
        readFileSync(join(restored, p.media.slice(7))),
        readFileSync('public/cleanup.png'),
      )
      copy.close()
    },
  )
  await t.test('editing is author-only and stale saves conflict', async () => {
    const edit = { action: 'edit', body: 'Corrected post', version: 0 }
    assert.equal((await post(route, edit, b)).status, 403)
    assert.equal((await post(route, edit, a)).status, 200)
    assert.equal(
      (await post(route, { ...edit, body: 'Stale edit' }, a)).status,
      409,
    )
    assert.equal((await feed(b)).posts[0].body, edit.body)
  })
  await t.test(
    'password change requires current password and revokes other sessions',
    async () => {
      const other = await session({
        ...auth,
        email: 'b@example.test',
        register: false,
      })
      const change = { password: 'replacement-test-123', current: 'incorrect' }
      assert.equal((await post('password', change, b)).status, 403)
      assert.ok((await feed(other)).user)
      assert.equal(
        (await post('password', { ...change, current: auth.password }, b))
          .status,
        200,
      )
      assert.equal((await feed(other)).user, null)
      assert.ok((await feed(b)).user)
      const next = await session({
        ...auth,
        email: 'b@example.test',
        password: change.password,
        register: false,
      })
      await post('logout-others', {}, next)
      assert.equal((await feed(b)).user, null)
    },
  )
  await t.test('deletion and sign out', async () => {
    assert.equal((await post(route, { action: 'delete' }, a)).status, 200)
    assert.equal((await fetch(url + p.media)).status, 404)
    await post('logout', {}, a)
    assert.equal((await feed(a)).user, null)
    assert.ok((await feed(await session({ ...auth, register: false }))).user)
  })
})

test('Public build loads passkeys and keeps credentials server-side', () => {
  const html = readFileSync('docs/index.html', 'utf8')
  assert.match(html, /data-hosted/)
  assert.match(html, /src="passkeys.js"/)
  const js = readFileSync('docs/network.js', 'utf8')
  assert.equal(js, readFileSync('public/network.js', 'utf8'))
  assert.match(js, /startRegistration/)
  assert.match(js, /startAuthentication/)
  assert.doesNotMatch(js, /SERVICE_ROLE_KEY|SUPABASE_DB_URL/)
})

test('Public map and reporting assets match their sources', () => {
  for (const file of ['map.js', 'map.css', 'network.css']) {
    assert.equal(
      readFileSync('docs/' + file, 'utf8'),
      readFileSync('public/' + file, 'utf8'),
    )
  }
  assert.match(readFileSync('docs/map.html', 'utf8'), /id="attach"/)
})

test('Ward hotspot cells group nearby pins and exclude hidden or verified reports', async () => {
  const { clusters } = await import('./public/pulse.js')
  const issue = {
    kind: 'Issue',
    stage: 'Reported',
    message: 'Public site\n📍 18.52000,73.85000',
  }
  assert.deepEqual(
    clusters([
      issue,
      { ...issue, message: 'Near\n📍 18.52011,73.85011' },
      { ...issue, hidden: true },
      { ...issue, stage: 'Verified' },
      { ...issue, kind: 'Idea' },
      { ...issue, message: 'No pin' },
    ]),
    [{ lat: 18.52, lng: 73.85, n: 2 }],
  )
})
test('Public homepage keeps the truck, sorting panel and installation assets', () => {
  const html = readFileSync('docs/index.html', 'utf8')
  assert.ok(
    html.indexOf('id="journey"') >= 0 &&
      html.indexOf('id="journey"') < html.indexOf('id="workspace"'),
  )
  assert.match(html, /id="binPanel"/)
  for (const name of [
    'pulse.js',
    'home.js',
    'journey.js',
    'home.css',
    'sw.js',
    'manifest.webmanifest',
  ])
    assert.equal(
      readFileSync('docs/' + name, 'utf8'),
      readFileSync('public/' + name, 'utf8'),
    )
})

test('Ward links round-trip local names without granting roles or carrying user IDs', async () => {
  const { inviteLink, invitation, pending } = await import('./public/trial.js')
  const ward = {
    province: 'Kerala',
    district: 'കോഴിക്കോട്',
    council: 'North & South',
    ward: '10',
  }
  const url = new URL(
    inviteLink('https://example.org/app/?preview=1', {
      ...ward,
      role: 'admin',
      id: 'SECRET',
    }),
  )
  assert.equal(url.search, '')
  assert.ok(!url.href.includes('SECRET'))
  const parsed = invitation(url.hash + '&role=admin')
  assert.deepEqual(parsed, ward)
  assert.equal(pending(parsed, ward), false)
  assert.ok(pending(parsed, { ...ward, ward: '11' }))
  assert.equal(invitation('#join=province=Kerala'), null)
})
test('Trial handover separates returned stops from completed work', async () => {
  const { snapshot } = await import('./public/trial.js')
  const p = {
    kind: 'Issue',
    stage: 'Reported',
    history: [{ kind: 'Blocked' }, { kind: 'Comment' }],
  }
  assert.deepEqual(
    snapshot(
      [
        p,
        { ...p, stage: 'Assigned', scheduled: '2025-01-02' },
        { ...p, stage: 'Collected' },
        { ...p, stage: 'Verified' },
        { ...p, hidden: true },
        { ...p, kind: 'Discussion' },
      ],
      Date.parse('2025-01-03'),
    ),
    {
      total: 4,
      returned: 1,
      open: 1,
      assigned: 1,
      overdue: 1,
      waiting: 1,
      verified: 1,
    },
  )
})

test('Ward trends ignore hidden issues and suppress small exports', async () => {
  const { summary, totals, trends } = await import('./public/extras.js')
  const p = {
    kind: 'Issue',
    stream: 'Wet',
    created: '2026-01-31T20:00:00Z',
    message: '#Clean #clean',
    stage: 'Verified',
    kg: 2,
    history: [],
  }
  assert.deepEqual(trends([p, { ...p, hidden: true }]), [['#clean', 1]])
  assert.equal(summary([p, { ...p, hidden: true }]).kg, '2.00')
  assert.deepEqual(totals([p]), [])
  assert.deepEqual(totals(Array(5).fill(p)), ['2026-02,5,5,10.00'])
})
test('Cloud media rejects mismatched formats, truncated clips and text', async () => {
  const { inspect } = await import('./supabase/functions/ward-media/inspect.js')
  for (const mime of ['image/jpeg', 'video/mp4', 'video/webm', 'image/svg+xml'])
    assert.throws(() => inspect(new Uint8Array(112), mime))
  assert.throws(() => inspect(readFileSync('public/app-192.png'), 'image/jpeg'))
})
test('Cloud client has no direct storage write and public build includes privacy controls', () => {
  const js = readFileSync('docs/network.js', 'utf8')
  assert.doesNotMatch(js, /\.upload\(/)
  for (const file of ['privacy.html', 'extras.js', 'sort.js', 'sort.html'])
    assert.equal(
      readFileSync('docs/' + file, 'utf8'),
      readFileSync('public/' + file, 'utf8'),
    )
})
