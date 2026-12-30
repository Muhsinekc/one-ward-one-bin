import { readFileSync, existsSync } from 'node:fs'
import { states, validPlace, norm } from './public/india.js'
import { createHash, createHmac } from 'node:crypto'
import { join } from 'node:path'
import { districts } from './public/districts.js'

// Public API identifier only. The independent installation credential stays on the server.
const endpoint =
  'https://ogwlouufkyoabdnuccmv.supabase.co/rest/v1/rpc/ward_pickups'
const apikey = 'sb_publishable_gIYOU1L-2T5Jk20RC9UEpQ_-utJcVWb'
export function installBoard(app, db, dir) {
  const file = join(dir, 'board.token')
  const token = existsSync(file) ? readFileSync(file, 'utf8').trim() : ''
  const shared = /^[a-f0-9]{64}$/.test(token)
  db.exec(
    'CREATE TABLE IF NOT EXISTS local_board(place TEXT, reporter INTEGER,state TEXT,observed INTEGER,PRIMARY KEY(place,reporter))',
  )
  app.get('/api/board', (req, res) => res.json({ shared }))
  app.post('/api/board', async (req, res) => {
    const { district, council, ward, state = null } = req.body || {}
    const province =
      req.body?.province ??
      (districts.some(([n]) => n === district) ? 'Kerala' : '')
    const code = norm(ward)
    const place =
      typeof council === 'string' ? council.trim().replace(/\s+/g, ' ') : ''
    if (
      !states.includes(province) ||
      !validPlace(district) ||
      !validPlace(place) ||
      !['number', 'string'].includes(typeof ward) ||
      !code ||
      code.length > 40 ||
      !/[\p{L}\p{N}]/u.test(code) ||
      !/^[\p{L}\p{M}\p{N} .()'-]+$/u.test(code) ||
      (/^\d+$/.test(code) && Number(code) < 1) ||
      ![null, 'seen', 'collected', 'missed', 'withdraw'].includes(state)
    )
      return res
        .status(400)
        .json({ error: 'Choose a state or UT, district, local body and ward.' })
    const uid = req.user?.id
    if (state && !uid)
      return res.status(401).json({ error: 'Sign in to contribute a report.' })
    const legacyDistrict = districts.find(
      ([n]) => norm(n) === norm(district),
    )?.[0]
    const legacy =
      province === 'Kerala' && legacyDistrict && /^[1-9]\d{0,2}$/.test(code)
    const key = legacy
      ? JSON.stringify([legacyDistrict, place.toLowerCase(), Number(code)])
      : JSON.stringify([province, norm(district), norm(place), code])
    const area = legacy
      ? legacyDistrict
      : 'IN' + createHash('sha256').update(key).digest('hex').slice(0, 28)
    if (shared) {
      const reporter = uid
        ? createHmac('sha256', token)
            .update(key + ':' + uid)
            .digest('hex')
        : null
      try {
        const r = await fetch(endpoint, {
          method: 'POST',
          redirect: 'error',
          headers: { apikey, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            access_token: token,
            area,
            local_body: place,
            ward_no: legacy ? Number(code) : 1,
            reporter,
            update_to: state,
          }),
          signal: AbortSignal.timeout(9000),
        })
        if (!r.ok) throw Error('Board unavailable')
        const result = await r.json()
        return res.json({
          shared,
          seen: result.seen,
          collected: result.collected,
          missed: result.missed,
          latest: result.latest,
          mine: result.mine,
        })
      } catch {
        return res.status(503).json({
          error:
            'The shared board is unavailable. Check again before retrying.',
        })
      }
    }
    if (state === 'withdraw')
      db.prepare('DELETE FROM local_board WHERE place=? AND reporter=?').run(
        key,
        uid,
      )
    else if (state)
      db.prepare('INSERT OR REPLACE INTO local_board VALUES(?,?,?,?)').run(
        key,
        uid,
        state,
        Date.now(),
      )
    const counts = {
      shared,
      seen: 0,
      collected: 0,
      missed: 0,
      mine: null,
      latest: null,
    }
    for (const row of db
      .prepare(
        'SELECT * FROM local_board WHERE place=? AND observed>=? ORDER BY observed',
      )
      .all(key, Date.now() - 86400000)) {
      counts[row.state]++
      if (row.reporter === uid) counts.mine = row.state
      counts.latest = new Date(row.observed).toISOString()
    }
    res.json(counts)
  })
}
