const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const button = (op, text, item = '') =>
  '<button type="button" data-action="' +
  op +
  '" data-item="' +
  esc(item) +
  '">' +
  esc(text) +
  '</button>'
const date = (v) =>
  new Date(v).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
const count = (posts, key) => {
  const map = new Map()
  for (const p of posts) {
    const name = key(p)
    map.set(name, (map.get(name) || 0) + 1)
  }
  return [...map].sort((a, b) => b[1] - a[1])
}
const day = (v) =>
  new Date(new Date(v).getTime() + 19800000).toISOString().slice(0, 10)
const bars = (items) =>
  items
    .map(
      ([name, n]) =>
        '<p>' +
        esc(name) +
        ' · ' +
        n +
        '</p><progress max="' +
        Math.max(1, ...items.map((x) => x[1])) +
        '" value="' +
        n +
        '"></progress>',
    )
    .join('') || '<p>No reports yet.</p>'
export function trends(posts) {
  const tags = posts
    .filter((p) => !p.hidden)
    .flatMap((p) => [
      ...new Set(p.message.toLowerCase().match(/#[\p{L}\p{M}\d_]+/gu) || []),
    ])
  return count(tags, (x) => x).slice(0, 6)
}
export function summary(posts) {
  const issues = posts.filter((p) => p.kind === 'Issue' && !p.hidden)
  const verified = issues.filter((p) => p.stage === 'Verified')
  const weights = verified.reduce((sum, p) => sum + Number(p.kg || 0), 0)
  const days = count(issues, (p) => day(p.created)).sort((a, b) =>
    b[0].localeCompare(a[0]),
  )
  const sites = issues
    .map((p) => p.message.match(/📍 (\d{1,2}\.\d{5}),(\d{1,2}\.\d{5})$/))
    .filter(Boolean)
    .map((m) => Number(m[1]).toFixed(2) + ', ' + Number(m[2]).toFixed(2))
  return {
    issues,
    verified,
    kg: weights.toFixed(2),
    days,
    sites: count(sites, (x) => x).filter((x) => x[1] > 1),
    streams: count(issues, (p) => p.stream || 'Unspecified'),
  }
}
export function metrics(data, uid) {
  const s = summary(data.posts),
    mine = summary(data.posts.filter((p) => p.author === uid))
  const late = s.issues.filter(
    (p) => p.stage === 'Assigned' && Date.parse(p.scheduled) < Date.now(),
  ).length
  return (
    '<section class="sheet hub"><span class="over">MY IMPACT</span><h2>' +
    mine.verified.length +
    ' resolved · ' +
    mine.kg +
    ' kg linked to my reports</h2><p>' +
    mine.verified.length * 10 +
    ' green points · 10 per verified issue you reported. Recognition only, no cash value.</p><h3>Ward performance</h3><p>' +
    s.verified.length +
    ' of ' +
    s.issues.length +
    ' resolved · ' +
    s.kg +
    ' kg verified · ' +
    late +
    ' overdue</p><p>Includes up to 500 recent visible posts. Report counts depend on participation. Weights are recorded at collection and can overlap.</p><div class="columns"><div><h3>Issues by stream</h3>' +
    bars(s.streams) +
    '</div><div><h3>Recent reporting days · IST</h3>' +
    bars(s.days.slice(0, 7)) +
    '</div></div><h3>Recurring areas · approximate coordinates</h3>' +
    bars(s.sites.slice(0, 5)) +
    '<h3>Monthly totals</h3>' +
    bars(count(s.issues, (p) => day(p.created).slice(0, 7))) +
    button('totals', 'Download monthly totals') +
    '<p>Small groups below five issues are excluded from the export. No names, pins or messages are included.</p></section>'
  )
}
export function totals(posts) {
  const s = summary(posts)
  const groups = count(s.issues, (p) => day(p.created).slice(0, 7)).filter(
    (x) => x[1] >= 5,
  )
  return groups.map(([month, n]) => {
    const rows = s.verified.filter((p) => day(p.created).startsWith(month))
    return [
      month,
      n,
      rows.length,
      rows.reduce((a, p) => a + Number(p.kg || 0), 0).toFixed(2),
    ].join(',')
  })
}
export function safety(data, uid) {
  const admin = data.role === 'admin'
  return (
    '<div class="sheet hub"><h2>Safety & account</h2><a href="privacy.html" target="_blank" rel="noopener">Privacy, terms and community rules ↗</a><h3>Private requests</h3><p>Seen by your ward administrators and project operator. Avoid passwords, identity documents, precise addresses and phone numbers. ' +
    (data.managed
      ? ''
      : 'There is no verified ward administrator yet. Operator review is manual.') +
    '</p>' +
    button('case', 'Send a request') +
    data.cases
      .map(
        (x) =>
          '<div class="ticket"><b>#' +
          x.id +
          ' · ' +
          esc(x.topic) +
          '</b><p>' +
          esc(x.detail) +
          '</p>' +
          (x.response
            ? '<p>Response · ' + esc(x.response) + '</p>'
            : admin
              ? button('respond', 'Respond', x.id)
              : 'Awaiting review') +
          '</div>',
      )
      .join('') +
    '<h3>Muted or blocked</h3>' +
    (data.muted
      .map(
        (m) =>
          '<p>' +
          esc(m.name) +
          ' · ' +
          esc(m.kind) +
          button('unmute', 'Undo', m.id) +
          '</p>',
      )
      .join('') || 'No hidden accounts') +
    '<p>Mute hides posts and comments. Blocking also limits direct interactions. Staff can still access posts for moderation and assigned work.</p>' +
    (admin
      ? '<h3>Posting suspensions</h3>' +
        data.bans
          .map(
            (m) =>
              '<p>' +
              esc(m.name) +
              ' · ' +
              esc(m.reason) +
              button('restoreMember', 'Restore posting', m.id) +
              '</p>',
          )
          .join('') +
        '<h3>Recent moderation and activity</h3>' +
        data.recentActions
          .map((x) => '<p>' + esc(x.event) + ' · ' + date(x.created) + '</p>')
          .join('')
      : '') +
    (globalThis.document?.body?.hasAttribute('data-hosted')
      ? '<h3>Device alerts</h3><p>Optional. Show a generic notification on this device when a new alert arrives. Your browser may show it on the lock screen. Use Alerts for the details.</p>' +
        button('pushOn', 'Enable device alerts') +
        button('pushOff', 'Turn off device alerts')
      : '') +
    '<h3>Sessions</h3>' +
    data.devices
      .map(
        (d) =>
          '<p>' +
          (d.current ? 'This session · ' : '') +
          date(d.created) +
          '<br><small>' +
          esc(d.agent || 'Unknown device') +
          '</small></p>',
      )
      .join('') +
    button('signOthers', 'Sign out other devices') +
    button('backupInfo', 'Save a recovery code') +
    '<details><summary>Delete account</summary><p>Passkey confirmation required. This permanently removes your shared account, authored posts and comments. Hand over staff duties first. Read the retention notice before continuing.</p>' +
    button('erase', 'Delete my shared account') +
    '</details></div>'
  )
}
export function directory(data, uid) {
  const admin = data.role === 'admin'
  const active = data.shifts.find((s) => s.person === uid && !s.finished)
  const upcoming = data.posts
    .filter(
      (p) =>
        p.kind === 'Cleanup' && Date.parse(p.starts) > Date.now() && !p.hidden,
    )
    .sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts))
  return (
    '<div class="sheet hub"><h2>Collection calendar & directory</h2><p>Times in India Standard Time. Entries are maintained by ward administrators. Bin levels are resident observations.</p>' +
    (admin ? button('resource', 'Add a service entry') : '') +
    (data.role === 'crew'
      ? button(
          active ? 'endShift' : 'startShift',
          active ? 'End shift' : 'Start shift',
        )
      : '') +
    data.resources
      .map(
        (r) =>
          '<article class="ticket" id="resource-' +
          r.id +
          '"><span class="over">' +
          esc(r.kind) +
          ' · #' +
          r.id +
          '</span><h3>' +
          esc(r.title) +
          '</h3><p>' +
          esc(r.detail) +
          '</p>' +
          (r.slot ? '<b>' + date(r.slot) + '</b>' : '') +
          (r.kind === 'Bin'
            ? '<p>' +
              esc(r.capacity || 'No level yet') +
              ' · ' +
              date(r.updated) +
              '</p>' +
              button('capacity', 'Update level', r.id) +
              button('binQR', 'Show bin QR', r.id)
            : '') +
          (admin ? button('retire', 'Remove entry', r.id) : '') +
          '</article>',
      )
      .join('') +
    (!data.resources.length
      ? '<p>No published service entries yet. Check the pickup window with your coordinator.</p>'
      : '') +
    '<h3>Community cleanups</h3>' +
    (upcoming
      .map(
        (p) =>
          '<p>' +
          date(p.starts) +
          ' · ' +
          esc(p.message.slice(0, 130)) +
          ' ' +
          button('attend', p.joined ? 'Leave event' : 'Join cleanup', p.id) +
          '</p>',
      )
      .join('') || 'No upcoming cleanups.') +
    (data.shifts.length
      ? '<h3>Recent shifts</h3>' +
        data.shifts
          .map(
            (s) =>
              '<p>' +
              esc(s.name) +
              ' · ' +
              date(s.started) +
              ' → ' +
              (s.finished ? date(s.finished) : 'On duty') +
              '</p>',
          )
          .join('')
      : '') +
    '</div>'
  )
}
