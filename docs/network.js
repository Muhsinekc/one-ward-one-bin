import {
  glyph,
  paint,
  face,
  compose,
  progress,
  witnesses,
  exploreGuest,
  feedTabs,
  mediaKind,
  streamFilter,
  reactions,
} from './community.js'
let feedView = 'Latest'
import { possibleDuplicate, pushControl } from './device.js'
import { trends, totals, metrics, safety, directory } from './extras.js'
import { invitation, wardName, pending, trialPanel, blocked } from './trial.js'
import { street } from './ward-scene.js'
import { locationFields } from './india.js'
const client = window.supabase.createClient(
  'https://ogwlouufkyoabdnuccmv.supabase.co',
  'sb_publishable_gIYOU1L-2T5Jk20RC9UEpQ_-utJcVWb',
  { auth: { flowType: 'pkce' } },
)
const $ = (s) => document.querySelector(s)
const root = $('#workspace'),
  dialog = $('#editor')
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const action = (id, label, cls = '') =>
  `<button type="button" class="${cls}" data-action="${id}">${esc(label)}</button>`
const field = (label, name, value = '', attrs = '') =>
  `<label>${label}<input required name="${name}" value="${esc(value)}" ${attrs}></label>`
const send = (label) => `<button class="primary">${label}</button>`
const date = (s) =>
  new Date(s).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }) + ' IST'
const where = (w) => [w.council, w.district, w.province].map(esc).join(' · ')
let uid,
  data,
  area,
  tab = 'Feed',
  query = '',
  filter = '',
  messageTimer,
  loadId = 0,
  demo = false
const hosted = document.body.hasAttribute('data-hosted')
let invite = hosted ? invitation(location.hash) : null
function clearInvite() {
  if (invite) {
    invite = null
    history.replaceState(null, '', base)
  }
}
function invitationNotice() {
  return invite
    ? '<div class="sheet"><strong>Ward invitation</strong><p>' +
        esc(wardName(invite)) +
        '</p>Check the details with your organiser before saving. This link does not verify staff access.</div>'
    : ''
}
let atlas, pendingArea, resumePoint, pulse
if (hosted) pulse = await import('./pulse.js')
const base = new URL(hosted ? './' : 'network.html', location.href).href
function toast(s) {
  const box = $('#toast')
  box.textContent = s
  box.hidden = false
  clearTimeout(messageTimer)
  messageTimer = setTimeout(() => (box.hidden = true), 6500)
}
function fail(e) {
  const message = e.message || 'Could not reach the network. Try again.'
  const box = dialog.open ? $('#editor .bad') : $('#authError')
  if (box) box.textContent = message
  else toast(message)
}
function form(title, op, contents, button) {
  dialog.innerHTML = `<div class="between"><h2>${esc(title)}</h2>${action('close', 'Close')}</div><form data-op="${op}">${contents}${send(button)}<p class="bad" role="alert"></p></form>`
  if (!dialog.open) dialog.showModal()
}
function login(mode = 'signin') {
  atlas?.setAccount(null)
  if (uid) {
    pendingArea = null
    resumePoint = null
  }
  pulse?.reset()
  demo = false
  data = null
  area = null
  uid = null
  tab = 'Feed'
  $('#out').hidden = true
  if (hosted) {
    feedView = 'Latest'
    mediaObserver?.disconnect()
    $('#joinTop').hidden = false
    $('#myRoute').hidden = true
    root.innerHTML = `<div class="guestLayout"><section id="guestStream"></section>
    <section id="joinWard"><div class="sheet joinCard">
    <div class="joinIcon">${glyph('users-round')}</div><h2>Join your ward</h2>
    <p>Share a photo, follow a pickup or plan a cleanup with neighbours.</p>${invitationNotice()}
    ${action('register', 'Create account', 'deep')}
    ${action('login', 'Sign in with passkey', 'loginKey')}
    <p id="authError" role="alert"></p>
    <small>Use your device’s screen lock. No email needed.</small>
    ${action('lost', 'Recover account', 'recoverLink')}
    </div>
    <div class="guideLinks sheet"><b>Explore the project</b>
    ${action('tour', 'Preview the dashboard', 'quiet')}
    <a href="trial.html">Field guide ↗</a><a href="privacy.html">Privacy & guidelines ↗</a></div>
    </section></div>`
    exploreGuest($('#guestStream'))
    paint($('#joinWard'))
    if (invite || location.hash === '#joinWard')
      $('#joinWard').scrollIntoView({ block: 'start' })
    return
  }
  const signup = mode === 'signup',
    reset = mode === 'reset'
  root.innerHTML = `<div class="entry"><div class="story"><div><span class="over">ONE WARD ONE BIN &nbsp; / &nbsp; INDIA</span><h1>One country.<br><em>Ward by ward.</em></h1><p>Connect with neighbours, report waste and follow a collection from assignment to verification.</p></div>${street}</div>
 <div class="sheet"><span class="over">SHARED NETWORK</span><h2>${signup ? 'Join your ward' : reset ? 'Reset password' : 'Sign in to your ward'}</h2>
 <p class="muted">Use your network account across devices. Your local login and posts stay on this computer.</p>
 <form data-op="${mode}">${field('Email', 'email', '', 'type="email" autocomplete="email"')}${reset ? '' : field('Password', 'password', '', `type="password" minlength="8" maxlength="128" autocomplete="${signup ? 'new' : 'current'}-password"`)}
 ${signup ? '<small>Use a unique password. Email verification may be restricted during the pilot.</small>' : ''}
 ${send(signup ? 'Create network account' : reset ? 'Send recovery email' : 'Sign in')}</form><p class="bad" id="authError" role="alert"></p>
 <div class="between">${action(signup || reset ? 'signin' : 'signup', signup || reset ? 'Back to sign in' : 'Create account')}${!reset ? action('reset', 'Forgot password?') : ''}</div>
 <hr><p>${action('tour', 'Preview the dashboard', 'quiet')}</p><small>Preview uses sample data only.</small></div></div>`
}
function profile(useInvite = false, preset) {
  const w = { ...(data?.profile || {}), ...(useInvite ? invite : preset) }
  root.innerHTML = `<div class="sheet slim"><span class="over">YOUR WARD</span><h2>Choose your community</h2>${useInvite ? invitationNotice() : ''}<p class="muted">Use the official spelling for each field. Members select their own ward. Do not include a street address.</p>
 <form data-op="profile">${field('Display name', 'name', w.name, 'maxlength="48"')}<label>Short bio<input name="bio" maxlength="240" value="${esc(w.bio)}"></label><label>Public profile photo<input type="file" name="portrait" accept="image/jpeg,image/png"></label>${w.avatar ? '<label><input type="checkbox" name="removePhoto" value="yes"> Remove current photo</label>' : ''}<small>Choose a public name and avoid private details. <a href="privacy.html" target="_blank" rel="noopener">Privacy and terms</a></small>${locationFields(w, true)}${field('Ward number or name', 'ward', w.ward, 'maxlength="64"')}${send('Save and open ward')}${w.name ? action('refresh', 'Cancel') : ''}</form><p id="authError" class="bad"></p></div>`
}
async function rpc(op, args = {}) {
  if (demo) throw Error('This is a read-only preview.')
  const result = await client.rpc('india_network', {
    op,
    arg: { ...(area ? { area } : {}), ...args },
  })
  if (result.error) throw result.error
  return result.data
}
async function refresh() {
  if (demo) return draw()
  const id = ++loadId
  const result = await rpc('feed')
  if (id !== loadId) return
  data = result
  if (data.needsProfile) return profile(!!invite, pendingArea)
  if (invite && !pending(invite, data.profile)) clearInvite()
  if (hosted && location.hash === '#alerts') {
    tab = 'Alerts'
    history.replaceState(null, '', base)
  }
  if (hosted && /^#bin=\d+$/.test(location.hash)) {
    tab = 'Services'
    const id = location.hash.slice(5)
    history.replaceState(null, '', base)
    setTimeout(() => {
      const row = document.getElementById('resource-' + id)
      if (row) {
        row.scrollIntoView({ block: 'center' })
        row.classList.add('selectedBin')
      } else toast('This bin is unavailable in your current ward.')
    }, 50)
  }
  area = data.area.id
  pulse?.connect(client, uid, area, toast, () => {
    if (tab === 'Alerts' && !dialog.open) refresh().catch(fail)
  })
  draw()
  if (resumePoint && !demo && data.area && !dialog.open) {
    const resume = resumePoint
    resumePoint = null
    pendingArea = null
    resume()
  }
}
function preview() {
  if (hosted) {
    $('#joinTop').hidden = true
    $('#myRoute').hidden = true
  }
  demo = true
  tab = 'Operations'
  query = ''
  filter = ''
  uid = 'preview'
  const now = Date.now()
  data = {
    role: 'admin',
    roles: [],
    team: [{ name: 'Collection crew', id: 'demo', role: 'crew' }],
    alerts: [],
    area: {
      ward: 'Demo',
      council: 'Sample local body',
      district: 'Illustrative figures',
      province: 'India',
    },
    posts: ['Reported', 'Assigned', 'Collected', 'Verified'].map(
      (stage, i) => ({
        id: 4 - i,
        version: i,
        created: now - 3600000 * (i + 1),
        name: 'Sample resident',
        kind: 'Issue',
        stage,
        history: [],
        likes: 0,
        message: [
          'Overflow near the market entrance',
          'Missed dry waste pickup on the school road',
          'Plastic litter collected from the canal path',
          'Community recycling point cleared',
        ][i],
        ...(i
          ? { crew_name: 'Collection crew', scheduled: now + (2 - i) * 3600000 }
          : {}),
        ...(i > 1 ? { destination: 'Sample sorting centre', kg: i * 4 } : {}),
      }),
    ),
  }
  draw()
}
function draw() {
  if (!demo) atlas?.setAccount(data)
  const { posts, role, roles, area: w } = data
  if (hosted) {
    $('#myRoute').hidden = demo
    $('#joinTop').hidden = true
  }
  const issues = posts.filter((p) => p.kind === 'Issue')
  const verified = issues.filter((p) => p.stage === 'Verified')
  const labels = [
    'Feed',
    'Following',
    'Saved',
    'Alerts',
    ...(!demo ? ['Safety', 'Services', 'Impact'] : []),
    ...(hosted && !demo ? ['Ward trial'] : []),
    ...(role === 'crew' ? ['My pickups'] : []),
    'Issues',
    ...(hosted ? ['Live map', 'Rankings'] : []),
    ...(demo ? [] : ['My posts']),

    ...(!demo && role === 'admin' ? ['Moderation'] : []),
    ...(role === 'resident' ? [] : ['Operations']),
    ...(role === 'admin' ? ['Team'] : []),
  ]
  if (!labels.includes(tab)) tab = 'Feed'
  root.innerHTML = `${!demo && invite ? invitationNotice() + action('joinWard', 'Review ward change') + action('ignoreInvite', 'Keep current ward') : ''}<div class="lead"><div><span class="over">${demo ? 'READ-ONLY PREVIEW' : esc(role.toUpperCase()) + ' · SHARED WARD'}</span><h1>Ward ${esc(w.ward)}</h1><p>${where(w)}</p></div>
 <div class="inline">${role === 'crew' ? action('shift', 'My pickups · ' + posts.filter((p) => p.crew === uid && p.stage === 'Assigned').length, 'deep') : ''}${demo ? action('signin', 'Exit preview', 'deep') : action('publish', 'New post', 'deep') + action('profile', 'My ward') + action('refresh', 'Refresh')}</div></div>
 ${!demo && roles.length ? `<label>Workspace<select name="area">${[data.profile, ...roles.filter((r) => r.id !== data.profile.id)].map((r) => `<option value="${r.id}" ${r.id === area ? 'selected' : ''}>${esc(r.ward)} · ${where(r)}</option>`).join('')}</select></label>` : ''}
 <div class="navRow">${labels.map((n) => '<button aria-pressed="' + (n === tab) + '" data-tab="' + n + '">' + n + (n === 'Alerts' ? ' (' + data.alerts.filter((a) => !a.seen).length + ')' : '') + '</button>').join('')}</div>
 ${
   tab === 'Operations' || tab === 'Issues'
     ? `<div class="metrics">${[
         ['Open', issues.length - verified.length],
         ['To verify', issues.filter((p) => p.stage === 'Collected').length],
         ['Verified', verified.length],
         [
           'Verified kg',
           Number(verified.reduce((n, p) => n + Number(p.kg), 0).toFixed(2)),
         ],
       ]
         .map(([l, v]) => '<div><strong>' + v + '</strong>' + l + '</div>')
         .join(
           '',
         )}</div><small>Based on the latest ${posts.length} ward posts, up to 500. Times shown in India Standard Time.</small>`
     : ''
 }
 ${demo ? '' : '<details class="wardHelp"><summary>Ward access & recovery</summary><strong>' + (data.managed ? 'Admin verified by project owner' : 'Community ward · no verified admin') + '</strong><div class="toolsRow">' + (!data.managed ? (data.requested ? 'Verification pending' : action('requestAdmin', 'Request admin verification')) : '') + (hosted ? action('backupInfo', 'Account recovery') : '') + '</div><small>Use Report to flag harassment, spam, personal details or an unsafe comment. Reports are reviewed by ward admins when available. Never share private documents or recovery codes.</small></details>'}
 ${hosted && tab === 'Feed' && !demo ? compose(data) + feedTabs(feedView) : ''}
 ${hosted && !demo && tab === 'Feed' ? '<details class="findPosts" ' + (query || filter ? 'open' : '') + '><summary>Search & filter posts</summary>' : ''}
 <div class="filters" ${['Services', 'Impact', 'Safety', 'Team', 'Alerts', 'Live map', 'Rankings', 'Ward trial', 'My pickups'].includes(tab) ? 'hidden' : ''}><input type="search" aria-label="Search ward" placeholder="Search ward posts" value="${esc(query)}"><select aria-label="Collection stage" id="stage"><option value="">All stages</option>${['Reported', 'Assigned', 'Collected', 'Verified'].map((s) => '<option ' + (filter === s ? 'selected' : '') + '>' + s + '</option>').join('')}</select>${tab === 'Operations' ? action('export', 'Export CSV') : ''}</div>
 ${hosted && !demo && tab === 'Feed' ? '</details>' : ''}
${
  !demo && tab === 'Feed'
    ? '<div class="toolsRow">' +
      trends(posts)
        .map(
          ([tag, total]) =>
            '<button type="button" data-action="tag" data-item="' +
            esc(tag) +
            '">' +
            esc(tag) +
            ' · ' +
            total +
            '</button>',
        )
        .join('') +
      '</div>'
    : ''
}
 <div id="entries"></div>
 ${demo ? '' : '<p class="muted">Your member ID · ' + esc(uid) + '<br>Share this ID with your ward administrator only when requesting a crew role. Ward ID · ' + w.id + '</p>'}`
  list()
  if (hosted) {
    const row = root.querySelector('.navRow')
    const current = row?.querySelector('[aria-pressed=true]')
    if (current && row.scrollWidth > row.clientWidth)
      row.scrollLeft =
        current.offsetLeft -
        row.offsetLeft -
        row.clientWidth / 2 +
        current.offsetWidth / 2
    paint(root)
  }
}
function matching() {
  return (
    hosted && tab === 'Feed' && !demo
      ? streamFilter(data.posts, feedView)
      : data.posts
  )
    .filter((p) => {
      if (
        tab === 'My pickups' &&
        (p.crew !== uid || p.stage !== 'Assigned' || p.hidden)
      )
        return false
      if (tab === 'Moderation' && !p.hidden && !p.reasons?.length) return false
      if (['Operations', 'Issues'].includes(tab) && p.kind !== 'Issue')
        return false
      if (tab === 'Operations' && data.role === 'crew' && p.crew !== uid)
        return false
      if (
        (tab === 'My posts' && p.author !== uid) ||
        (tab === 'Saved' && !p.saved) ||
        (tab === 'Following' && !p.following)
      )
        return false
      return (
        (!filter || (p.kind === 'Issue' && p.stage === filter)) &&
        [p.message, p.name, p.crew_name, p.destination, p.id]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())
      )
    })
    .sort((a, b) =>
      ['Operations', 'My pickups'].includes(tab)
        ? (a.stage === 'Verified') - (b.stage === 'Verified') ||
          (Date.parse(a.scheduled) || 0) - (Date.parse(b.scheduled) || 0)
        : 0,
    )
}
let mediaObserver
function list() {
  mediaObserver?.disconnect()
  const box = $('#entries')
  pulse?.leaveMap()
  if (tab === 'Services') {
    box.innerHTML = directory(data, uid)
    return
  }
  if (tab === 'Safety') {
    box.innerHTML = safety(data, uid)
    return
  }
  if (tab === 'Impact') {
    box.innerHTML = metrics(data, uid)
    return
  }
  if (tab === 'Ward trial') return trialPanel(box, data, uid, base)
  if (tab === 'My pickups') {
    const jobs = matching()
    box.innerHTML =
      '<div class="sheet"><h2>My pickups · ' +
      jobs.length +
      '</h2><p>Earliest first · IST. Refresh before starting a stop. Use your phone only when parked. Record measured weight and facility, or return a blocked pickup for review.</p>' +
      action('refresh', 'Refresh assignments') +
      '<p><a href="shift.html" target="_blank" rel="noopener">Open offline pickup log ↗</a></p>' +
      '</div>' +
      (jobs.map(card).join('') ||
        '<p>No active pickups assigned to you in this ward.</p>')
    return
  }
  if (hosted && ['Live map', 'Rankings'].includes(tab))
    return pulse.panel(box, tab, data, demo, uid)
  if (tab === 'Alerts') {
    box.innerHTML =
      action('read', 'Mark all read') +
      (data.alerts
        .map(
          (a) =>
            '<div class="sheet">' +
            (a.seen ? '' : '● ') +
            esc(a.info) +
            ' · ' +
            date(a.created) +
            '</div>',
        )
        .join('') || '<p>No alerts yet.</p>')
    return
  }
  if (tab === 'Team') {
    box.innerHTML =
      '<div class="sheet"><h2>Ward team</h2><p>Crew members can record collections assigned to them. Only ward administrators can verify them.</p>' +
      data.team
        .map(
          (m) =>
            '<div class="between"><p>' +
            esc(m.name) +
            ' · ' +
            m.role +
            '</p>' +
            (!demo && m.role === 'crew'
              ? '<button data-remove="' +
                esc(m.id) +
                '">Remove crew access</button>'
              : '') +
            '</div>',
        )
        .join('') +
      (demo ? '' : action('crew', 'Add crew member', 'deep')) +
      '</div>'
    return
  }
  box.innerHTML =
    matching().map(card).join('') ||
    (hosted && !demo && tab === 'Feed' && !data.posts.length
      ? '<div class="sheet emptyFeed">' +
        glyph('sprout') +
        '<h2>Start the first conversation</h2><p>Share a local recycling tip or suggest a spot for a cleanup. Only use public landmarks.</p>' +
        action('publish', 'Write the first post', 'deep') +
        '</div>'
      : '<div class="sheet"><h2>No matching posts</h2><p>Try another filter or search.</p></div>')
  if (hosted) {
    paint(box)
    if (
      tab === 'Feed' &&
      feedView === 'Photos' &&
      'IntersectionObserver' in window
    ) {
      mediaObserver = new IntersectionObserver((entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting || !target.isConnected) continue
          mediaObserver.unobserve(target)
          loadMedia(target).catch(() => {
            target.innerHTML = action('media', 'Reload photo')
          })
        }
      })
      box
        .querySelectorAll('.postPicture[data-media]')
        .forEach((el) => mediaObserver.observe(el))
    }
  }
}
async function loadMedia(el) {
  const path = el.dataset.media
  const { data, error } = await client.storage
    .from('ward-media')
    .createSignedUrl(path, 600)
  if (error || !data) {
    el.innerHTML = action('media', 'Media unavailable · Retry')
    return
  }
  const video = /\.(webm|mp4)$/.test(path)
  const media = document.createElement(video ? 'video' : 'img')
  media.className = 'media'
  media.src = data.signedUrl
  if (video) {
    media.controls = true
    media.preload = 'metadata'
    media.playsInline = true
    media.onplay = () => {
      for (const video of root.querySelectorAll('video'))
        if (video !== media) video.pause()
    }
    media.onended = () => {
      media.currentTime = 0
    }
  } else {
    media.loading = 'lazy'
    media.alt = 'Resident upload'
  }
  media.onerror = () => {
    el.innerHTML = action('media', 'Reload attachment')
  }
  el.replaceChildren(media)
}
function validPin(pair) {
  if (typeof pair !== 'string' || !/^\d{1,2}\.\d{5},\d{1,2}\.\d{5}$/.test(pair))
    return false
  const [lat, lng] = pair.split(',').map(Number)
  return lat >= 6 && lat <= 37.6 && lng >= 68 && lng <= 97.6
}
function postText(message) {
  const i = message.lastIndexOf('\n📍 ')
  const pin = message.slice(i + 4)
  if (i < 0 || !validPin(pin)) return esc(message)
  return (
    esc(message.slice(0, i)) +
    '<br><a class="pinLink" href="map.html#' +
    pin +
    '" target="_blank" rel="noopener">📍 View public location ↗</a>'
  )
}
async function upload(file, avatar = false) {
  if (file.size > 31457280) throw Error('File exceeds 30 MB.')
  let body = file
  if (file.type.startsWith('image/')) {
    const img = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    const scale = Math.min(
      1,
      (avatar ? 384 : 1920) / Math.max(img.width, img.height),
    )
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    const ctx = canvas.getContext('2d', { alpha: false })
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    img.close()
    body = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.86),
    )
    if (!body) throw Error('Unable to prepare photo')
  }
  const { data, error } = await client.functions.invoke('ward-media', {
    body,
    headers: { 'Content-Type': body.type },
  })
  if (error || !data?.path)
    throw Error(
      error?.context?.status === 429
        ? 'Pilot storage limit reached. Try a smaller file or post text only.'
        : 'Upload failed. Check the connection and use a valid photo, MP4 or WebM.',
    )
  return data.path
}
async function discard(path) {
  if (path && path.startsWith(uid + '/'))
    await client.functions.invoke('ward-media', { body: { discard: path } })
}
function mediaButton(path, label) {
  return (
    '<div data-media="' + esc(path) + '">' + action('media', label) + '</div>'
  )
}
function eventText(p, h) {
  const parent = p.history.find((x) => x.id === h.parent)
  const item = ' data-item="' + h.id + '"'
  return (
    '<div class="traceLine">' +
    (h.parent
      ? '<blockquote>↳ ' +
        esc(parent?.note?.slice(0, 95) || 'Earlier comment') +
        '</blockquote>'
      : '') +
    '<b>' +
    esc(h.name || 'Former member') +
    ' · ' +
    esc(h.kind) +
    '</b><p>' +
    esc(h.note) +
    '</p><small>' +
    date(h.created) +
    '</small>' +
    (h.kind === 'Comment' && !demo
      ? '<div class="toolsRow"><button type="button" data-action="reply"' +
        item +
        '>Reply</button>' +
        (h.mine
          ? '<button type="button" data-action="editComment"' +
            item +
            '>Edit comment</button>'
          : '') +
        '</div>'
      : '') +
    '</div>'
  )
}
async function compare(p) {
  const { data: urls, error } = await client.storage
    .from('ward-media')
    .createSignedUrls([p.media, p.after_photo], 300)
  if (error || urls.some((x) => !x.signedUrl)) throw Error('Photos unavailable')
  dialog.innerHTML =
    action('close', 'Close') +
    '<h2>Before / after</h2><div class="compare"><img alt="Before"><img alt="After"></div><label>Slide to reveal the after photo<input type="range" min="0" max="100" value="50"></label>'
  const imgs = dialog.querySelectorAll('img')
  imgs.forEach((el, i) => (el.src = urls[i].signedUrl))
  const slider = dialog.querySelector('input')
  slider.oninput = () =>
    (imgs[1].style.clipPath = 'inset(0 ' + (100 - slider.value) + '% 0 0)')
  slider.oninput()
  dialog.showModal()
}
function exportTotals() {
  const rows = totals(data.posts)
  if (!rows.length)
    return toast('Monthly totals require at least five reports per month.')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([['Month,Issues,Verified,Verified kg', ...rows].join('\r\n')], {
      type: 'text/csv',
    }),
  )
  a.download = 'monthly-totals.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
async function routeAction(op, b, p) {
  const item = b.dataset.item
  const hidden = '<input type="hidden" name="item" value="' + esc(item) + '">'
  const select = (names) =>
    '<label>Category<select name="kind">' +
    names.map((n) => '<option>' + n + '</option>').join('') +
    '</select></label>'
  active = p || null
  if (op === 'totals') return exportTotals()
  if (op === 'binQR') {
    const { default: qrcode } = await import('./qr.js')
    const qr = qrcode(0, 'M')
    qr.addData(base + '#bin=' + Number(item))
    qr.make()
    dialog.innerHTML =
      action('close', 'Close') +
      '<h2>Bin #' +
      Number(item) +
      '</h2><p>Scan and sign in to the same ward to report its level.</p>' +
      qr.createSvgTag({ cellSize: 5, scalable: true })
    dialog.showModal()
    return
  }
  if (op === 'compare') return compare(p)
  if (op === 'erase')
    return form(
      'Permanently delete account',
      'confirmErase',
      '<label>Type DELETE to remove this account. Confirm your passkey next.<input name="confirm" required pattern="DELETE" autocomplete="off"></label>',
      'Delete permanently',
    )
  if (op === 'signOthers') {
    const { error } = await client.auth.signOut({ scope: 'others' })
    if (error) throw error
    toast('Other sessions signed out.')
    return refresh()
  }
  if (op === 'case')
    return form(
      'Private request',
      op,
      select(['Privacy', 'Complaint', 'Appeal', 'Account help']) + note,
      'Submit privately',
    )
  if (op === 'resource')
    return form(
      'Service directory',
      op,
      select([
        'Bin',
        'Vehicle',
        'Route',
        'Recycling centre',
        'Collection',
        'Organisation',
      ]) +
        field('Public name', 'title', '', 'maxlength="80"') +
        '<label>Window start or expected arrival · IST<input name="when" type="datetime-local"></label><small>Bin locations and capacity levels are public. Only pin a public bin. For routes, list stops in order. Publish only verified public information. Never include private addresses, phone numbers or vehicle plates.</small>' +
        note.replace('500', '375') +
        '<div class="pinTools">' +
        action('pin', 'Add a public service location') +
        '<output id="chosen"></output><span id="clearPin"></span></div><div id="picker"></div>',
      'Publish entry',
    )
  if (op === 'retire')
    return form('Remove this service entry?', op, hidden, 'Remove')
  if (op === 'capacity')
    return form(
      'Update bin #' + item,
      op,
      hidden + select(['Empty', 'Half full', 'Full', 'Overflowing']),
      'Save observation',
    )
  if (op === 'respond')
    return form('Respond to request', op, hidden + note, 'Reply privately')
  if (op === 'ban')
    return form(
      'Suspend posting in this ward',
      op,
      '<small>Members can appeal through Safety.</small>' + note,
      'Suspend',
    )
  if (op === 'editPost' || op === 'editComment') {
    const text =
      op === 'editPost'
        ? p.message
        : p.history.find((x) => String(x.id) === item)?.note
    return form(
      'Edit text',
      op,
      hidden +
        '<label>Text<textarea name="message" required maxlength="' +
        (op === 'editPost' ? 1500 : 500) +
        '">' +
        esc(text) +
        '</textarea></label>' +
        (hosted && op === 'editPost' && p.map_pile
          ? '<label class="mapConsent"><input type="checkbox" name="removePin" value="yes"> Remove this pile from the public map. Ward members can still see the post.</label>'
          : ''),
      'Save changes',
    )
  }
  if (op === 'reply')
    return form(
      'Reply',
      'comment',
      '<input type="hidden" name="parent" value="' + esc(item) + '">' + note,
      'Reply',
    )
  if (op === 'after')
    return form(
      'Add after photo',
      op,
      '<label>Public landmark only<input required type="file" accept="image/jpeg,image/png" name="afterFile"></label>',
      'Save photo',
    )
  if (op === 'startShift' || op === 'endShift') {
    if (op === 'endShift') await pulse?.stop()
    await rpc('shift', { state: op === 'startShift' ? 'start' : 'end' })
  } else if (['unmute', 'restoreMember'].includes(op))
    await rpc(op, { target: item })
  else await rpc(op, { id: p?.id || Number(item) })
  return refresh()
}
function card(p) {
  const mine = p.author === uid,
    issue = p.kind === 'Issue',
    admin = data.role === 'admin'
  let ops = ''
  if (!demo && issue) {
    if (admin && ['Reported', 'Assigned'].includes(p.stage))
      ops += action(
        'assign',
        p.stage === 'Reported' ? 'Assign pickup' : 'Reschedule',
      )
    if (data.role === 'crew' && p.crew === uid && p.stage === 'Assigned')
      ops +=
        action('collect', 'Record collection') +
        action('returnPickup', 'Unable to collect') +
        '<a href="shift.html#' +
        p.id +
        '" target="_blank" rel="noopener">Save offline ↗</a>'
    if (admin && p.stage === 'Collected')
      ops += action('verify', 'Verify receipt')
    if (admin && p.stage !== 'Reported') ops += action('reopen', 'Reopen')
  }
  if (!demo) {
    ops += p.flagged
      ? '<small>Reported for review</small>'
      : action('flag', 'Report')
    if (admin) {
      ops += p.hidden
        ? action('restore', 'Restore post')
        : action('hide', 'Hide post')
      if (p.reasons?.length) ops += action('dismiss', 'Dismiss reports')
    }
  }
  if (!demo) {
    if (hosted && mine && p.map_pile)
      ops += action('withdrawPin', 'Remove public pin')
    if (mine && p.stage === 'Reported') ops += action('editPost', 'Edit')
    if (
      mine &&
      issue &&
      p.stage === 'Assigned' &&
      Date.parse(p.scheduled) < Date.now()
    )
      ops += action('escalate', 'Escalate missed pickup')
    if (!mine && p.author)
      ops +=
        action('mute', 'Mute') +
        action('block', 'Block') +
        (admin ? action('ban', 'Suspend posting') : '')
    if ((admin || mine) && !p.after_photo)
      ops += action('after', 'Add after photo')
    if (
      (!hosted || !['Feed', 'Saved', 'Following', 'My posts'].includes(tab)) &&
      p.kind === 'Cleanup' &&
      Date.parse(p.starts) > Date.now()
    )
      ops += action('attend', p.joined ? 'Leave cleanup' : 'Join cleanup')
    ops +=
      '<a target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' +
      encodeURIComponent(
        'One Ward One Bin · See post #' + p.id + ' in your ward: ' + base,
      ) +
      '">WhatsApp ↗</a>'
  }
  if (hosted && !demo) {
    const comments = p.history.filter((h) => h.kind === 'Comment')
    const social =
      tab === 'Feed' || ['Saved', 'Following', 'My posts'].includes(tab)
    let details =
      ops +
      (admin || (mine && p.stage === 'Reported')
        ? action('delete', 'Delete', 'danger')
        : '')
    if (social)
      ops =
        '<details class="management"><summary>Post options & reporting</summary><div class="toolsRow">' +
        details +
        '</div></details>'
    else ops = '<div class="toolsRow">' + details + '</div>'
    const followup = comments.at(-1)
    return `<article class="sheet wardPost" data-id="${p.id}">
    <div class="postHead">${face(p.name)}<div><strong>${esc(p.name)}</strong><small>#${p.id} · ${date(p.created)}${p.edited ? ' · Edited' : ''}</small></div><span class="chip ${p.stage}">${esc(issue ? p.stage : p.kind)}</span></div>
    ${p.hidden ? '<strong class="bad">Hidden from residents</strong>' : ''}
    ${admin && p.reasons?.length ? '<p class="bad">Reports · ' + p.reasons.map(esc).join(' · ') + '</p>' : ''}
    ${p.bio || p.avatar ? '<details><summary>About this member</summary>' + (p.avatar ? mediaButton(p.avatar, 'Profile photo') : '') + '<small>' + esc(p.bio) + '</small></details>' : ''}
    ${p.starts ? '<p>Cleanup · ' + date(p.starts) + ' · ' + Number(p.participants) + ' attending</p>' : ''}
    ${p.kind === 'Cleanup' && Date.parse(p.starts) > Date.now() && social ? action('attend', p.joined ? 'Leave cleanup' : 'Join cleanup', 'deep') : ''}
    ${blocked(p) ? '<strong class="bad">Returned · Needs reassignment</strong>' : ''}
    <p class="text">${postText(p.message)}</p>
    ${p.stream && p.stream !== 'Unspecified' ? '<small>' + esc(p.stream) + ' waste</small>' : ''}
    ${p.media ? '<div class="postPicture" data-media="' + esc(p.media) + '">' + action('media', mediaKind(p.media) === 'Videos' ? '▶ Load video' : 'View photo') + '</div>' : ''}
    ${p.after_photo ? mediaButton(p.after_photo, 'After photo') + (mediaKind(p.media) === 'Photos' ? action('compare', 'Compare before / after') : '') : ''}
    ${progress(p)}
    ${p.scheduled ? '<p class="traceLine">' + esc(p.crew_name) + ' · ' + date(p.scheduled) + (p.stage === 'Assigned' && new Date(p.scheduled) < new Date() ? ' · Overdue' : '') + '</p>' : ''}
    ${p.kg ? '<p>' + Number(p.kg) + ' kg · ' + esc(p.destination) + '</p>' : ''}
    ${witnesses(p, mine)}
    ${reactions(p, mine)}
    ${followup ? '<p class="lastReply"><strong>' + esc(followup.name || 'Member') + '</strong> ' + esc(followup.note.slice(0, 120)) + '</p>' : ''}
    ${p.history.length ? '<details><summary>Replies & activity (' + p.history.length + ')</summary>' + p.history.map((h) => eventText(p, h)).join('') + '</details>' : ''}
    ${ops}</article>`
  }
  return `<div class="sheet" data-id="${p.id}"><div class="between"><strong>#${p.id} · ${esc(p.name)}</strong><span class="chip ${p.stage}">${issue ? p.stage : p.kind}</span></div>
 ${p.hidden ? '<strong>Hidden from residents</strong>' : ''}
 ${admin && p.reasons?.length ? '<p class="bad">Reports · ' + p.reasons.map(esc).join(' · ') + '</p>' : ''}
${p.avatar ? mediaButton(p.avatar, 'Profile photo') : ''}${p.bio ? '<small>' + esc(p.bio) + '</small>' : ''}
 ${p.starts ? '<p>Cleanup · ' + date(p.starts) + ' IST · ' + p.participants + ' attending</p>' : ''}
 ${p.edited ? '<small>Edited · ' + date(p.edited) + '</small>' : ''}
 ${p.stream && p.stream !== 'Unspecified' ? '<small>' + esc(p.stream) + '</small>' : ''}
  ${blocked(p) ? '<strong class="bad">Returned · Needs reassignment</strong>' : ''}<small>${date(p.created)}</small><p class="text">${postText(p.message)}</p>
 ${p.media ? '<div data-media="' + esc(p.media) + '">' + action('media', /\.(webm|mp4)$/.test(p.media) ? '▶ Load video' : 'Load photo') + '</div>' : ''}
 ${p.after_photo ? mediaButton(p.after_photo, 'After photo') + (/\.(jpg|png)$/.test(p.media) ? action('compare', 'Compare before / after') : '') : ''}
 ${p.scheduled ? '<p class="traceLine">' + esc(p.crew_name) + ' · ' + date(p.scheduled) + (p.stage === 'Assigned' && new Date(p.scheduled) < new Date() ? ' · Overdue' : '') + '</p>' : ''}
 ${p.kg ? '<p>' + p.kg + ' kg · ' + esc(p.destination) + '</p>' : ''}
 ${p.history.length ? '<details><summary>Activity (' + p.history.length + ')</summary>' + p.history.map((h) => eventText(p, h)).join('') + '</details>' : ''}
 ${demo ? '' : '<div class="toolsRow">' + ops + action('like', (p.liked ? 'Unlike' : 'Like') + ' · ' + p.likes) + action('comment', 'Comment') + action('save', p.saved ? 'Unsave' : 'Save') + (!mine && p.author ? action('follow', p.following ? 'Unfollow' : 'Follow') : '') + (admin || (mine && p.stage === 'Reported') ? action('delete', 'Delete', 'danger') : '') + '</div>'}</div>`
}
let active,
  busy = false
const note =
  '<label>Note<textarea name="message" maxlength="500" required></textarea></label>'
function reportForm(op, p) {
  active = p
  if (op === 'returnPickup')
    return form(
      'Return pickup #' + p.id,
      op,
      '<p>This ends the assignment and location sharing for this pickup. Your reason will be visible in ward activity. No weight will be recorded.</p><label>Reason<select required name="reason"><option value="">Choose a reason</option>' +
        [
          'Access blocked',
          'Waste not found',
          'Equipment unavailable',
          'Unsafe to collect',
          'Collection point closed',
          'Other obstacle',
        ]
          .map((s) => '<option>' + s + '</option>')
          .join('') +
        '</select></label>',
      'Return for review',
    )
  if (op === 'flag')
    return form(
      'Report post or comment',
      op,
      '<p>Ward administrators can see the reason. Do not include personal details.' +
        (data.managed
          ? ''
          : ' This ward has no verified administrator yet. Review is pending appointment.') +
        '</p><label>Reason<textarea name="message" required minlength="3" maxlength="400"></textarea></label>',
      'Send report',
    )
  if (['hide', 'restore', 'dismiss'].includes(op))
    return form(
      {
        hide: 'Hide post and comments',
        restore: 'Restore post',
        dismiss: 'Dismiss reports',
      }[op],
      op,
      '<p>This decision will be recorded. It closes current reports.</p>' +
        note,
      'Confirm decision',
    )
  if (op === 'requestAdmin')
    return form(
      'Request admin verification',
      op,
      '<p>The project owner must independently check your identity and authority for this ward. This request does not grant access. Share your member and ward IDs privately with the owner.</p>',
      'Request review',
    )
  if (op === 'publish')
    return form(
      hosted ? 'Post to ' + esc(wardName(data.area)) : 'Post to this ward',
      op,
      '<label>Type<select name="kind"><option>Issue</option><option>Cleanup</option><option>Discussion</option><option>Idea</option></select></label><label>Waste stream<select name="stream"><option>Unspecified</option><option>Wet</option><option>Dry</option><option>Sanitary</option><option>Special</option><option>Mixed</option></select></label><label>Cleanup date and time · IST (for Cleanup only)<input type="datetime-local" name="starts"></label><label>Message<textarea name="message" rows="4" maxlength="1500" required></textarea></label><div class="pinTools">' +
        action('pin', 'Choose a public place on the map') +
        '<output id="chosen"></output><span id="clearPin"></span></div><div id="picker"></div>' +
        (hosted
          ? '<label class="mapConsent"><input type="checkbox" name="mapPile" value="yes"> Show this waste pile on the public map. Anyone can see its approximate location and ward. Pin a public landmark only. The full pin stays in the ward post.</label>'
          : '') +
        '<label>Photo or video · up to 30 MB<input name="file" type="file" accept="image/png,image/jpeg,video/mp4,video/webm"></label><div id="attachment"></div><small>Visible to members who select this ward. Avoid personal addresses, faces and identifying details. Photos are redrawn before upload. Videos may contain location metadata. Remove it before posting.</small>',
      'Publish',
    )
  if (op === 'crew')
    return form(
      'Add crew member',
      op,
      field('Member ID from this ward', 'target', '', 'maxlength="36"') +
        '<label><input type="checkbox" required name="checked" value="yes"> I independently verified this member’s identity and assignment to this ward.</label>',
      'Grant crew access',
    )
  if (op === 'assign') {
    const team = data.team.filter((u) => u.role === 'crew')
    if (!team.length) return toast('Add a crew member in Team first.')
    return form(
      'Schedule collection',
      op,
      '<label>Crew<select name="crew">' +
        team
          .map(
            (u) =>
              '<option value="' +
              esc(u.id) +
              '">' +
              esc(u.name) +
              ' · ' +
              esc(u.id.slice(0, 8)) +
              '</option>',
          )
          .join('') +
        '</select></label>' +
        field(
          'Pickup time in India (IST)',
          'scheduled',
          '',
          'type="datetime-local"',
        ),
      'Assign',
    )
  }
  if (op === 'collect')
    return form(
      'Record collection',
      op,
      field(
        'Weight in kg',
        'kg',
        '',
        'type="number" min=".01" max="999999" step=".01"',
      ) +
        field(
          'Receiving facility',
          'destination',
          '',
          'maxlength="100" minlength="2"',
        ),
      'Record',
    )
  if (op === 'delete')
    return form(
      'Delete this post?',
      op,
      '<p>The post and its activity will be permanently removed.</p>',
      'Delete permanently',
    )
  if (op === 'removeCrew')
    return form(
      'Remove crew access?',
      op,
      '<p>The member will retain their resident account.</p>',
      'Confirm removal',
    )
  form(
    {
      comment: 'Comment',
      verify: 'Receipt or verification note',
      reopen: 'Reason for reopening',
    }[op],
    op,
    note,
    'Submit',
  )
}
function exportCSV() {
  const escape = (v) => {
    const s = String(v ?? '')
    return (
      '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
    )
  }
  const rows = [
    ['ID', 'Status', 'Latest obstacle', 'Pickup IST', 'Crew', 'kg', 'Facility'],
    ...matching().map((p) => [
      p.id,
      p.stage,
      p.history.filter((e) => e.kind === 'Blocked').at(-1)?.note,
      p.scheduled ? date(p.scheduled) : '',
      p.crew_name,
      p.kg,
      p.destination,
    ]),
  ]
  const url = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(escape).join(',')).join('\r\n')], {
      type: 'text/csv',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'ward-collections.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function click(b) {
  const op = b.dataset.action
  if (b.dataset.view && data) {
    filter = ''
    feedView = b.dataset.view
    draw()
    return
  }
  if (op === 'viewWardMap') {
    atlas?.openHome()
    return
  }
  if (op === 'quick') {
    reportForm('publish')
    $('#editor [name=kind]').value = b.dataset.kind
    $('#editor [name=kind]').dispatchEvent(
      new Event('change', { bubbles: true }),
    )
    $('#editor [name=message]').focus()
    return
  }
  if (op === 'pushOn' || op === 'pushOff') {
    await pushControl(client, op === 'pushOn')
    return toast(
      op === 'pushOn' ? 'Device alerts enabled.' : 'Device alerts disabled.',
    )
  }
  if (op === 'tag') {
    feedView = 'Latest'
    query = b.dataset.item
    draw()
    return
  }
  if (op === 'joinWard') {
    pulse?.leaveMap()
    return profile(true)
  }
  if (op === 'ignoreInvite') {
    clearInvite()
    return draw()
  }
  if (op === 'shift') {
    tab = 'My pickups'
    filter = query = ''
    return refresh()
  }
  if (b.dataset.tab) {
    feedView = 'Latest'
    tab = b.dataset.tab
    if (tab === 'Alerts' && !demo) {
      query = ''
      filter = ''
      return refresh()
    }
    query = ''
    filter = ''
    draw()
    return
  }
  if (b.dataset.remove)
    return reportForm('removeCrew', { target: b.dataset.remove })
  if (op === 'media') return loadMedia(b.closest('[data-media]'))
  if (op === 'pin') {
    const box = $('#picker')
    box.innerHTML = box.firstChild
      ? ''
      : '<iframe title="Choose a public landmark" src="map.html?pick' +
        (atlas?.pickerView() || '') +
        '"></iframe>'
    return
  }
  if (op === 'unpin') {
    setPin('')
    return
  }
  if (op === 'detach') {
    $('#editor [name=file]').value = ''
    resetAttachment()
    return
  }
  if (op === 'close') return dialog.close()
  if (op === 'signin' && demo) {
    location.href = base
    return
  }
  if (op === 'tour') {
    preview()
    root.scrollIntoView({ block: 'start' })
    return
  }
  if (op === 'lost')
    return form(
      'Recover account',
      'replaceKey',
      '<p>Enter your saved single-use code. Choose a new passkey to replace the old one. Without a saved code, try your synced passkey.</p><label>Recovery code<input name="recovery" required autocomplete="off" type="password"></label>',
      'Replace passkey',
    )
  if (op === 'backupInfo')
    return form(
      'Prepare for a lost passkey',
      'createCode',
      '<p>Confirm your current passkey to generate a one-time recovery code. Generating a new code invalidates your previous code.</p>',
      'Confirm passkey',
    )
  if (hosted && (op === 'register' || op === 'login')) return authenticate(op)
  if (['signin', 'signup', 'reset'].includes(op)) return login(op)
  if (op === 'profile') {
    pulse?.leaveMap()
    return profile()
  }
  if (op === 'refreshTracker') {
    await refresh()
    dialog.close()
    $('#myRoute').click()
    return
  }
  if (op === 'refresh') {
    resumePoint = null
    atlas?.reload()
    return refresh()
  }
  if (op === 'export') return exportCSV()
  if (op === 'read') {
    if (data.alerts.length) {
      await rpc('read', { through: data.alerts[0].id })
      await refresh()
    }
    return
  }
  const p = data?.posts?.find(
    (x) => x.id === Number(b.closest('[data-id]')?.dataset.id),
  )
  if (
    [
      'totals',
      'binQR',
      'compare',
      'erase',
      'signOthers',
      'case',
      'resource',
      'capacity',
      'retire',
      'respond',
      'ban',
      'editPost',
      'editComment',
      'reply',
      'after',
      'startShift',
      'endShift',
      'unmute',
      'restoreMember',
      'mute',
      'block',
      'attend',
      'escalate',
    ].includes(op)
  )
    return routeAction(op, b, p)
  if (op === 'withdrawPin') {
    if (
      !confirm(
        'Remove the approximate location from the public map? Your ward post and any pickup assignment will stay in place.',
      )
    )
      return
    const { error } = await client.rpc('withdraw_map_pin', { report_id: p.id })
    if (error) throw error
    atlas?.reload()
    await refresh()
    toast('This report no longer shares a public pin.')
    return
  }
  if (op === 'sighting') {
    const result = await rpc('sighting', {
      id: p.id,
      version: p.version,
      observed: !p.sighted,
    })
    p.sighted = !p.sighted
    p.sightings = result.sightings
    const entry = b.closest('.witness')
    entry.outerHTML = witnesses(p, false)
    const el = root.querySelector('[data-id="' + p.id + '"] .witness')
    paint(el)
    el.querySelector('button').focus({ preventScroll: true })
    return
  }
  if (['save', 'like', 'follow'].includes(op)) {
    await rpc(op, { id: p.id })
    return refresh()
  }
  if (op) reportForm(op, p)
}
async function authenticate(op, extra = {}) {
  if (!window.SimpleWebAuthnBrowser?.browserSupportsWebAuthn())
    throw Error('Open this page in a browser that supports passkeys.')
  const request = async (body) => {
    const { data, error } = await client.functions.invoke('ward-passkey', {
      body,
    })
    if (error)
      throw Error(
        error.context?.status === 409
          ? 'Hand over staff duties before deleting the account.'
          : error.context?.status === 429
            ? 'Too many requests. Try again in five minutes.'
            : 'Passkey verification failed. Try signing in again with your saved passkey.',
      )
    return data
  }
  const { id, options } = await request({
    kind: op,
    eraseFor: extra.eraseFor,
    backupFor: extra.backupFor,
  })
  const response = await (
    op === 'register'
      ? window.SimpleWebAuthnBrowser.startRegistration
      : window.SimpleWebAuthnBrowser.startAuthentication
  )({ optionsJSON: options })
  const session = await request({ kind: op, id, response, ...extra })
  if (extra.eraseFor) {
    if (!session.erased) throw Error('Account deletion not confirmed')
    dialog.close()
    await client.auth.signOut({ scope: 'local' })
    location.replace(base)
    return
  }
  if (extra.backupFor) {
    dialog.innerHTML =
      '<h2>Save your recovery code</h2><p>Store it in a safe place away from this device. Anyone with it can take over your account. It will not be shown again.</p><textarea readonly rows="4" aria-label="Recovery code">' +
      esc(session.code) +
      '</textarea>' +
      action('close', 'I saved my code')
    return
  }
  if (dialog.open) dialog.close()
  const { error } = await client.auth.setSession(session)
  if (error) throw error
  return init()
}
async function submit(f) {
  const op = f.dataset.op
  const d = Object.fromEntries(new FormData(f))
  if (op === 'confirmErase' && d.confirm === 'DELETE')
    return authenticate('login', { eraseFor: uid })
  if (op === 'resource') {
    if (d.when) d.when += ':00+05:30'
    if (d.message.trim().length < 2) throw Error('Describe this service.')
    if (validPin($('#chosen').value))
      d.message = d.message.trim() + '\n📍 ' + $('#chosen').value
  }
  if (op === 'after') {
    d.photo = await upload(d.afterFile)
    delete d.afterFile
  }
  if (op === 'createCode') return authenticate('login', { backupFor: uid })
  if (op === 'replaceKey') {
    const recovery = d.recovery.trim().toLowerCase()
    if (!/^([0-9a-f]{8}-){7}[0-9a-f]{8}$/.test(recovery))
      throw Error('Enter the entire saved code with dashes.')
    return authenticate('register', { recovery })
  }
  if (['signin', 'signup', 'reset', 'recover'].includes(op)) {
    const result =
      op === 'signin'
        ? await client.auth.signInWithPassword(d)
        : op === 'signup'
          ? await client.auth.signUp({
              ...d,
              options: { emailRedirectTo: base },
            })
          : op === 'reset'
            ? await client.auth.resetPasswordForEmail(d.email, {
                redirectTo: base + '?recover=1',
              })
            : await client.auth.updateUser({ password: d.password })
    if (result.error) throw result.error
    if (op === 'reset' || (op === 'signup' && !result.data.session)) {
      login()
      toast('Check your email for the link.')
      return
    }
    if (op === 'recover') {
      dialog.close()
      history.replaceState(null, '', base)
    }
    return init()
  }
  if (op === 'profile') {
    if (d.portrait?.size && !d.removePhoto)
      d.avatar = await upload(d.portrait, true)
    delete d.portrait
    await rpc('profile', d)
    if (d.avatar || d.removePhoto) await discard(data?.profile?.avatar)
    pendingArea = null
    clearInvite()
    await pulse?.stop()
    area = null
    tab = 'Feed'
    query = ''
    filter = ''
    return refresh()
  }
  if (op === 'publish') {
    d.message = d.message.trim()
    if (!d.message) throw Error('Describe what happened before publishing.')
    const pin = $('#chosen').value
    if (
      d.mapPile === 'yes' &&
      (d.kind !== 'Issue' || !validPin(pin) || d.message.length < 2)
    )
      throw Error(
        'Describe the waste pile and choose a public location on the map.',
      )
    if (validPin(pin)) d.message += '\n📍 ' + pin
    const match = d.kind === 'Issue' && possibleDuplicate(data.posts, d.message)
    if (
      match &&
      !confirm(
        'Open issue #' +
          match.id +
          ' has the same description or pin. Cancel to check that issue first. Publish a separate report?',
      )
    )
      return
    if (d.message.length > 1500)
      throw Error(
        'Shorten the message by ' +
          (d.message.length - 1500) +
          ' characters to include the pin.',
      )
    if (d.starts) d.starts += ':00+05:30'
    const file = d.file
    delete d.file
    if (file?.size) {
      const preview = $('#attachment img, #attachment video')
      if (!preview || preview.error)
        throw Error(
          'This attachment cannot be read. Remove it or choose another file.',
        )
      if (
        preview.tagName === 'VIDEO'
          ? preview.readyState < 1 || !preview.videoWidth
          : !preview.naturalWidth
      )
        throw Error('Wait for the preview to load or choose another file.')
      const ext = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'video/mp4': 'mp4',
        'video/webm': 'webm',
      }[file.type]
      if (!ext || file.size > 31457280)
        throw Error('Choose a JPG, PNG, MP4 or WebM file up to 30 MB.')
      d.media = await upload(file)
    }
    try {
      await rpc(op, d)
    } catch (e) {
      if (d.media && e.code) await discard(d.media)
      throw e
    }
    tab = 'Feed'
    feedView = 'Latest'
    filter = ''
    query = ''
  } else {
    if (op === 'returnPickup') {
      const { error } = await client.rpc('return_pickup', {
        job: active.id,
        expected: active.version,
        reason: d.reason,
      })
      if (error) throw error
      dialog.close()
      atlas?.reload()
      toast('Returned for review. The ward administrator has been alerted.')
      return refresh()
    }
    if (op === 'assign') d.scheduled += ':00+05:30'
    await rpc(op, {
      ...d,
      id: active?.id,
      version: active?.version,
      target: d.target || active?.target,
    })
    if (op === 'delete' && active.media && active.author === uid)
      await discard(active.media)
    if (op === 'delete' && active.after_photo) await discard(active.after_photo)
  }
  dialog.close()
  if (
    [
      'publish',
      'resource',
      'capacity',
      'retire',
      'editPost',
      'delete',
      'hide',
      'restore',
      'collect',
      'verify',
      'reopen',
      'assign',
    ].includes(op)
  )
    atlas?.reload()
  await refresh()
}
async function guard(button, fn) {
  if (busy) return
  busy = true
  if (button) button.disabled = true
  try {
    await fn()
  } catch (e) {
    fail(e)
  } finally {
    busy = false
    if (button) button.disabled = false
  }
}
function setPin(pair) {
  $('#chosen').value = pair
  $('#clearPin').innerHTML = pair ? action('unpin', 'Remove pin') : ''
  $('#picker').replaceChildren()
}
window.addEventListener('message', (e) => {
  const frame = $('#picker iframe')
  if (
    frame &&
    e.source === frame.contentWindow &&
    e.origin === location.origin &&
    e.data?.type === 'ward-pin' &&
    validPin(e.data.pair)
  )
    setPin(e.data.pair)
})
let attachmentURL
function resetAttachment() {
  if (attachmentURL) URL.revokeObjectURL(attachmentURL)
  attachmentURL = null
  $('#attachment')?.replaceChildren()
}
dialog.addEventListener('close', () => {
  resetAttachment()
  if (!dialog.open) dialog.replaceChildren()
})
dialog.addEventListener('change', (e) => {
  const share = $('#editor [name=mapPile]')
  if (share && e.target.name === 'kind') {
    share.disabled = share.parentElement.hidden = e.target.value !== 'Issue'
    if (share.disabled) share.checked = false
  }
  if (e.target.name !== 'file') return
  resetAttachment()
  const file = e.target.files[0]
  if (!file) return
  const box = $('#attachment')
  if (
    !/^(image\/(jpeg|png)|video\/(mp4|webm))$/.test(file.type) ||
    file.size > 31457280 ||
    !file.size
  ) {
    e.target.value = ''
    box.textContent = 'Choose a JPG, PNG, MP4 or WebM file up to 30 MB.'
    return
  }
  const video = file.type.startsWith('video/')
  const preview = document.createElement(video ? 'video' : 'img')
  if (video) {
    preview.controls = true
    preview.playsInline = true
  } else preview.alt = 'Attachment preview'
  preview.onerror = () => {
    const msg = document.createElement('p')
    msg.className = 'bad'
    msg.textContent =
      'Cannot preview this file. Remove it or choose a different format.'
    if (preview.isConnected) preview.replaceWith(msg)
  }
  preview.src = attachmentURL = URL.createObjectURL(file)
  box.innerHTML = action(
    'detach',
    'Remove attachment · ' + (file.size / 1048576).toFixed(2) + ' MB',
  )
  box.prepend(preview)
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  guard(e.submitter, () => submit(e.target))
})
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[type=button],[data-tab],[data-remove]')
  if (b && (root.contains(b) || dialog.contains(b)) && !b.closest('#pulseMap'))
    guard(b, () => click(b))
})
root.addEventListener('input', (e) => {
  if (e.target.type === 'search') {
    query = e.target.value
    list()
  }
})
root.addEventListener('change', (e) => {
  if (e.target.id === 'stage') {
    filter = e.target.value
    list()
  }
  if (e.target.name === 'area') {
    pulse?.leaveMap()
    area = Number(e.target.value)
    tab = 'Feed'
    filter = ''
    query = ''
    refresh().catch(fail)
  }
})
$('#out').onclick = () =>
  guard($('#out'), async () => {
    await pulse?.stop()
    if (hosted)
      await Promise.race([
        pushControl(client, false, true).catch(() => {}),
        new Promise((done) => setTimeout(done, 2500)),
      ])
    const { error } = await client.auth.signOut({ scope: 'local' })
    if (error) throw error
    loadId++
    login()
  })
async function init() {
  const {
    data: { session },
    error,
  } = await client.auth.getSession()
  if (error) throw error
  if (!session) return login()
  uid = session.user.id
  $('#out').hidden = false
  if (hosted) $('#joinTop').hidden = true
  if (!hosted && new URLSearchParams(location.search).get('recover'))
    return form(
      'New password',
      'recover',
      field('New password', 'password', '', 'type="password" minlength="8"'),
      'Update password',
    )
  await refresh()
}
window.addEventListener('hashchange', () => {
  if (!hosted || !location.hash.startsWith('#join=')) return
  invite = invitation(location.hash)
  if (!dialog.open && !demo) {
    if (!uid) login()
    else refresh().catch(fail)
  }
})
if (new URLSearchParams(location.search).get('preview') === '1') preview()
else
  init().catch((e) => {
    login()
    fail(e)
  })

if (hosted) {
  const initAtlas = async () => {
    const { mountAtlas } = await import('./atlas.js')
    const { inScope, scopeName } = await import('./atlas-model.js')
    const openPile = (pair) => {
      reportForm('publish')
      $('#editor h2').textContent = 'Report waste · ' + wardName(data.area)
      const kind = $('#editor [name=kind]')
      kind.closest('label').hidden = true
      $('#editor [name=starts]').closest('label').hidden = true
      $('#editor [name=mapPile]').required = true
      $('#editor [name=message]').placeholder =
        'What is piled up? Describe the nearest public landmark.'

      if (validPin(pair)) setPin(pair)
      else $('#editor [data-action=pin]').click()
    }
    atlas = mountAtlas(client, {
      report(scope, pair) {
        if (demo) {
          toast('Sign in to report a waste pile. The preview is read-only.')
          return
        }
        resumePoint = null
        const resumeDraft = () => {
          if (!validPin(pair)) return
          const pickedAt = Date.now()
          resumePoint = () => {
            if (Date.now() - pickedAt > 600000 || !inScope(data.area, scope)) {
              toast('Confirm your ward and select the public landmark again.')
              return
            }
            openPile(pair)
          }
        }
        if (!uid || !data?.area) {
          resumeDraft()
          pendingArea = scope
          if (data?.needsProfile && !invite) profile(false, scope)
          ;($('#joinWard') || root).scrollIntoView({ block: 'center' })
          toast(
            uid
              ? 'Save your ward first.'
              : 'Join your ward to report a public waste pile.',
          )
          return
        }
        if (!inScope(data.area, scope)) {
          if (
            !confirm(
              'Your posting ward is ' +
                wardName(data.area) +
                '. Review your profile for ' +
                scopeName(scope) +
                ' before posting here?',
            )
          )
            return
          resumeDraft()
          profile(false, scope)
          root.scrollIntoView({ block: 'start' })
          return
        }
        openPile(pair)
      },
      bin(scope, pair) {
        if (data?.role !== 'admin' || !inScope(data.area, scope)) return
        routeAction('resource', { dataset: {} }, null)
          .then(() => {
            if (validPin(pair)) setPin(pair)
          })
          .catch(fail)
      },
    })
    if (!demo && data?.area) atlas?.setAccount(data)
  }
  const showMap = () =>
    initAtlas().catch(() => {
      $('#atlas').textContent =
        'The public map could not load. Reload to retry. Ward tools are available below.'
    })
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', showMap, { once: true })
  else showMap()
  $('#myRoute').onclick = () => {
    if (!data?.posts || demo) return
    const jobs = data.posts.filter(
      (p) =>
        p.kind === 'Issue' &&
        !p.hidden &&
        (p.author === uid || p.saved || p.crew === uid),
    )
    const slots = (data.resources || [])
      .filter(
        (r) =>
          ['Route', 'Collection'].includes(r.kind) &&
          Date.parse(r.slot) >= Date.now(),
      )
      .slice(0, 3)
    dialog.innerHTML =
      '<div class="between"><h2>My pickup tracker</h2>' +
      action('close', 'Close') +
      '</div><p>Latest recorded stages for your reports, saved pickups and assigned stops. Times are in IST.</p>' +
      (slots.length
        ? '<h3>Upcoming in your ward</h3>' +
          slots
            .map((r) => '<p>' + esc(r.title) + ' · ' + date(r.slot) + '</p>')
            .join('')
        : '') +
      (jobs
        .map(
          (p) =>
            '<div class="ticket"><b>#' +
            p.id +
            ' · ' +
            esc(p.message.split('📍')[0].slice(0, 96)) +
            '</b>' +
            progress(p) +
            (p.scheduled
              ? '<p>Scheduled · ' + date(p.scheduled) + '</p>'
              : '') +
            (p.kg
              ? '<p>' + Number(p.kg) + ' kg · ' + esc(p.destination) + '</p>'
              : '') +
            '</div>',
        )
        .join('') ||
        '<p>Save a report or post an issue to track it here.</p>') +
      action('refreshTracker', 'Refresh status', 'deep')
    dialog.showModal()
    paint(dialog)
  }
}
