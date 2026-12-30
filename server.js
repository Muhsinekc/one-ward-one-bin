import { states, validPlace } from './public/india.js'
import { districts } from './public/districts.js'
import { installBoard } from './board.js'
import express from 'express'
import multer from 'multer'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs'
import path from 'node:path'

const app = express(),
  dir = path.resolve(process.env.DATA_DIR || 'data')
mkdirSync(dir, { recursive: true })
const db = new DatabaseSync(path.join(dir, 'community.sqlite'))
const run = (sql, ...args) => db.prepare(sql).run(...args)
const get = (sql, ...args) => db.prepare(sql).get(...args)
const all = (sql, ...args) => db.prepare(sql).all(...args)
const id = () => randomBytes(24).toString('hex')
const hash = promisify(scrypt)
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,salt TEXT,key BLOB,ward TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expiry INTEGER);
CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY,uid INTEGER,name TEXT,ward TEXT,kind TEXT,body TEXT,media TEXT,status TEXT,created INTEGER,likes INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY,pid INTEGER,uid INTEGER,body TEXT);
CREATE TABLE IF NOT EXISTS flags(pid INTEGER,uid INTEGER,reason TEXT,PRIMARY KEY(pid,uid));
CREATE TABLE IF NOT EXISTS details(pid INTEGER PRIMARY KEY,category TEXT,description TEXT);
CREATE TABLE IF NOT EXISTS updates(pid INTEGER,status TEXT,created INTEGER,note TEXT);
CREATE TABLE IF NOT EXISTS follows(uid INTEGER,target INTEGER,PRIMARY KEY(uid,target));
CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY AUTOINCREMENT,recipient INTEGER,actor INTEGER,pid INTEGER,event TEXT,created INTEGER,seen INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS inbox ON activity(recipient,id);
CREATE TABLE IF NOT EXISTS locations(pid INTEGER PRIMARY KEY,district TEXT);
CREATE TABLE IF NOT EXISTS comparisons(pid INTEGER PRIMARY KEY,photo TEXT UNIQUE,created INTEGER);
CREATE TABLE IF NOT EXISTS user_places(uid INTEGER PRIMARY KEY,province TEXT,district TEXT,council TEXT);
CREATE TABLE IF NOT EXISTS post_places(pid INTEGER PRIMARY KEY,province TEXT,council TEXT);
CREATE TABLE IF NOT EXISTS edits(pid INTEGER PRIMARY KEY,edited INTEGER);
CREATE TABLE IF NOT EXISTS garbage(file TEXT PRIMARY KEY);
CREATE INDEX IF NOT EXISTS post_order ON posts(created DESC,id DESC);
CREATE INDEX IF NOT EXISTS comments_by_post ON comments(pid);
CREATE INDEX IF NOT EXISTS followers ON follows(target);
CREATE INDEX IF NOT EXISTS watches ON updates(pid);
CREATE INDEX IF NOT EXISTS account_sessions ON sessions(uid);
CREATE TABLE IF NOT EXISTS marks(pid INTEGER,uid INTEGER,action TEXT,PRIMARY KEY(pid,uid,action));
`)
if (
  !get('SELECT id FROM posts LIMIT 1') &&
  !get('PRAGMA user_version').user_version
) {
  for (const [name, ward, kind, body, media, hours, likes] of [
    [
      'Anjali Menon',
      'Alappuzha',
      'Cleanup',
      'Our Sunday canal cleanup brought 18 neighbours together! We cleared the footpath and collected six sacks of plastic. Who’s joining us next week?',
      '/cleanup.png',
      2,
      42,
    ],
    [
      'Faisal K',
      'Kozhikode',
      'Issue',
      'The collection point near the market is overflowing again. Could we arrange a second pickup on market days?',
      null,
      5,
      13,
    ],
    [
      'Meera Nair',
      'Kochi',
      'Idea',
      'Our apartment started a shelf for reusable glass jars. Has anyone tried something similar for cloth shopping bags?',
      null,
      8,
      23,
    ],
    [
      'Arun Das',
      'Alappuzha',
      'Discussion',
      'What has helped your neighbours remember the dry waste pickup schedule?',
      null,
      24,
      9,
    ],
  ])
    run(
      'INSERT INTO posts VALUES(NULL,NULL,?,?,?,?,?,?,?,?)',
      name,
      ward,
      kind,
      body,
      media,
      kind === 'Issue' ? 'Reported' : '',
      Date.now() - hours * 3600000,
      likes,
    )
}
db.exec('PRAGMA busy_timeout=5000; PRAGMA user_version=2')
const { CODESPACE_NAME, GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN } = process.env
const previewHost =
  process.env.CODESPACES === 'true' && CODESPACE_NAME
    ? CODESPACE_NAME +
      '-' +
      (process.env.PORT ?? 4317) +
      '.' +
      (GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev')
    : null
app.disable('x-powered-by')
app.use((req, res, next) => {
  if (
    req.headers.host !== previewHost &&
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')
  )
    return res.sendStatus(403)
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'Cross-Origin-Resource-Policy': 'same-origin',
  })
  if (
    req.method === 'POST' &&
    !(previewHost && req.headers.origin === 'https://' + previewHost) &&
    !(
      req.headers.host !== previewHost &&
      req.headers.origin === 'http://' + req.headers.host
    )
  )
    return res.sendStatus(403)
  next()
})
app.get('/supabase.js', (req, res) =>
  res.sendFile(
    path.resolve('node_modules/@supabase/supabase-js/dist/umd/supabase.js'),
  ),
)
app.get('/network.html', (req, res) => {
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' https://ogwlouufkyoabdnuccmv.supabase.co; img-src 'self' blob: https://ogwlouufkyoabdnuccmv.supabase.co; media-src 'self' blob: https://ogwlouufkyoabdnuccmv.supabase.co; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  )
  res.set('Referrer-Policy', 'no-referrer')
  res.sendFile(path.resolve('public/network.html'))
})
app.use('/leaflet', express.static('node_modules/leaflet/dist'))
app.get('/map.html', (req, res) => {
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self' https://nominatim.openstreetmap.org; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  )
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.sendFile(path.resolve('public/map.html'))
})
app.use(express.static('public'))
app.get('/icons.js', (req, res) =>
  res.sendFile(path.resolve('node_modules/lucide/dist/umd/lucide.min.js')),
)
app.get('/font.woff2', (req, res) =>
  res.sendFile(
    path.resolve(
      'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
    ),
  ),
)
app.use(express.json({ limit: '12kb' }))
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  req.token = req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1] || ''
  req.user =
    get(
      'SELECT id,name,ward FROM users JOIN sessions ON uid=id WHERE token=? AND expiry>?',
      req.token,
      Date.now(),
    ) || null
  if (req.user)
    Object.assign(
      req.user,
      get(
        'SELECT province,district,council FROM user_places WHERE uid=?',
        req.user.id,
      ),
    )
  if (req.user)
    req.user.moderator = String(req.user.id) === process.env.MODERATOR_ID
  next()
})
function check(ok, message = 'Check your entries', status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status, explained: true })
}
function locationOf(body) {
  const province = body.province?.trim() || '',
    district = body.district?.trim() || '',
    council = body.council?.trim() || ''
  if (!province && !district && !council) return ['', '', '']
  if (
    !('province' in body) &&
    !province &&
    districts.some(([name]) => name === district)
  )
    return ['Kerala', district, '']
  check(
    states.includes(province) && validPlace(district) && validPlace(council),
    'Choose the state, district and local body together, or leave all three empty.',
  )
  return [province, district, council]
}
function field(s, max) {
  check(typeof s === 'string' && s.trim().length > 0 && s.trim().length <= max)
  return s.trim()
}
const attempts = new Map()
function throttle(key) {
  const now = Date.now()
  for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k)
  const window = attempts.get(key) || { count: 0, until: now + 60000 }
  attempts.set(key, window)
  check(++window.count <= 12, 'Too many attempts. Please wait a minute.', 429)
}
app.post('/api/auth', async (req, res) => {
  const { name, ward, password, register } = req.body
  const email = field(req.body.email, 180).toLowerCase()
  check(
    /^\S+@\S+\.\S+$/.test(email) &&
      typeof password === 'string' &&
      password.length >= 8 &&
      password.length <= 128,
    'Use a valid email and an 8–128 character password.',
  )
  throttle(email)
  let u = get('SELECT * FROM users WHERE email=?', email)
  if (register) check(!u, 'Email already registered. Sign in instead.')
  const salt = u?.salt || id(),
    key = await hash(password, salt, 64)
  if (register) {
    const place = locationOf(req.body)
    check(
      !get('SELECT id FROM users WHERE email=?', email),
      'Email already registered. Sign in instead.',
    )
    run(
      'INSERT INTO users VALUES(NULL,?,?,?,?,?)',
      field(name, 48),
      email,
      salt,
      key,
      field(ward, 90),
    )
    u = get('SELECT id FROM users WHERE email=?', email)
    run('INSERT INTO user_places VALUES(?,?,?,?)', u.id, ...place)
  } else
    check(
      u &&
        timingSafeEqual(key, u.key) &&
        get('SELECT id FROM users WHERE id=? AND salt=?', u.id, u.salt),
      'Incorrect email or password.',
      401,
    )
  const token = id()
  run('DELETE FROM sessions WHERE expiry<? OR token=?', Date.now(), req.token)
  run('INSERT INTO sessions VALUES(?,?,?)', token, u.id, Date.now() + 604800000)
  res
    .cookie('sid', token, {
      httpOnly: true,
      secure: Boolean(
        previewHost && req.headers.origin === 'https://' + previewHost,
      ),
      sameSite: 'strict',
      maxAge: 604800000,
    })
    .json({})
})
installBoard(app, db, dir)
app.get('/api/feed', (req, res) => {
  const uid = req.user?.id || 0

  const posts = all(
    `SELECT p.id,p.uid author,p.name,p.ward,p.kind,p.body,p.media,p.status,p.created,
  p.likes+coalesce(m.likes,0) likes,p.uid IS NULL demo,p.uid IS ? mine, f.uid IS NOT NULL following,
  coalesce(pp.province,case when l.district<>'' then 'Kerala' else '' end) province,coalesce(pp.council,'') council,d.category,d.description,coalesce(l.district,'') district,e.edited,
  c.photo,c.created photoTime,coalesce(m.confirmations,0) confirmations
  FROM posts p LEFT JOIN post_places pp ON pp.pid=p.id LEFT JOIN details d ON d.pid=p.id LEFT JOIN locations l ON l.pid=p.id
  LEFT JOIN comparisons c ON c.pid=p.id LEFT JOIN edits e ON e.pid=p.id
  LEFT JOIN follows f ON f.uid=? AND f.target=p.uid
  LEFT JOIN (SELECT pid,sum(action='like') likes,sum(action='confirmIssue') confirmations FROM marks
    WHERE action IN ('like','confirmIssue') GROUP BY pid) m ON m.pid=p.id
  ORDER BY p.created DESC,p.id DESC`,
    uid,
    uid,
  )
  const byId = new Map()
  for (const p of posts) {
    p.following = !!p.following
    p.after = p.photo ? { photo: p.photo, created: p.photoTime } : null
    delete p.photo
    delete p.photoTime
    p.comments = []
    p.marks = []
    if (p.status) p.history = []
    if (req.user?.moderator) p.flags = []
    byId.set(p.id, p)
  }
  for (const { pid, ...comment } of all(
    'SELECT c.pid,c.id,u.name,c.body,c.uid IS ? mine FROM comments c JOIN users u ON u.id=c.uid ORDER BY c.id',
    uid,
  ))
    byId.get(pid)?.comments.push(comment)
  for (const { pid, ...update } of all(
    'SELECT pid,status,created,note FROM updates ORDER BY rowid',
  ))
    byId.get(pid)?.history?.push(update)
  if (uid)
    for (const { pid, action } of all(
      'SELECT pid,action FROM marks WHERE uid=?',
      uid,
    ))
      byId.get(pid)?.marks.push(action)
  if (req.user?.moderator)
    for (const { pid, reason } of all('SELECT pid,reason FROM flags'))
      byId.get(pid)?.flags.push(reason)
  const alerts = uid
    ? all(
        'SELECT a.id,a.pid,a.event,a.created,a.seen,u.name FROM activity a JOIN users u ON u.id=a.actor WHERE a.recipient=? ORDER BY a.id DESC LIMIT 50',
        uid,
      )
    : []
  const subscriptions = uid
    ? all(
        'SELECT id,name FROM users JOIN follows ON target=id WHERE uid=?',
        uid,
      )
    : []
  res.json({ user: req.user, posts, alerts, subscriptions })
})
app.get('/media/:file', (req, res) => {
  if (
    !get(
      'SELECT id FROM posts WHERE media=? UNION SELECT pid FROM comparisons WHERE photo=?',
      '/media/' + req.params.file,
      '/media/' + req.params.file,
    )
  )
    return res.sendStatus(404)
  res.set('Cache-Control', 'no-store').sendFile(req.params.file, { root: dir })
})
app.use('/api', (req, res, next) => {
  check(req.user, 'Sign in to continue.', 401)
  next()
})
function notify(recipient, actor, pid, event) {
  if (recipient && recipient !== actor)
    run(
      'INSERT INTO activity(recipient,actor,pid,event,created) VALUES(?,?,?,?,?)',
      recipient,
      actor,
      pid,
      event,
      Date.now(),
    )
}
// Keep related writes atomic. Queue media removal until the commit is durable.
function cleanMedia() {
  for (const { file } of all('SELECT file FROM garbage')) {
    try {
      unlinkSync(path.join(dir, path.basename(file)))
    } catch (err) {
      if (err.code !== 'ENOENT') continue
    }
    run('DELETE FROM garbage WHERE file=?', file)
  }
}
cleanMedia()
function write(handler) {
  return (req, res) => {
    db.exec('BEGIN IMMEDIATE')
    try {
      handler(req)
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      if (req.newFile)
        try {
          unlinkSync(req.newFile)
        } catch {}
      throw err
    }
    cleanMedia()
    res.json({})
  }
}
app.post('/api/password', async (req, res) => {
  const u = get('SELECT * FROM users WHERE id=?', req.user.id)
  throttle(u.email)
  const { current, password } = req.body
  check(
    typeof current === 'string' &&
      current.length <= 128 &&
      typeof password === 'string' &&
      password.length >= 8 &&
      password.length <= 128 &&
      current !== password,
    'Choose a different password with 8–128 characters.',
  )
  check(
    timingSafeEqual(u.key, await hash(current, u.salt, 64)),
    'Incorrect current password.',
    403,
  )
  const salt = id(),
    key = await hash(password, salt, 64)
  write(() => {
    check(
      get('SELECT uid FROM sessions WHERE token=? AND uid=?', req.token, u.id),
      'Please sign in again.',
      401,
    )
    check(
      run(
        'UPDATE users SET salt=?,key=? WHERE id=? AND salt=?',
        salt,
        key,
        u.id,
        u.salt,
      ).changes,
      'Sign in again.',
      401,
    )
    run('DELETE FROM sessions WHERE uid=? AND token<>?', u.id, req.token)
  })(req, res)
})
app.post(
  '/api/logout-others',
  write((req) => {
    run('DELETE FROM sessions WHERE uid=? AND token<>?', req.user.id, req.token)
  }),
)
app.post('/api/read', (req, res) => {
  check(Number.isSafeInteger(req.body.through))
  run(
    'UPDATE activity SET seen=1 WHERE recipient=? AND id<=?',
    req.user.id,
    req.body.through,
  )
  res.json({})
})
app.post(
  '/api/follow',
  write((req) => {
    const target = req.body.target,
      uid = req.user.id
    check(
      Number.isSafeInteger(target) &&
        target !== uid &&
        get('SELECT id FROM users WHERE id=?', target),
    )
    if (req.body.follow === true) {
      if (run('INSERT OR IGNORE INTO follows VALUES(?,?)', uid, target).changes)
        notify(target, uid, null, 'follow')
    } else if (req.body.follow === false)
      run('DELETE FROM follows WHERE uid=? AND target=?', uid, target)
    else check(false)
  }),
)
app.post(
  '/api/profile',
  write((req) => {
    const name = field(req.body.name, 48),
      ward = field(req.body.ward, 90)
    if ('province' in req.body)
      run(
        'INSERT OR REPLACE INTO user_places VALUES(?,?,?,?)',
        req.user.id,
        ...locationOf(req.body),
      )
    run('UPDATE users SET name=?, ward=? WHERE id=?', name, ward, req.user.id)
    run('UPDATE posts SET name=? WHERE uid=?', name, req.user.id)
  }),
)
app.post('/api/logout', (req, res) => {
  run('DELETE FROM sessions WHERE token=?', req.token)
  res.clearCookie('sid').json({})
})
const upload = multer({
  limits: { fileSize: 30 * 1024 * 1024, files: 1, fields: 10, fieldSize: 8192 },
})
app.post(
  '/api/posts',
  upload.single('media'),
  write((req) => {
    const { kind } = req.body,
      ward = field(req.body.ward, 90),
      body = field(req.body.body, 1500)
    check(['Cleanup', 'Idea', 'Discussion', 'Issue'].includes(kind))
    const category =
      kind === 'Issue' ? field(req.body.category || 'Other', 60) : ''
    const description = req.body.description
      ? field(req.body.description, 180)
      : ''
    const [province, district, council] = locationOf(req.body)
    let media = null
    if (req.file) {
      const b = req.file.buffer
      const ext =
        b.subarray(0, 3).toString('hex') === 'ffd8ff'
          ? 'jpg'
          : b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
            ? 'png'
            : b.subarray(4, 8).toString() === 'ftyp' &&
                req.file.mimetype === 'video/mp4'
              ? 'mp4'
              : b.subarray(0, 4).toString('hex') === '1a45dfa3' &&
                  req.file.mimetype === 'video/webm'
                ? 'webm'
                : null
      check(ext, 'Choose a JPG, PNG, MP4 or WebM file.')
      const file = id() + '.' + ext
      writeFileSync(path.join(dir, file), b, { flag: 'wx' })
      req.newFile = path.join(dir, file)
      media = '/media/' + file
    }
    const inserted = run(
      'INSERT INTO posts VALUES(NULL,?,?,?,?,?,?,?,?,0)',
      req.user.id,
      req.user.name,
      ward,
      kind,
      body,
      media,
      kind === 'Issue' ? 'Reported' : '',
      Date.now(),
    )
    run(
      'INSERT INTO details VALUES(?,?,?)',
      inserted.lastInsertRowid,
      category,
      description,
    )
    run(
      'INSERT INTO post_places VALUES(?,?,?)',
      inserted.lastInsertRowid,
      province,
      council,
    )
    run('INSERT INTO locations VALUES(?,?)', inserted.lastInsertRowid, district)
    for (const f of all('SELECT uid FROM follows WHERE target=?', req.user.id))
      notify(f.uid, req.user.id, inserted.lastInsertRowid, 'post')
  }),
)
app.post(
  '/api/posts/:pid/after',
  upload.single('after'),
  write((req) => {
    const p = get('SELECT * FROM posts WHERE id=?', req.params.pid)
    check(
      p &&
        p.uid === req.user.id &&
        p.kind === 'Issue' &&
        /\.(jpg|png)$/.test(p.media),
      'An original issue photo owned by you is required.',
      403,
    )
    check(
      !get('SELECT pid FROM comparisons WHERE pid=?', p.id),
      'An after photo already exists.',
    )
    const b = req.file?.buffer
    const ext =
      b?.subarray(0, 3).toString('hex') === 'ffd8ff'
        ? 'jpg'
        : b?.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
          ? 'png'
          : null
    check(ext, 'Select a JPG or PNG photo.')
    const file = id() + '.' + ext
    writeFileSync(path.join(dir, file), b, { flag: 'wx' })
    req.newFile = path.join(dir, file)
    run(
      'INSERT INTO comparisons VALUES(?,?,?)',
      p.id,
      '/media/' + file,
      Date.now(),
    )
  }),
)
app.post(
  '/api/posts/:pid',
  write((req) => {
    const { action, body } = req.body,
      uid = req.user.id
    const p = get('SELECT * FROM posts WHERE id=?', req.params.pid)
    check(p, 'Post unavailable.', 404)
    if (action === 'edit') {
      check(p.uid === uid, 'Only the author can edit this post.', 403)
      const message = field(body, 1500)
      check(message !== p.body, 'Change the message before saving.')
      check(
        (get('SELECT edited FROM edits WHERE pid=?', p.id)?.edited || 0) ===
          (req.body.version ?? 0),
        'This post changed. Refresh before editing.',
        409,
      )
      run('UPDATE posts SET body=? WHERE id=?', message, p.id)
      run(
        'INSERT OR REPLACE INTO edits VALUES(?,?)',
        p.id,
        Math.max(Date.now(), (req.body.version || 0) + 1),
      )
      if (p.kind === 'Issue')
        run("DELETE FROM marks WHERE pid=? AND action='confirmIssue'", p.id)
    } else if (action === 'removeAfter') {
      check(p.uid === uid, 'Only the author may remove this photo.', 403)
      const item = get('SELECT photo FROM comparisons WHERE pid=?', p.id)
      check(item)
      run('DELETE FROM comparisons WHERE pid=?', p.id)
      run('INSERT OR IGNORE INTO garbage VALUES(?)', item.photo)
    } else if (action === 'comment') {
      field(body, 500)
      notify(p.uid, uid, p.id, 'comment')
      run(
        'INSERT INTO comments VALUES(NULL,?,?,?)',
        p.id,
        uid,
        field(body, 500),
      )
    } else if (action === 'removeComment') {
      const c = get(
        'SELECT * FROM comments WHERE id=? AND pid=?',
        req.body.commentId,
        p.id,
      )
      check(
        c && (c.uid === uid || req.user.moderator),
        'You cannot remove this comment.',
        403,
      )
      run('DELETE FROM comments WHERE id=?', c.id)
    } else if (action === 'flag') {
      run(
        'INSERT OR REPLACE INTO flags VALUES(?,?,?)',
        p.id,
        uid,
        field(body, 300),
      )
    } else if (action === 'dismiss') {
      check(req.user.moderator, 'Moderator access required.', 403)
      run('DELETE FROM flags WHERE pid=?', p.id)
    } else if (['like', 'save', 'hide', 'confirmIssue'].includes(action)) {
      if (action === 'confirmIssue') {
        check(
          p.kind === 'Issue' && p.uid !== uid && p.uid !== null,
          'Only other residents can confirm a real issue.',
          403,
        )
        check(p.status !== 'Resolved', 'This issue is already resolved.')
      }
      if (
        !run(
          'DELETE FROM marks WHERE pid=? AND uid=? AND action=?',
          p.id,
          uid,
          action,
        ).changes
      )
        run('INSERT INTO marks VALUES(?,?,?)', p.id, uid, action)
    } else {
      check(
        p.uid === uid || (action === 'delete' && req.user.moderator),
        'Only the author can change this post.',
        403,
      )
      if (action === 'delete') {
        const after = get('SELECT photo FROM comparisons WHERE pid=?', p.id)
        if (after) run('INSERT OR IGNORE INTO garbage VALUES(?)', after.photo)
        for (const table of [
          'edits',
          'activity',
          'comparisons',
          'post_places',
          'locations',
          'marks',
          'comments',
          'flags',
          'details',
          'updates',
        ])
          run('DELETE FROM ' + table + ' WHERE pid=?', p.id)
        run('DELETE FROM posts WHERE id=?', p.id)
        if (p.media?.startsWith('/media/'))
          run('INSERT OR IGNORE INTO garbage VALUES(?)', p.media)
      } else {
        check(
          action === 'status' &&
            p.kind === 'Issue' &&
            ['Reported', 'In progress', 'Resolved'].includes(body),
        )
        const note = req.body.note ? field(req.body.note, 300) : ''
        run('INSERT INTO updates VALUES(?,?,?,?)', p.id, body, Date.now(), note)
        run('UPDATE posts SET status=? WHERE id=?', body, p.id)
        for (const watcher of all(
          "SELECT DISTINCT uid FROM marks WHERE pid=? AND action IN ('confirmIssue','save')",
          p.id,
        ))
          notify(watcher.uid, uid, p.id, 'status')
        if (body === 'Resolved')
          run("DELETE FROM marks WHERE pid=? AND action='confirmIssue'", p.id)
      }
    }
  }),
)
app.use((err, req, res, next) =>
  res.status(err.status || 400).json({
    error: err.explained
      ? err.message
      : err instanceof multer.MulterError
        ? 'Upload one file up to 30 MB.'
        : 'Request failed. Check the form and try again.',
  }),
)
const server = app.listen(
  Number(process.env.PORT ?? 4317),
  '127.0.0.1',
  () =>
    server.address() &&
    console.log('http://127.0.0.1:' + server.address().port),
)
export default server
