const $ = (s) => document.querySelector(s)
const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const icon = (name) => '<i data-lucide="' + name + '"></i>'
const icons = () => {
  lucide.createIcons()
  localize()
}
const avatar = (name) =>
  '<span class="avatar">' +
  esc(
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase(),
  ) +
  '</span>'
import { locationFields, explorer, sameWard } from './india.js'
import { comparison, watchVideo } from './features.js'
let region = '*',
  alerts = [],
  subscriptions = [],
  resident = null
import { setBoardUser } from './pickups.js'
import { showJourney } from './journey.js'
let missed = false
const modal = $('#modal')
const kinds = {
  Cleanup: 'leaf',
  Issue: 'flag',
  Idea: 'lightbulb',
  Discussion: 'messages-square',
}
const views = {
  Community: 'house',
  'My ward': 'map-pin',
  'Issue tracker': 'flag',
  Saved: 'bookmark',
  'My posts': 'user-round',
  'Explore India': 'map',
  'Before & after': 'images',
  Following: 'users',
  Notifications: 'bell',
  Hidden: 'eye-off',
}
modal.addEventListener('close', () => {
  if (!modal.open) modal.replaceChildren()
})
let pending = null
let posts = [],
  user = null,
  view = 'Community',
  tab = 'All posts',
  opened = new Set(),
  timer
async function api(route, body) {
  const opts =
    body instanceof FormData
      ? { method: 'POST', body }
      : body
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }
        : {}
  const r = await fetch('/api/' + route, opts)
  const data = await r.json()
  if (r.status === 401 && route !== 'auth') {
    modal.close()
    user = null
    view = 'Community'
    tab = 'All posts'
    opened.clear()
    await refresh()
    auth(false)
  }
  if (!r.ok) throw Error(data.error || 'Could not complete that request.')
  return data
}
function notice(msg) {
  clearTimeout(timer)
  $('#notice').textContent = msg
  $('#notice').hidden = false
  timer = setTimeout(() => ($('#notice').hidden = true), 3500)
}
async function refresh() {
  const data = await api('feed')
  alerts = data.alerts || []
  subscriptions = data.subscriptions || []
  posts = data.posts
  user = data.user
  if (
    !user &&
    [
      'My ward',
      'Saved',
      'Hidden',
      'My posts',
      'Notifications',
      'Following',
      'Review queue',
    ].includes(view)
  ) {
    view = 'Community'
    tab = 'All posts'
    opened.clear()
  }
  render()
}
function time(t) {
  const mins = Math.floor((Date.now() - t) / 60000)
  return mins < 1
    ? 'Just now'
    : mins < 60
      ? mins + 'm ago'
      : mins < 1440
        ? Math.floor(mins / 60) + 'h ago'
        : Math.floor(mins / 1440) + 'd ago'
}
function media(p) {
  if (!p.media) return ''
  return /\.(mp4|webm)$/.test(p.media)
    ? `<video class="media" controls preload="metadata" playsinline src="${p.media}"></video>`
    : `<img class="media" alt="${p.description ? esc(p.description) : p.demo ? 'Illustrative canal cleanup in Kerala' : 'Community photo from ' + esc(p.ward)}" src="${p.media}" data-do="photo" tabindex="0" role="button">`
}
function article(p) {
  const ml =
    document.documentElement.lang === 'ml' ||
    localStorage.getItem('language') === 'ml'
  const marked = (a) => (p.marks.includes(a) ? 'picked' : '')
  return `<article class="card" id="post-${p.id}" data-id="${p.id}">
 <div class="line"><div class="author">${avatar(p.name)}
 <div>${p.author ? `<button class="authorName" data-do="resident">${esc(p.name)}</button>` : '<strong>' + esc(p.name) + '</strong>'}<div class="meta">${icon('map-pin')}${esc(p.ward)}${[
   p.council,
   p.district,
   p.province,
 ]
   .filter(Boolean)
   .map((s) => ' · ' + esc(s))
   .join('')} · ${time(p.created)}${p.demo ? ' · Sample' : ''}</div></div></div>
 <div class="row"><span class="badge ${p.kind}">${icon(kinds[p.kind])}${p.kind}</span>
 <button data-do="more" aria-label="Post options">${icon('ellipsis')}</button></div></div>
 <p>${esc(p.body)}</p>${p.edited ? '<small>Edited · ' + time(p.edited) + '</small>' : ''}
 ${p.after ? comparison(p, esc) : media(p)}
 ${p.mine && p.status && /\.(png|jpg)$/.test(p.media) ? `<button class="quiet" data-do="after">${icon('images')}${p.after ? 'Remove after photo' : 'Add after photo'}</button>` : ''}
 ${p.description ? '<small>' + esc(p.description) + '</small>' : ''}
 ${p.category ? '<div class="meta">' + icon('tag') + esc(p.category) + '</div>' : ''}
 ${p.flags?.length ? `<div class="review"><b>Flagged for review</b>${p.flags.map((f) => '<p>' + esc(f) + '</p>').join('')}<button data-do="dismiss">Dismiss flags</button></div>` : ''}
 ${p.status ? `<div class="line"><p class="meta">Resident update · ${p.status}</p>${p.mine ? '<button class="quiet" data-do="status">Update status</button>' : ''}</div>` : ''}
 ${p.status && !p.demo && p.status !== 'Resolved' ? `<div class="confirmations"><span>${icon('users')}${p.confirmations ?? 0} ${ml ? 'സ്ഥിരീകരണങ്ങൾ' : p.confirmations === 1 ? 'resident confirmation' : 'resident confirmations'}</span>${p.mine ? '' : `<button class="quiet ${marked('confirmIssue')}" data-do="confirmIssue" aria-pressed="${!!marked('confirmIssue')}">${marked('confirmIssue') ? (ml ? 'പിൻവലിക്കുക' : 'Withdraw confirmation') : ml ? 'ഞാനും കണ്ടു' : 'I saw this too'}</button>`}</div>` : ''}
 ${p.status && p.history?.at(-1)?.note ? `<p class="latest"><b>${ml ? 'പുതിയ വിവരം' : 'Latest update'}</b> · ${esc(p.history.at(-1).note)}</p>` : ''}
 ${p.history?.length ? `<details><summary>Issue history</summary><ol><li>Reported · ${time(p.created)}</li>${p.history.map((h) => '<li>' + esc(h.status) + ' · ' + time(h.created) + '<br>' + esc(h.note) + '</li>').join('')}</ol></details>` : ''}
 <div class="actions">
 <button data-do="like" class="${marked('like')}" aria-label="Like" aria-pressed="${!!marked('like')}">${icon('heart')}${p.likes}</button>
 <button data-do="comments" aria-label="Comments">${icon('message-circle')}${p.comments.length}<span class="word">Comments</span></button>
 <button data-do="share">${icon('share-2')} Share</button>
 <button data-do="save" class="${marked('save')}" aria-label="Save" aria-pressed="${!!marked('save')}">${icon('bookmark')}<span class="word">${marked('save') ? 'Saved' : 'Save'}</span></button>
 </div>
 ${
   opened.has(p.id)
     ? `<div class="comments">${p.comments.map((c) => '<p><strong>' + esc(c.name) + '</strong> ' + esc(c.body) + (c.mine || user?.moderator ? '<button class="quiet" data-do="removeComment" data-comment-id="' + c.id + '">Remove</button>' : '') + '</p>').join('')}
 ${user ? '<form class="row" data-comment="' + p.id + '"><input aria-label="Comment" name="body" maxlength="500" placeholder="Add a comment…" required><button class="primary">Send</button></form>' : '<button data-do="login" class="quiet">Log in to comment</button>'}</div>`
     : ''
 }
 </article>`
}
let filters = {}
const keyOf = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase()
function filterIssues(visible, found) {
  const panel = $('#filters')
  panel.hidden = view !== 'Issue tracker'
  if (panel.hidden) return found
  const ml = localStorage.getItem('language') === 'ml'
  const issues = visible.filter((p) => p.status)
  const field = (key, title, items) => {
    if (!items.has(filters[key])) filters[key] = ''
    const opts = Array.from(
      items,
      ([value, text]) =>
        `<option value="${esc(value)}" ${filters[key] === value ? 'selected' : ''}>${esc(text)}</option>`,
    ).join('')
    return `<label>${title}<select data-filter="${key}">${opts}</select></label>`
  }
  const choices = (key, title) =>
    new Map([
      ['', title],
      ...issues
        .map((p) => p[key] || 'Other')
        .sort()
        .map((s) => [keyOf(s), s]),
    ])
  panel.innerHTML =
    field(
      'ward',
      ml ? 'സ്ഥലം' : 'Locality',
      choices('ward', ml ? 'എല്ലാം' : 'All localities'),
    ) +
    field(
      'category',
      ml ? 'ഇനം' : 'Category',
      choices('category', ml ? 'എല്ലാം' : 'All categories'),
    ) +
    field(
      'order',
      ml ? 'ക്രമം' : 'Sort by',
      new Map([
        ['', ml ? 'പുതിയത്' : 'Newest first'],
        ['old', ml ? 'പഴയത്' : 'Oldest first'],
        ['votes', ml ? 'സ്ഥിരീകരണങ്ങൾ' : 'Most confirmed'],
      ]),
    ) +
    `<label class="exclude"><input type="checkbox" data-filter="real" ${filters.real ? 'checked' : ''}>${ml ? 'മാതൃകകൾ ഒഴിവാക്കുക' : 'Hide samples'}</label>`
  const matches = found.filter(
    (p) =>
      (!filters.real || !p.demo) &&
      (!filters.ward || keyOf(p.ward) === filters.ward) &&
      (!filters.category || keyOf(p.category || 'Other') === filters.category),
  )
  if (filters.order === 'old') matches.reverse()
  if (filters.order === 'votes')
    matches.sort((a, b) => (b.confirmations || 0) - (a.confirmations || 0))
  panel.innerHTML += `<div class="line"><strong>${matches.length} ${ml ? 'പരാതികൾ' : matches.length === 1 ? 'report' : 'reports'}</strong><button id="resetIssues">${ml ? 'മായ്ക്കുക' : 'Reset filters'}</button></div>`
  $('#resetIssues').onclick = () => go('Issue tracker')
  return matches
}
$('#filters').onchange = (e) => {
  const key = e.target.dataset.filter
  if (!key) return
  filters[key] = key === 'real' ? e.target.checked : e.target.value
  render()
  document
    .querySelector('[data-filter="' + key + '"]')
    .focus({ preventScroll: true })
}
function navigation(mobile) {
  const groups = [
    [
      'Explore',
      ['Community', 'Issue tracker', 'Explore India', 'Before & after'],
    ],
    ...(user
      ? [
          [
            'Personal',
            [
              'My ward',
              'Notifications',
              'Following',
              'Saved',
              'My posts',
              'Hidden',
            ],
          ],
        ]
      : []),
    ...(user?.moderator ? [['Moderation', ['Review queue']]] : []),
  ]
  const link = (name) =>
    '<button class="' +
    (name === view ? 'chosen' : '') +
    '" data-view="' +
    name +
    '" ' +
    (name === view ? 'aria-current="page"' : '') +
    '>' +
    icon(views[name] || 'shield-check') +
    name +
    '</button>'
  const phone = user
    ? ['Community', 'My ward', 'Issue tracker', 'Saved']
    : ['Community', 'Issue tracker', 'Explore India', 'Before & after']
  const links = groups
    .map(
      ([heading, items]) =>
        '<div class="navGroup"><b>' +
        heading +
        '</b>' +
        items.map(link).join('') +
        '</div>',
    )
    .join('')
  const tools =
    '<div class="navGroup toolsGroup"><button data-do="report">' +
    icon('flag') +
    'Report an issue</button><button data-do="preferences">' +
    icon('sliders-horizontal') +
    'Preferences</button><button data-do="about">' +
    icon('info') +
    'About the pilot</button></div>'
  if (mobile) return '<div class="menuGrid">' + links + '</div>' + tools
  if (!matchMedia('(max-width:720px)').matches)
    return '<div class="desktopNav">' + links + tools + '</div>'
  return (
    '<div class="phoneNav">' +
    phone.map(link).join('') +
    '<button class="moreNav" data-do="menu">' +
    icon('menu') +
    'Menu</button></div>'
  )
}
const preferences = () => ({
  samples: localStorage.getItem('hideSamples') !== 'yes',
  autoplay: localStorage.getItem('autoplay') !== 'off',
})
let shown = 24,
  lastFilter = ''
function render() {
  $('#account').innerHTML = user
    ? `<button data-do="profile">${avatar(user.name)}${esc(user.name.split(' ')[0])}${icon('chevron-down')}</button>`
    : '<button data-do="login">Log in</button><button class="lime" data-do="join">Join community</button>'
  $('#nav').innerHTML = navigation(false)
  $('#title').textContent = view
  $('#tabs').hidden = ['Notifications', 'Before & after'].includes(view)
  const tabs = ['Issue tracker', 'Explore India'].includes(view)
    ? ['All posts', 'Reported', 'In progress', 'Resolved']
    : ['All posts', 'Videos', 'Cleanup', 'Issue', 'Idea', 'Discussion']
  $('#tabs').innerHTML = tabs
    .map(
      (t) =>
        `<button class="${tab === t ? 'active' : ''}" data-tab="${t}">${t === 'Issue' ? 'Issues' : t === 'Idea' ? 'Ideas' : t === 'Cleanup' ? 'Cleanups' : t === 'Discussion' ? 'Discussions' : t}</button>`,
    )
    .join('')
  const q = $('#search').value.trim().toLowerCase()
  showJourney(view === 'Community' && tab === 'All posts' && !q)
  setBoardUser(user?.id || null)
  $('#pickupBoard').hidden = !(
    view === 'My ward' ||
    (view === 'Community' && tab === 'All posts' && !q)
  )
  const available = preferences().samples ? posts : posts.filter((p) => !p.demo)
  const visible =
    view === 'Review queue'
      ? posts
      : available.filter(
          (p) => p.marks.includes('hide') === (view === 'Hidden'),
        )
  const unread = alerts.filter((a) => !a.seen).length
  if (unread)
    for (const el of document.querySelectorAll(
      'nav [data-view="Notifications"],nav .moreNav',
    ))
      el.insertAdjacentHTML('beforeend', '<b class="unread">' + unread + '</b>')
  let found = visible.filter(
    (p) =>
      ({
        'Review queue': p.flags?.length,
        'Explore India': !!p.status,
        'Before & after': !!p.after,
        Following: p.following,
        Resident: p.author === resident,
        Notifications: false,
        Community: true,
        'Issue tracker': p.kind === 'Issue',
        'My posts': p.mine,
        'My ward': sameWard(p, user),
        Saved: p.marks.includes('save'),
        Hidden: true,
      })[view] &&
      (tab === 'All posts' ||
        tab === p.kind ||
        tab === p.status ||
        (tab === 'Videos' && /\.(webm|mp4)$/.test(p.media))) &&
      [
        p.body,
        p.name,
        p.ward,
        p.kind,
        p.category,
        p.description,
        p.district,
        p.province,
        p.council,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
  )
  found = filterIssues(visible, found)
  const extra = $('#extra')
  extra.innerHTML = ''
  if (view === 'Explore India') {
    extra.innerHTML = explorer(found, region)
    if (region !== '*')
      found = found.filter((p) => (p.province || '') === region)
  }
  if (view === 'Following') {
    extra.innerHTML =
      '<div class="card side"><h3>Following · ' +
      subscriptions.length +
      '</h3>' +
      (subscriptions
        .map(
          (u) =>
            '<div class="line"><button data-do="person" data-person="' +
            u.id +
            '">' +
            esc(u.name) +
            '</button><button class="quiet" data-do="unfollow" data-person="' +
            u.id +
            '">Unfollow</button></div>',
        )
        .join('') || 'Choose a resident’s name on a post to follow them.') +
      '</div>'
  }
  if (view === 'Resident') {
    const author = posts.find((p) => p.author === resident)
    const member = subscriptions.find((u) => u.id === resident)
    extra.innerHTML =
      '<div class="card side"><h2>' +
      esc(author?.name || member?.name || 'Resident') +
      '</h2><p>' +
      found.length +
      ' visible posts</p>' +
      (user?.id === resident
        ? ''
        : '<button class="primary" data-person="' +
          resident +
          '" data-do="' +
          (member ? 'unfollow' : 'follow') +
          '">' +
          (member ? 'Unfollow' : 'Follow') +
          '</button>') +
      '</div>'
  }
  if (view === 'Notifications') {
    const events = {
      follow: 'followed you',
      post: 'published a post',
      comment: 'commented on your post',
      status: 'updated an issue you track',
    }
    extra.innerHTML =
      '<div class="card side"><div class="line"><button class="quiet" data-do="reload">Refresh</button><button class="quiet" data-do="read">Mark all read</button></div>' +
      (alerts
        .map(
          (a) =>
            '<button class="alertItem ' +
            (a.seen ? '' : 'newItem') +
            '" data-do="jump" data-pid="' +
            (a.pid || 0) +
            '">' +
            esc(a.name) +
            ' ' +
            events[a.event] +
            ' · ' +
            time(a.created) +
            '</button>',
        )
        .join('') || 'No activity yet.') +
      '</div>'
  }
  const signature = JSON.stringify([view, tab, q, filters, region, resident])
  if (signature !== lastFilter) {
    shown = 24
    lastFilter = signature
  }
  const players = Array.from(document.querySelectorAll('article video')).map(
    (video) => ({
      video,
      id: video.closest('article').id,
      playing: !video.paused,
    }),
  )
  $('#feed').innerHTML =
    (view === 'My ward'
      ? '<p class="side">' +
        esc(
          [user.ward, user.council, user.district, user.province]
            .filter(Boolean)
            .join(' · '),
        ) +
        '</p>'
      : '') +
    (found.slice(0, shown).map(article).join('') ||
      `<div class="card empty"><h2>${view === 'Issue tracker' ? 'No matching reports' : 'No posts here yet'}</h2><p>${view === 'Issue tracker' ? 'Reset filters or choose another status.' : q ? 'Try a different search.' : tab === 'Videos' ? 'Share an MP4 or WebM video from your area.' : 'Browse the community or share a local update.'}</p><button data-view="Community" class="primary">Show all posts</button></div>`)
  if (found.length > shown)
    $('#feed').insertAdjacentHTML(
      'beforeend',
      '<button class="loadMore primary" data-do="loadMore">Load more</button>',
    )
  for (const { video, id, playing } of players) {
    const replacement = document.querySelector('#' + id + ' video')
    if (replacement && replacement.src === video.src) {
      replacement.replaceWith(video)
      if (playing) video.play().catch(() => {})
    }
  }
  if (view === 'Notifications') $('#feed').replaceChildren()
  watchVideo(tab === 'Videos' && found.length > 0, preferences().autoplay)
  document.querySelector('#stats + small').textContent = preferences().samples
    ? 'Local preview · Includes sample posts'
    : 'Local preview · Samples hidden'
  $('#stats').innerHTML = [
    ['messages-square', 'Posts', available.length],
    [
      'flag',
      'Open issues',
      available.filter((p) => p.status && p.status !== 'Resolved').length,
    ],
    [
      'circle-check',
      'Resolved',
      available.filter((p) => p.status === 'Resolved').length,
    ],
  ]
    .map(
      ([i, label, n]) =>
        `<div class="line">${icon(i)}${label}<b>${n}</b></div>`,
    )
    .join('')
  $('#topics').innerHTML = Object.keys(kinds)
    .map((k) => `<button data-topic="${k}">#${k}</button>`)
    .join('')
  icons()
}
function go(v, t = 'All posts') {
  if (
    !user &&
    ![
      'Community',
      'Issue tracker',
      'Explore India',
      'Before & after',
      'Resident',
    ].includes(v)
  ) {
    pending = { view: v }
    return auth(false)
  }
  filters = {}
  region = '*'
  view = v
  tab = t
  $('#search').value = ''
  history.replaceState(null, '', '/')
  render()
  window.scrollTo(0, 0)
}
function popup(title, html) {
  modal.innerHTML = `<div class="line"><h2>${esc(title)}</h2><button data-do="close" aria-label="Close">${icon('x')}</button></div>${html}<div role="alert" id="error"></div>`
  icons()
  if (!modal.open) modal.showModal()
}
const input = (label, name, type = 'text', max = 90, value = '') =>
  `<label>${label}<input name="${name}" type="${type}" maxlength="${max}" required value="${esc(value)}"></label>`
function auth(register) {
  popup(
    register ? 'Join the community' : 'Welcome back',
    `<form data-form="${register ? 'join' : 'login'}">
 <small>Local pilot account. Use a test email and a unique password.</small>
 ${register ? input('Display name', 'name', 'text', 48) + input('Ward or locality', 'ward') + locationFields() : ''}
 ${input('Email', 'email', 'email', 180)}${input('Password · 8+ characters', 'password', 'password', 128)}
 <button class="primary">${register ? 'Create account' : 'Log in'}</button>
 <button type="button" class="quiet" data-do="${register ? 'login' : 'join'}">${register ? 'Already registered? Log in' : 'New here? Join the community'}</button></form>`,
  )
}
function compose(issue) {
  popup(
    issue ? 'Report an issue' : 'Create post',
    `<form data-form="post">
 <label>Post type<select name="kind">${['Discussion', 'Cleanup', 'Idea', 'Issue'].map((k) => '<option ' + (k === (issue ? 'Issue' : tab) ? 'selected' : '') + '>' + k + '</option>').join('')}</select></label>
 <label id="category">Issue category<select name="category">${['Illegal dumping', 'Overflowing bin', 'Missed collection', 'Plastic litter', 'Waste burning', 'Water pollution', 'Damaged bin', 'Other'].map((k) => '<option>' + k + '</option>').join('')}</select></label>
 ${input('Ward or locality', 'ward', 'text', 90, user.ward)}
 ${locationFields(user)}
 <label>Message<textarea required rows="4" name="body" maxlength="1500" placeholder="What’s happening in your area?"></textarea></label>
 <label>Photo or video · up to 30 MB<input type="file" name="media" accept="image/jpeg,image/png,video/mp4,video/webm"></label>
 <div id="preview"></div>
 <small>Visible to everyone on this server. Avoid private addresses, faces and identifying details. Reports stay here and are not sent to officials.</small>
 <button class="primary">Publish</button></form>`,
  )
  const kind = modal.querySelector('[name=kind]')
  kind.onchange = () => ($('#category').hidden = kind.value !== 'Issue')
  kind.onchange()
  if (issue && missed)
    modal.querySelector('[name=category]').value = 'Missed collection'
  missed = false
  modal.querySelector('[name=media]').onchange = (e) => {
    releasePreview()
    const file = e.target.files[0]
    $('#preview').replaceChildren()
    $('#error').textContent = ''
    if (!file) return
    if (file.size > 30 * 1024 * 1024) {
      e.target.value = ''
      $('#error').textContent = 'Choose a file under 30 MB.'
      return
    }
    previewUrl = URL.createObjectURL(file)
    const video = file.type.startsWith('video/')
    $('#preview').innerHTML =
      (video
        ? '<video controls playsinline></video>'
        : '<img alt="Upload preview">') +
      '<label>Media description (optional)<input name="description" maxlength="180"></label>'
    $('#preview').firstChild.src = previewUrl
  }
}
let previewUrl
function releasePreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl)
  previewUrl = null
}
modal.addEventListener('close', releasePreview)
modal.addEventListener('cancel', () => {
  pending = null
})
async function act(b) {
  if (b.dataset.view) {
    if (b.dataset.view === 'Notifications' && user) await refresh()
    if (modal.open) modal.close()
    return go(b.dataset.view)
  }
  if (b.dataset.tab) {
    tab = b.dataset.tab
    render()
    return
  }
  if (b.dataset.topic) return go('Community', b.dataset.topic)
  const a = b.dataset.do,
    p = posts.find((x) => x.id === Number(b.closest('[data-id]')?.dataset.id))
  if (a === 'loadMore') {
    shown += 24
    render()
    return
  }
  if (a === 'preferences') {
    const prefs = preferences()
    return popup(
      'Preferences',
      '<form data-form="preferences"><small>Saved on this browser</small><label class="switchRow">Show sample posts<input type="checkbox" name="samples" ' +
        (prefs.samples ? 'checked' : '') +
        '></label><label class="switchRow">Autoplay muted videos<input type="checkbox" name="autoplay" ' +
        (prefs.autoplay ? 'checked' : '') +
        '></label><button class="primary">Save preferences</button></form>',
    )
  }
  if (a === 'region') {
    region = b.dataset.region
    render()
    return
  }
  if (a === 'resident' || a === 'person') {
    resident = p?.author || Number(b.dataset.person)
    return go('Resident')
  }
  if (a === 'reload') return refresh()
  if (a === 'jump') {
    const pid = Number(b.dataset.pid)
    if (!pid) return notice('A resident followed your posts.')
    const target = posts.find((p) => p.id === pid)
    if (!target || target.marks.includes('hide'))
      return notice('Post hidden or unavailable')
    go('Community')
    reveal(pid)
    return
  }
  if (a === 'report') missed = b.dataset.missed === 'yes'
  if (a === 'close') {
    pending = null
    return modal.close()
  }
  if (a === 'menu') {
    return popup('Menu', navigation(true))
  }
  if (a === 'join' || a === 'login') return auth(a === 'join')
  if (a === 'about')
    return popup(
      'About the pilot',
      '<p>One Ward One Bin is a place for residents across India to share ideas, organise cleanups and track local waste issues.</p><p>Sample posts and the AI-generated cleanup image are illustrative. Resident updates are unverified. This local pilot has no connection to official complaint systems.</p><p>Only share media you have permission to publish. Location metadata is not removed.</p>',
    )
  if (a === 'comments') {
    opened.has(p.id) ? opened.delete(p.id) : opened.add(p.id)
    render()
    if (opened.has(p.id))
      document
        .querySelector('#post-' + p.id + ' .comments')
        .scrollIntoView({ block: 'nearest' })
    return
  }
  if (a === 'photo') return popup(p.ward, media(p))
  if (a === 'share') {
    const url = location.origin + '/#post-' + p.id
    try {
      await navigator.clipboard.writeText(url)
      return notice('Link copied · works on this local server')
    } catch {
      return popup('Local link', '<p>' + esc(url) + '</p>')
    }
  }
  if (!user) {
    pending = ['post', 'report'].includes(a) ? { compose: a } : null
    return auth(false)
  }
  if (a === 'read') {
    if (alerts.length) await api('read', { through: alerts[0].id })
    return refresh()
  }
  if (a === 'follow' || a === 'unfollow') {
    await api('follow', {
      target: Number(b.dataset.person),
      follow: a === 'follow',
    })
    return refresh()
  }
  if (a === 'after')
    return popup(
      p.after ? 'Remove after photo?' : 'Add after photo',
      p.after
        ? `<button class="deep" data-id="${p.id}" data-do="removeAfter">Remove photo permanently</button>`
        : `<form data-form="after" data-id="${p.id}"><label>Use the same angle as the original photo<input name="after" type="file" required accept="image/jpeg,image/png"></label><small>JPG or PNG up to 30 MB. Avoid faces, addresses and location metadata. This will not change the issue status.</small><button class="primary">Publish comparison</button></form>`,
    )
  if (a === 'removeAfter') {
    await api('posts/' + p.id, { action: a })
    modal.close()
    return refresh()
  }
  if (a === 'password')
    return popup(
      'Change password',
      '<form data-form="password">' +
        input('Current password', 'current', 'password', 128) +
        input('New password', 'password', 'password', 128) +
        '<small>Use 8–128 characters. Other sessions will be signed out.</small><button class="primary">Change password</button></form>',
    )
  if (a === 'logoutOthers') {
    await api('logout-others', {})
    modal.close()
    notice('Other sessions signed out')
    return
  }
  if (a === 'edit')
    return popup(
      'Edit post',
      '<form data-form="edit" data-id="' +
        p.id +
        '"><input name="version" type="hidden" value="' +
        (p.edited || 0) +
        '"><label>Message<textarea required name="body" rows="5" maxlength="1500">' +
        esc(p.body) +
        '</textarea></label>' +
        (p.status
          ? '<small>Editing this report clears resident confirmations.</small>'
          : '') +
        '<button class="primary">Save changes</button></form>',
    )
  if (a === 'profile')
    return popup(
      'My profile',
      `<form data-form="profile">
 <small>Account #${user.id} · ${posts.filter((p) => p.mine).length} posts · ${posts.filter((p) => p.marks.includes('save')).length} saved</small>
 ${input('Display name', 'name', 'text', 48, user.name)}
 ${input('Ward or locality', 'ward', 'text', 90, user.ward)}
 ${locationFields(user)}
 <small>Your display name applies to previous posts. Changing your ward only changes your feed and the default for new posts.</small>
 <button class="primary">Save changes</button>
 <button type="button" data-do="password" class="quiet">Change password</button><button type="button" data-do="logoutOthers" class="quiet">Sign out other sessions</button><button type="button" data-do="logout" class="quiet">Log out</button></form>`,
    )
  if (a === 'logout') {
    await api('logout', {})
    modal.close()
    view = 'Community'
    tab = 'All posts'
    opened.clear()
    return refresh()
  }
  if (a === 'post' || a === 'report') return compose(a === 'report')
  if (a === 'more')
    return popup(
      'Post options',
      `<div class="options" data-id="${p.id}">${p.mine ? '<button class="quiet" data-do="edit">Edit post</button>' : '<button class="quiet" data-do="flag">Flag content for review</button>'}<button class="quiet" data-do="hide">${p.marks.includes('hide') ? 'Unhide' : 'Hide'} post</button>${p.mine || user.moderator ? '<button class="quiet" data-do="confirm">Delete post</button>' : ''}</div>`,
    )
  if (a === 'confirm')
    return popup(
      'Delete this post?',
      `<p>Its media and comments will also be removed.</p><div data-id="${p.id}"><button class="deep" data-do="delete">Delete permanently</button></div>`,
    )
  if (a === 'flag')
    return popup(
      'Flag content',
      `<form data-form="flag" data-id="${p.id}"><label>Why should this post or comment be reviewed?<textarea name="body" maxlength="300" required></textarea></label><small>Stored in the local review queue. A moderator must be configured to review flags.</small><button class="primary">Submit flag</button></form>`,
    )
  if (a === 'removeComment') {
    await api('posts/' + p.id, {
      action: a,
      commentId: Number(b.dataset.commentId),
    })
    return refresh()
  }
  if (a === 'status')
    return popup(
      'Resident update',
      `<form data-form="status" data-id="${p.id}"><select name="body" aria-label="Issue status">${['Reported', 'In progress', 'Resolved'].map((s) => '<option ' + (s === p.status ? 'selected' : '') + '>' + s + '</option>').join('')}</select><label>What changed? (optional)<textarea name="note" maxlength="300"></textarea></label><button class="primary">Update status</button></form>`,
    )
  if (
    ['delete', 'like', 'save', 'hide', 'dismiss', 'confirmIssue'].includes(a)
  ) {
    await api('posts/' + p.id, { action: a })
    modal.close()
    await refresh()
  }
}
function fail(e) {
  if (modal.open) $('#error').textContent = e.message
  else notice(e.message)
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do],[data-tab],[data-view],[data-topic]')
  if (b) act(b).catch(fail)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('img')) e.target.click()
})
document.addEventListener('submit', async (e) => {
  if (!e.target.matches('[data-form],[data-comment]')) return
  e.preventDefault()
  const f = e.target,
    d = new FormData(f),
    a = f.dataset.form,
    b = f.querySelector('button')
  b.disabled = true
  try {
    if (a === 'preferences') {
      localStorage.setItem('hideSamples', d.has('samples') ? 'no' : 'yes')
      localStorage.setItem('autoplay', d.has('autoplay') ? 'on' : 'off')
      modal.close()
      render()
      notice('Preferences saved')
      return
    } else if (a === 'edit') {
      await api('posts/' + f.dataset.id, {
        action: 'edit',
        body: d.get('body'),
        version: Number(d.get('version')),
      })
      notice('Post updated')
    } else if (a === 'password') {
      await api('password', Object.fromEntries(d))
      notice('Password changed')
    } else if (f.dataset.comment) {
      if (!user) return auth(false)
      await api('posts/' + f.dataset.comment, {
        action: 'comment',
        body: d.get('body'),
      })
    } else if (a === 'after') {
      await api('posts/' + f.dataset.id + '/after', d)
    } else if (a === 'profile') {
      await api('profile', Object.fromEntries(d))
      notice('Profile updated')
    } else if (a === 'post') {
      if (!d.get('media').size) d.delete('media')
      await api('posts', d)
      view = 'Community'
      tab = 'All posts'
      $('#search').value = ''
      window.scrollTo(0, 0)
    } else if (a === 'status' || a === 'flag') {
      await api('posts/' + f.dataset.id, {
        action: a,
        body: d.get('body'),
        note: d.get('note'),
      })
      if (a === 'flag') notice('Saved to the local review queue')
    } else
      await api('auth', { ...Object.fromEntries(d), register: a === 'join' })
    modal.close()
    await refresh()
    if (a === 'post') notice('Published to the community')
    if ((a === 'login' || a === 'join') && pending) {
      const next = pending
      pending = null
      if (next.view) go(next.view)
      if (next.compose) compose(next.compose === 'report')
    }
  } catch (e) {
    fail(e)
  } finally {
    b.disabled = false
  }
})
$('#search').oninput = render
function reveal(id) {
  const index = posts.findIndex((p) => p.id === id)
  if (index >= shown) {
    shown = index + 1
    render()
  }
  document.getElementById('post-' + id)?.scrollIntoView()
}
function linked() {
  if (/^#post-\d+$/.test(location.hash)) reveal(Number(location.hash.slice(6)))
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && user && !modal.open && view === 'Notifications')
    refresh().catch(fail)
})
matchMedia('(max-width:720px)').addEventListener('change', () => {
  render()
})
refresh().then(linked).catch(fail)
window.onhashchange = linked
