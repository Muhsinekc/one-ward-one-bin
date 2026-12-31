import { states, sameWard } from './india.js'
const fields = ['province', 'district', 'council', 'ward']
export function inviteLink(base, w) {
  const url = new URL(base)
  url.search = ''
  url.hash =
    'join=' + new URLSearchParams(fields.map((k) => [k, w[k]])).toString()
  return url.href
}
export function invitation(hash) {
  if (!hash.startsWith('#join=') || hash.length > 3200) return null
  const params = new URLSearchParams(hash.slice(6))
  const w = Object.fromEntries(fields.map((k) => [k, params.get(k)?.trim()]))
  if (
    !states.includes(w.province) ||
    fields.some(
      (k) =>
        !w[k] ||
        w[k].length > 64 ||
        /[<>\u0000-\u001f\u202a-\u202e]/u.test(w[k]),
    )
  )
    return null
  if (w.council.length < 2 || w.district.length < 2) return null
  return w
}
export function pending(w, profile) {
  return w && (!profile || !sameWard(w, profile))
}
export const wardName = (w) =>
  [w.province, w.district, w.council, 'Ward ' + w.ward].join(' · ')
export function blocked(p) {
  return (
    p.stage === 'Reported' &&
    p.history?.filter((e) => e.kind !== 'Comment').at(-1)?.kind === 'Blocked'
  )
}
export function snapshot(posts, now = Date.now()) {
  const issues = posts.filter((p) => p.kind === 'Issue' && !p.hidden)
  const count = (stage) => issues.filter((p) => p.stage === stage).length
  return {
    total: issues.length,
    returned: issues.filter(blocked).length,
    open: count('Reported'),
    assigned: count('Assigned'),
    overdue: issues.filter(
      (p) =>
        p.stage === 'Assigned' && p.scheduled && Date.parse(p.scheduled) < now,
    ).length,
    waiting: count('Collected'),
    verified: count('Verified'),
  }
}
export function wardSetup(data, now = Date.now()) {
  const admin = data.role === 'admin'
  const bins = (data.resources || []).filter((r) => r.kind === 'Bin')
  const pinned = bins.filter((r) => {
    const match = /📍 (\d{1,2}\.\d{5}),(\d{1,2}\.\d{5})$/.exec(r.detail || '')
    return (
      match &&
      +match[1] >= 6 &&
      +match[1] <= 37.6 &&
      +match[2] >= 68 &&
      +match[2] <= 97.6
    )
  }).length
  const slots = (data.resources || []).filter(
    (r) => ['Route', 'Collection'].includes(r.kind) && Date.parse(r.slot) > now,
  ).length
  const team = admin
    ? (data.team || []).filter((r) => r.role === 'crew').length
    : null
  const pending = admin
    ? (data.cases || []).filter((r) => !r.response).length
    : null
  return {
    admin,
    managed: !!data.managed,
    requested: !!data.requested,
    team,
    bins: bins.length,
    pinned,
    slots,
    pending,
  }
}
function setupPanel(data) {
  const s = wardSetup(data)
  const tab = (name, label = name) =>
    '<button type="button" data-tab="' + name + '">' + label + ' →</button>'
  const action = (name, label) =>
    '<button type="button" data-action="' + name + '">' + label + ' →</button>'
  const item = (done, label, link) =>
    '<li class="' +
    (done ? 'recorded' : 'needed') +
    '"><span>' +
    (done ? '✓' : '!') +
    '</span><div>' +
    label +
    '</div>' +
    link +
    '</li>'
  const role = s.managed
    ? 'Verified ward administrator'
    : s.requested
      ? 'Admin request pending owner review'
      : 'No verified ward administrator'
  return (
    '<section class="setupList"><h3>Ward setup</h3><ul>' +
    item(
      s.managed,
      role,
      s.admin
        ? tab('Team')
        : s.managed || s.requested
          ? ''
          : action('requestAdmin', 'Request review'),
    ) +
    (s.admin
      ? item(
          s.team > 0,
          s.team ? s.team + ' approved crew' : 'No crew assigned',
          tab('Team'),
        )
      : '') +
    item(
      s.pinned > 0,
      s.bins
        ? s.pinned + ' of ' + s.bins + ' bins mapped'
        : 'No registered bins',
      action('viewWardMap', 'Map'),
    ) +
    item(
      s.slots > 0,
      s.slots
        ? 'Upcoming collection window recorded'
        : 'No upcoming pickup window',
      tab('Services'),
    ) +
    (s.admin
      ? item(
          !s.pending,
          s.pending
            ? s.pending + ' unresolved safety requests'
            : 'No open safety requests',
          tab('Safety'),
        )
      : '') +
    '</ul><small>' +
    (s.admin
      ? 'Confirm actual service with the crew. Check flagged posts in Moderation before the shift.'
      : s.requested
        ? 'The project owner must verify your role privately. This request does not give staff access.'
        : 'The coordinator manages bin locations and collection times.') +
    '</small></section>'
  )
}
export async function trialPanel(box, data, uid, base) {
  const w = data.area,
    admin = data.role === 'admin',
    crew = data.role === 'crew'
  const jobs = data.posts.filter((p) => p.author === uid)
  const stats = snapshot(
    admin ? data.posts : crew ? data.posts.filter((p) => p.crew === uid) : jobs,
  )
  box.innerHTML = `<section class="sheet trial"><span class="over">WARD TRIAL</span><h2></h2>
 <p>${admin ? 'Start with one collection route and a small group. Agree a pickup window and a fallback contact before sharing the invitation.' : crew ? 'Check My pickups while stationary. Confirm the landmark, time and destination. GPS is optional.' : data.managed ? 'Use a public landmark to report a real issue. Follow it in My posts and Alerts.' : 'No verified administrator yet. Treat reports as community observations. Collection is not guaranteed.'}</p>
 <a href="trial.html" target="_blank" rel="noopener">Open printable field guide ↗</a>
 ${setupPanel(data)}
 <h3>${admin ? 'Ward handover' : crew ? 'My assignments' : 'My issue reports'}</h3>
 <div class="handover">${Object.entries({
   'Needs assignment': stats.open,
   Assigned: stats.assigned,
   'Awaiting receipt': stats.waiting,
   Verified: stats.verified,
 })
   .map(
     ([name, value]) => '<div><strong>' + value + '</strong>' + name + '</div>',
   )
   .join('')}</div>
 <p>${stats.overdue} overdue · ${stats.returned} returned for review. Based on the most recent 500 visible ward posts.</p>
 ${admin ? '<h3>Before the first shift</h3><p id="teamCheck"></p><div id="checks"></div><p id="checkStatus" role="status"></p><small>Checklist saved on this browser only.</small>' : ''}
 <h3>Invite residents</h3><p>This link shares the ward details only. Anyone with the link can select the ward. It grants no staff role.</p>
 <div id="qr" aria-label="Ward link QR code"></div>
 <input id="wardLink" readonly aria-label="Ward link">
 <div class="toolsRow"><button type="button" id="copyWard">Copy ward link</button><button type="button" id="sendWard">Share</button><button type="button" id="printWard">Print invitation</button></div><p role="status" id="copyStatus"></p>
 <p class="printOnly">Scan to open One Ward One Bin. Check the ward details, sign in and save your profile. Choose New post to report a public waste issue. Do not share personal addresses.</p></section>`
  box.querySelector('h2').textContent = wardName(w)
  if (admin) {
    const n = data.team.filter((m) => m.role === 'crew').length
    box.querySelector('#teamCheck').textContent = n
      ? n + ' approved crew · confirm shift availability.'
      : 'Add a verified worker in Team before assigning a pickup.'
    const key = 'ward-check-v1-' + uid + '-' + w.id,
      checks = box.querySelector('#checks')
    let done = []
    try {
      done = JSON.parse(localStorage.getItem(key) || '[]')
    } catch {}
    const tasks = [
      'Confirmed pickup window and fallback contact',
      'Agreed receiving facility and how to weigh each load',
      'Explained consent, optional GPS and photo privacy',
      'Practised a blocked pickup and a verified handover',
    ]
    const update = () => {
      const ids = [...checks.querySelectorAll(':checked')].map((c) => c.value)
      try {
        localStorage.setItem(key, JSON.stringify(ids))
      } catch {}
      box.querySelector('#checkStatus').textContent =
        ids.length + ' of ' + tasks.length + ' checks completed'
    }
    tasks.forEach((task, i) => {
      const label = document.createElement('label'),
        input = document.createElement('input')
      input.type = 'checkbox'
      input.value = String(i)
      input.checked = Array.isArray(done) && done.includes(input.value)
      input.onchange = update
      label.append(input, task)
      checks.append(label)
    })
    update()
  }
  const url = inviteLink(base, w),
    field = box.querySelector('#wardLink'),
    status = box.querySelector('#copyStatus')
  field.value = url
  box.querySelector('#copyWard').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url)
      status.textContent = 'Copied'
    } catch {
      field.select()
      status.textContent = 'Select Copy to share this link.'
    }
  }
  const share = box.querySelector('#sendWard')
  share.hidden = !navigator.share
  share.onclick = async () => {
    try {
      await navigator.share({
        title: 'One Ward One Bin',
        text: wardName(w),
        url,
      })
    } catch (e) {
      if (e.name !== 'AbortError')
        status.textContent = 'Use Copy ward link instead.'
    }
  }
  box.querySelector('#printWard').onclick = () => window.print()
  try {
    const { default: qr } = await import('./qr.js')
    const code = qr(0, 'M')
    code.addData(url)
    code.make()
    box.querySelector('#qr').innerHTML = code.createSvgTag({
      cellSize: 5,
      scalable: true,
    })
  } catch {
    status.textContent = 'QR unavailable. Share the link instead.'
  }
}
