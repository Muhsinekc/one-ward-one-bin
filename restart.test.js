import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'

test('accounts and posts survive restart without duplicating sample posts', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'owob-restart-'))
  async function start() {
    const child = spawn(process.execPath, ['server.js'], {
      env: { ...process.env, DATA_DIR: dir, PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    t.after(() => {
      if (child.exitCode === null && !child.killed) child.kill()
    })
    const [out] = await once(child.stdout, 'data', {
      signal: AbortSignal.timeout(10000),
    })
    return { child, url: out.toString().trim() }
  }
  const { child, url } = await start()
  const res = await fetch(url + '/api/auth', {
    method: 'POST',
    headers: { origin: url, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      register: true,
      name: 'Local resident',
      email: 'restart@example.test',
      ward: 'Sample',
      password: 'temporary-test',
    }),
  })
  const cookie = res.headers.get('set-cookie').split(';')[0]
  const form = new FormData()
  form.set('kind', 'Discussion')
  form.set('ward', 'Sample')
  form.set('body', 'Persistence test')
  assert.equal(
    (
      await fetch(url + '/api/posts', {
        method: 'POST',
        headers: { origin: url, cookie },
        body: form,
      })
    ).status,
    200,
  )
  const exited = once(child, 'exit')
  child.kill()
  await exited
  const after = await start()
  const feed = await (
    await fetch(after.url + '/api/feed', { headers: { cookie } })
  ).json()
  assert.equal(feed.posts.length, 5)
  assert.equal(feed.posts[0].body, 'Persistence test')
  assert.equal(feed.user.name, 'Local resident')
})
