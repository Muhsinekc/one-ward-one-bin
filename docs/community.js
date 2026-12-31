const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
export const glyph = (name) =>
  '<i data-lucide="' + name + '" aria-hidden="true"></i>'
export const paint = (root) => window.lucide?.createIcons({ root })
export const stages = ['Reported', 'Assigned', 'Collected', 'Verified']
export function progress(post) {
  const at = stages.indexOf(post.stage)
  if (at < 0 || post.kind !== 'Issue') return ''
  return (
    '<ol class="routeMeter" aria-label="Collection progress">' +
    stages
      .map(
        (s, i) =>
          '<li ' +
          (i === at ? 'aria-current="step"' : '') +
          ' class="' +
          (i <= at ? 'reached' : '') +
          '"><span>' +
          glyph(['map-pin', 'truck', 'package-check', 'badge-check'][i]) +
          '</span>' +
          s +
          '</li>',
      )
      .join('') +
    '</ol>'
  )
}
export function mediaKind(path) {
  if (/\.(jpg|jpeg|png)$/i.test(path || '')) return 'Photos'
  if (/\.(webm|mp4)$/i.test(path || '')) return 'Videos'
  return null
}
export function streamFilter(posts, view) {
  return posts.filter(
    (p) =>
      view === 'Latest' ||
      (view && view === mediaKind(p.media)) ||
      (view === 'Cleanups' && p.kind === 'Cleanup') ||
      (view === 'Ideas' && p.kind === 'Idea') ||
      (view === 'Reports' && p.kind === 'Issue') ||
      (view === 'Saved' && p.saved),
  )
}
export const feedTabs = (view, guest = false) =>
  '<div class="feedTabs" aria-label="Post filters">' +
  (guest
    ? ['Latest', 'Cleanups', 'Reports', 'Ideas', 'Saved']
    : ['Latest', 'Photos', 'Videos', 'Cleanups', 'Ideas', 'Reports']
  )
    .map(
      (x) =>
        '<button type="button" data-view="' +
        x +
        '" aria-pressed="' +
        (x === view) +
        '">' +
        x +
        '</button>',
    )
    .join('') +
  '</div>'
export const face = (name = '') =>
  '<span class="profileDisc" aria-hidden="true">' +
  esc([...name.trim()].slice(0, 1).join('').toUpperCase() || '•') +
  '</span>'
export function reactions(p, mine) {
  const btn = (op, name, label, on = false) =>
    '<button type="button" aria-pressed="' +
    on +
    '" data-action="' +
    op +
    '">' +
    glyph(name) +
    esc(label) +
    '</button>'
  return (
    '<div class="socialActions">' +
    btn(
      'like',
      'heart',
      p.likes ? 'Like · ' + Number(p.likes) : 'Like',
      p.liked,
    ) +
    btn('comment', 'message-circle', 'Comment') +
    (!mine && p.author
      ? btn(
          'follow',
          p.following ? 'user-check' : 'user-plus',
          p.following ? 'Following' : 'Follow',
          p.following,
        )
      : '') +
    btn('save', 'bookmark', p.saved ? 'Saved' : 'Save', p.saved) +
    '</div>'
  )
}
export function witnesses(p, mine) {
  if (
    p.kind !== 'Issue' ||
    !['Reported', 'Assigned'].includes(p.stage) ||
    p.hidden
  )
    return ''
  return (
    '<div class="witness">' +
    glyph('eye') +
    '<span>' +
    Number(p.sightings || 0) +
    ' other ' +
    (p.sightings === 1 ? 'account' : 'accounts') +
    ' reported seeing this</span>' +
    (!mine && p.author
      ? '<button type="button" data-action="sighting" aria-pressed="' +
        !!p.sighted +
        '">' +
        (p.sighted ? 'Undo sighting' : 'I saw this too') +
        '</button>'
      : '') +
    '</div>'
  )
}
export function compose(data) {
  return (
    '<div class="composer sheet"><button data-action="publish" type="button">' +
    face(data.profile.name) +
    '<span>What’s happening in your ward?</span>' +
    glyph('square-pen') +
    '</button><div>' +
    [
      ['Issue', 'camera', 'Report'],
      ['Cleanup', 'calendar-days', 'Cleanup'],
      ['Idea', 'lightbulb', 'Idea'],
      ['Discussion', 'messages-square', 'Discuss'],
    ]
      .map(
        ([kind, g, label]) =>
          '<button type="button" data-action="quick" data-kind="' +
          kind +
          '">' +
          glyph(g) +
          label +
          '</button>',
      )
      .join('') +
    '</div></div>'
  )
}
const examples = [
  {
    id: 1,
    name: 'Canal Cleanup Club',
    kind: 'Cleanup',
    time: 'Sunday morning',
    caption:
      'One stretch of canal, one morning together. Who’s joining us at the footbridge?',
    photo: true,
    reply: 'Count me in. I’ll bring spare collection bags.',
    tag: 'Community cleanup',
  },
  {
    id: 2,
    name: 'Market neighbours',
    kind: 'Issue',
    tag: 'Pickup report',
    stage: 'Assigned',
    time: 'Dry waste',
    caption:
      'The blue bin at the market is full. Please use the next collection point until it’s cleared.',
    reply: 'Thanks for reporting this. I can see the pickup is assigned.',
  },
  {
    id: 3,
    name: 'Garden circle',
    kind: 'Idea',
    time: 'Wet waste',
    tag: 'Neighbourhood idea',
    caption:
      'Could we turn fruit peels from the market into compost for the public garden?',
    reply: 'Let’s ask the garden team how much they can take.',
  },
]
export function exploreGuest(target) {
  const items = examples.map((p) => ({ ...p }))
  let view = 'Latest'
  function render() {
    const filtered = streamFilter(items, view)
    target.innerHTML =
      '<div class="feedTitle"><h2>Community feed</h2><span>' +
      glyph('eye') +
      ' Sample posts</span></div>' +
      feedTabs(view, true) +
      (filtered
        .map(
          (p) =>
            '<article class="storyCard sheet" data-example="' +
            p.id +
            '"><div class="postHead"><span class="club club' +
            p.id +
            '">' +
            glyph(['', 'waves', 'store', 'sprout'][p.id]) +
            '</span><div><strong>' +
            p.name +
            '</strong><small>' +
            p.time +
            '</small></div><span class="tag">' +
            p.kind +
            '</span></div>' +
            (p.photo
              ? '<img class="canal" src="cleanup.webp" alt="Illustrative scene of volunteers cleaning a canal" width="1672" height="940" />'
              : '') +
            '<p>' +
            p.caption +
            '</p>' +
            progress(p) +
            '<div class="sampleButtons">' +
            [
              ['heart', p.liked ? 'Liked' : 'Like', 'liked'],
              ['message-circle', 'Comment', 'talk'],
              ['bookmark', p.saved ? 'Saved' : 'Save', 'saved'],
            ]
              .map(
                ([g, label, k]) =>
                  '<button type="button" data-try="' +
                  k +
                  '" aria-pressed="' +
                  !!p[k] +
                  '">' +
                  glyph(g) +
                  label +
                  '</button>',
              )
              .join('') +
            '</div>' +
            (p.talk
              ? '<div class="sampleReply"><b>Sample reply</b><p>' +
                p.reply +
                '</p><a href="#joinWard">Join your ward to comment →</a></div>'
              : '') +
            '</article>',
        )
        .join('') ||
        '<p class="sheet">Tap Save on a sample post to see it here.</p>') +
      '<small>Examples only. Likes and saves reset on reload.</small>'
    paint(target)
  }
  target.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const id = b.closest('article')?.dataset.example,
      op = b.dataset.try
    if (b.dataset.view) view = b.dataset.view
    else if (op) {
      const item = items.find((p) => p.id === +id)
      if (item) item[op] = !item[op]
    } else return
    const pos = b.getBoundingClientRect().top
    render()
    const focus =
      target.querySelector(
        id
          ? '[data-example="' + id + '"] [data-try="' + op + '"]'
          : '[data-view="' + view + '"]',
      ) || target.querySelector('[data-view="Saved"]')
    focus.focus({ preventScroll: true })
    if (id && focus.dataset.try)
      window.scrollBy(0, focus.getBoundingClientRect().top - pos)
  }
  render()
}
