import { districts } from './districts.js'
export { districts }
const ml = () => localStorage.getItem('language') === 'ml'
export function districtMap(items, selected) {
  const counts = new Map()
  for (const p of items)
    counts.set(p.district, (counts.get(p.district) || 0) + 1)
  const buttons = districts
    .map(
      ([n, x, y]) =>
        `<g class="pin ${selected === n ? 'current' : ''}" role="button" tabindex="0" aria-label="${n} · ${counts.get(n) || 0}" data-do="region" data-region="${n}" transform="translate(${x} ${y})"><title>${n}</title><circle r="15" fill="${counts.get(n) ? '#13694c' : '#ffffff'}"/><text y="5" text-anchor="middle" fill="${counts.get(n) ? 'white' : '#265446'}">${counts.get(n) || 0}</text></g>`,
    )
    .join('')
  return `<div class="mapcard card"><div><h3>${ml() ? 'കേരളം' : 'Kerala'} · ${items.length}</h3><p>${ml() ? 'ജില്ല തിരഞ്ഞെടുക്കുക' : 'Select a district to filter reports.'}</p><small>Approximate district positions. Counts reflect the current search and status.</small></div>
 <div class="atlas"><svg viewBox="0 0 260 450" aria-label="Kerala district schematic"><path fill="#b8dcb5" stroke="#83bc90" stroke-width="2" d="M4 6L42 9 72 48 91 53 95 71 145 69 157 110 137 126 171 133 174 156 208 162 203 195 171 213 194 231 237 221 246 253 229 278 245 297 236 321 244 351 224 370 245 399 237 445 202 424 174 388 147 351 138 298 131 259 110 204 90 156 69 120 50 92 29 59Z"/>${buttons}</svg>
 <div class="places">${[['All districts'], ...districts, ['Unspecified']]
   .map(([n]) => {
     const v = n === 'All districts' ? '*' : n === 'Unspecified' ? '' : n
     return `<button data-do="region" data-region="${v}" aria-pressed="${v === selected}">${n}<b>${v === '*' ? items.length : counts.get(v) || 0}</b></button>`
   })
   .join('')}</div></div></div>`
}
export function comparison(p, esc) {
  if (!p.after) return ''
  return `<div class="comparison"><div class="split"><img src="${esc(p.media)}" alt="Before"><img src="${esc(p.after.photo)}" alt="After"></div><label><span>Before</span><input type="range" min="0" max="100" value="50" aria-label="Compare before and after"><span>After</span></label><small>After photo · ${new Date(p.after.created).toLocaleDateString()}</small></div>`
}
document.addEventListener('input', (e) => {
  if (e.target.matches('.comparison input'))
    e.target.closest('.comparison').querySelector('img+img').style.clipPath =
      'inset(0 0 0 ' + e.target.value + '%)'
})
document.addEventListener('keydown', (e) => {
  if (e.target.matches('.pin') && ['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  }
})
let watcher
export function watchVideo(enabled, autoplay = true) {
  watcher?.disconnect()
  const feed = document.querySelector('#feed')
  feed.classList.toggle('reels', enabled)
  if (!enabled) return
  watcher = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || intersectionRatio < 0.65) {
          target.pause()
          continue
        }
        if (!autoplay || matchMedia('(prefers-reduced-motion: reduce)').matches)
          continue
        target.muted = true
        target.play().catch(() => {})
      }
    },
    { threshold: [0, 0.65] },
  )
  feed.querySelectorAll('video').forEach((v) => watcher.observe(v))
}
