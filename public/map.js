const $ = (id) => document.getElementById(id)
const map = L.map('map', { minZoom: 3, maxZoom: 19 })
const bounds = [
  [6, 68],
  [37.6, 97.6],
]
const india = () => map.fitBounds(bounds, { padding: [6, 6] })
india()
const say = (t) => ($('status').textContent = t)
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution:
    '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
})
  .on('tileerror', () => say('Map tiles unavailable. Check your connection.'))
  .addTo(map)
if (window.parent !== window && location.search === '?pick') {
  const centre = /^#view=(\d+\.\d+),(\d+\.\d+),(\d+)$/.exec(location.hash)
  if (centre && L.latLngBounds(bounds).contains([+centre[1], +centre[2]]))
    map.setView([+centre[1], +centre[2]], +centre[3])
  $('attach').hidden = false
  $('share').hidden = true
  $('attach').onclick = () =>
    parent.postMessage(
      { type: 'ward-pin', pair: $('coords').textContent },
      location.origin,
    )
  document.querySelector('header').hidden = true
}
let marker
function pin(lat, lng, zoom = true) {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    !L.latLngBounds(bounds).contains([lat, lng])
  )
    return say('Choose a point in the India map area.')
  if (marker) marker.remove()
  marker = L.marker([lat, lng]).addTo(map)
  if (zoom) map.setView([lat, lng], 15)
  const pair = lat.toFixed(5) + ',' + lng.toFixed(5)
  $('tools').hidden = false
  $('coords').textContent = pair
  $('route').href = 'https://www.google.com/maps/dir/?api=1&destination=' + pair
  $('link').hidden = true
  $('link').value = new URL('map.html#' + pair, location.href).href
  say('Meeting pin selected. Check the location before sharing.')
}
if (/^#\d+\.\d+,\d+\.\d+$/.test(location.hash))
  pin(...location.hash.slice(1).split(',').map(Number))
map.on('click', (e) => pin(e.latlng.lat, e.latlng.lng, false))
$('india').onclick = () => {
  india()
  marker?.remove()
  $('tools').hidden = true
  $('results').replaceChildren()
  history.replaceState(null, '', location.pathname)
  say('Tap the map to drop a meeting pin.')
}
$('gps').onclick = () => {
  if (!navigator.geolocation)
    return say('Location unavailable. Try searching instead.')
  navigator.geolocation.getCurrentPosition(
    (p) => {
      map.setView([p.coords.latitude, p.coords.longitude], 15)
      say('Tap a nearby public meeting point.')
    },
    () => say('Location unavailable. Search or tap the map.'),
    { timeout: 10000 },
  )
}
$('share').onclick = async () => {
  const url = $('link').value
  try {
    if (navigator.share)
      return await navigator.share({ title: 'Cleanup meeting point', url })
    await navigator.clipboard.writeText(url)
    say('Link copied.')
  } catch (e) {
    if (e.name !== 'AbortError') {
      $('link').hidden = false
      $('link').select()
    }
  }
}
const cache = new Map()
let next = 0
document.querySelector('form').onsubmit = async (e) => {
  e.preventDefault()
  const q = $('q').value.trim()
  if (q.length < 3 || Date.now() < next) return
  next = Date.now() + 1500
  const button = e.target.querySelector('button')
  button.disabled = true
  $('results').replaceChildren()
  say('Searching India…')
  try {
    if (!cache.has(q)) {
      const res = await fetch(
        'https://nominatim.openstreetmap.org/search?' +
          new URLSearchParams({
            q,
            countrycodes: 'in',
            format: 'jsonv2',
            limit: 4,
          }),
        { signal: AbortSignal.timeout(12000) },
      )
      if (!res.ok) throw Error()
      cache.set(q, await res.json())
    }
    const found = cache.get(q)
    say(
      found.length
        ? 'Choose a result to place your pin.'
        : 'Try adding a district or state.',
    )
    for (const place of found) {
      const b = document.createElement('button')
      b.textContent = place.display_name
      b.onclick = () => {
        pin(+place.lat, +place.lon)
        $('results').replaceChildren()
      }
      $('results').append(b)
    }
  } catch {
    say('Search unavailable. Zoom in and tap the map.')
  } finally {
    button.disabled = false
  }
}
document.querySelector('details').onchange = () => {
  const n = document.querySelectorAll(':checked').length
  document.querySelector('progress').value = n
  $('count').textContent = n === 3 ? 'Ready to meet!' : n + '/3'
}
