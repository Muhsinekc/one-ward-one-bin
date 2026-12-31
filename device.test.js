import { test } from 'node:test'
import assert from 'node:assert/strict'
import { possibleDuplicate, pushControl } from './public/device.js'
import { servicePins } from './public/pulse.js'

test('duplicate hints handle normalized messages, active pins and separate locations', () => {
  const pin = '\n📍 18.02000,75.60001'
  const open = {
    kind: 'Issue',
    stage: 'Assigned',
    message: 'Mixed  waste' + pin,
  }
  const rows = [
    { ...open, hidden: true },
    { ...open, stage: 'Verified' },
    { ...open, kind: 'Idea' },
  ]
  assert.equal(possibleDuplicate(rows, open.message), undefined)
  rows.push(open)
  assert.equal(possibleDuplicate(rows, 'mixed waste'), open)
  assert.equal(possibleDuplicate(rows, 'Another issue' + pin), open)
  assert.equal(
    possibleDuplicate(rows, 'Mixed waste' + pin.replace('18', '19')),
    undefined,
  )
})
test('service pins use in-range coordinates and fixed layers', () => {
  const detail = 'Public site\n📍 18.02000,75.60001'
  const pins = servicePins([
    { kind: 'Bin', detail, title: 'Market', capacity: 'Full' },
    { kind: 'Recycling centre', detail },
    { kind: 'Route', detail },
    { kind: 'Bin', detail: detail.replace('18', '75') },
    { kind: 'Bin', detail: 'No pin' },
  ])
  assert.deepEqual(
    pins.map((p) => p.group),
    ['Bins', 'Recycling', 'Other services'],
  )
  assert.equal(pins[0].label, 'Bin · Market · Full')
  assert.equal(pins[0].lat, 18.02)
})
test('push needs explicit browser permission and detaches on opt-out', async (t) => {
  let sub = null,
    allowed = false
  const log = []
  const client = {
    functions: {
      invoke: async (slug, { body }) => {
        assert.equal(slug, 'ward-push')
        log.push(body.op)
        return { data: { key: 'AQI' } }
      },
    },
  }
  const manager = {
    getSubscription: async () => sub,
    subscribe: async (options) => {
      assert.equal(options.userVisibleOnly, true)
      return (sub = {
        toJSON: () => ({}),
        unsubscribe: async () => {
          sub = null
          return true
        },
      })
    },
  }
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: async () => ({ active: true, pushManager: manager }),
    },
  })
  globalThis.window = { PushManager: true, Notification: true }
  globalThis.Notification = {
    requestPermission: async () => (allowed ? 'granted' : 'denied'),
  }
  t.after(() => {
    delete navigator.serviceWorker
    delete globalThis.window
    delete globalThis.Notification
  })
  await assert.rejects(pushControl(client, true), /settings/)
  assert.deepEqual(log, [])
  allowed = true
  await pushControl(client, true)
  await pushControl(client, false)
  assert.deepEqual(log, ['key', 'on', 'off'])
  assert.equal(sub, null)
})
import { save, verify } from './scripts/checkpoint.js'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('checkpoint excludes repositories, deduplicates media and detects changed files', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'owob-check-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = 'abcababc-abab-1234-2345-abcdef123456/example.jpg'
  const snapshot = {
    content: {
      people: [{ avatar: file }],
      posts: [{ media: file }],
      wards: [],
    },
  }
  await assert.rejects(
    save(process.cwd(), snapshot, () => Buffer.from('x')),
    /outside version control/,
  )
  const out = await save(dir, snapshot, () => Buffer.from('fixture'))
  assert.equal(verify(out), 1)
  writeFileSync(join(out, 'media', '0'), 'corrupt')
  assert.throws(() => verify(out), /Media check/)
})
