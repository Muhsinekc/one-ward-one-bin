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

import { findItems } from './public/sort-guide.js'
import {
  streamFilter,
  progress,
  witnesses,
  reactions,
  face,
} from './public/community.js'
test('sorting guide uses known items across four languages and avoids unknown matches', () => {
  for (const [word, stream] of [
    ['banana', 0],
    ['केला', 0],
    ['കുപ്പി', 1],
    ['நாப்கின்', 2],
    ['bulb', 3],
    [' NewSpaper ', 1],
  ])
    assert.equal(findItems(word)[0][0], stream)
  assert.deepEqual(findItems('unknown mixture'), [])
  assert.deepEqual(findItems(' '), [])
})
test('community filters keep the server order and separate media types', () => {
  const posts = [
    { kind: 'Issue', saved: true, media: 'photo.jpg' },
    { kind: 'Cleanup', media: 'clip.webm' },
    { kind: 'Idea', media: 'video.mp4' },
    { kind: 'Idea' },
  ]
  for (const [view, index] of [
    ['Photos', [0]],
    ['Videos', [1, 2]],
    ['Cleanups', [1]],
    ['Reports', [0]],
    ['Latest', [0, 1, 2, 3]],
    ['Saved', [0]],
    ['Ideas', [2, 3]],
  ])
    assert.deepEqual(
      streamFilter(posts, view),
      index.map((i) => posts[i]),
    )
})
test('sightings are for other residents on visible open issues only', () => {
  const post = {
    author: 'sample',
    kind: 'Issue',
    stage: 'Assigned',
    sightings: 3,
  }
  assert.match(witnesses(post, false), /I saw this too/)
  assert.doesNotMatch(witnesses(post, true), /I saw this too/)
  for (const delta of [
    { hidden: true },
    { stage: 'Verified' },
    { stage: 'Collected' },
    { kind: 'Cleanup' },
  ])
    assert.equal(witnesses({ ...post, ...delta }, false), '')
  assert.equal(progress({ ...post, kind: 'Idea' }), '')
  assert.equal(progress(post).match(/aria-current="step"/g).length, 1)
  assert.match(
    reactions({ ...post, liked: true }, false),
    /aria-pressed="true" data-action="like"/,
  )
  assert.doesNotMatch(face('<unsafe>'), /&#60;unsafe|<unsafe/)
})
import { mediaKind } from './public/community.js'
test('the post renderer and feed filters agree on uploaded media paths', () => {
  for (const ext of ['jpg', 'png', 'JPEG', 'mp4', 'webm']) {
    const media = 'person/attachment.' + ext
    const expected = ['mp4', 'webm'].includes(ext) ? 'Videos' : 'Photos'
    assert.equal(mediaKind(media), expected)
    assert.equal(streamFilter([{ media }], expected).length, 1)
  }
  assert.equal(mediaKind('photojpg'), null)
  assert.equal(mediaKind(undefined), null)
})

import { readFileSync } from 'node:fs'
import { states } from './public/india.js'
import {
  summarize,
  countWards,
  listing,
  examples,
  inScope,
} from './public/atlas-model.js'

test('map totals roll up from ward to local body, district, state and India without crossing parents', () => {
  const sample = examples(),
    w = sample[0]
  const rows = [
    ...sample,
    { ...w, council: 'Second' },
    { ...w, district: 'Third' },
    { ...w, province: 'Goa' },
  ]
  const scope = {
    province: w.province,
    district: w.district,
    council: w.council,
    ward: 'Ward 01',
  }
  const total = () => {
    const s = summarize(rows, scope)
    return [s.piles.length, s.reports, s.bins.length, s.covered]
  }
  assert.deepEqual(total(), [3, 6, 3, 1])
  delete scope.ward
  assert.deepEqual(total(), [6, 10, 4, 2])
  delete scope.council
  assert.deepEqual(total(), [9, 16, 7, 3])
  delete scope.district
  assert.deepEqual(total(), [12, 22, 10, 4])
  delete scope.province
  assert.deepEqual(total(), [15, 28, 13, 5])
  scope.province = 'Bihar'
  assert.deepEqual(total(), [0, 0, 0, 0])
})
test('nearby public reports grouped in a ward do not create extra sites or hide unpinned bins', () => {
  const [w] = examples()
  const alias = {
    ...w,
    ward: 'Ward 1',
    council: 'Sample',
    bins: [{ pin: null, level: 'Overflowing' }],
  }
  const s = summarize([w, alias], {})
  assert.equal(s.piles.length, 3)
  assert.equal(s.piles[0].n, 6)
  assert.equal(s.reports, 12)
  assert.equal(s.bins.length, 4)
  assert.equal(s.full, 2)
  assert.equal(s.unmapped, 1)
  assert.equal(s.covered, 1)
  assert.ok(!inScope(w, { ward: '10' }))
})
test('directory files match their rolled-up totals and Kerala ward names resolve', () => {
  const read = (id) =>
    JSON.parse(readFileSync('docs/places/' + id + '.json', 'utf8'))
  const index = read('index')
  assert.deepEqual(Object.keys(index).sort(), [...states].sort())
  let n = 0
  for (const regions of Object.values(index)) {
    for (const [id, , total, wards] of regions) {
      if (!total) {
        assert.equal(wards, 0)
        continue
      }
      const places = read(id)
      assert.equal(places.length, total)
      const sum = places.reduce((s, b) => s + listing(b).length, 0)
      assert.equal(sum, wards)
      n += sum
    }
  }
  assert.equal(n, countWards({}, index, []))
  const province = 'Kerala',
    district = 'Kozhikode'
  const [id] = index[province].find((d) => d[1] === district)
  const cities = read(id)
  const city = cities.find((b) => b[0] === 'Kozhikode' && b[1] === 'C')
  assert.ok(city[5]['5'][0])
  assert.equal(
    countWards({ province, district, council: city[0] }, index, cities),
    listing(city).length,
  )
  assert.equal(
    countWards(
      { province, district, council: city[0], ward: '5' },
      index,
      cities,
    ),
    1,
  )
  assert.ok(
    countWards({ province }, index, []) >
      countWards({ province, district }, index, cities),
  )
})
