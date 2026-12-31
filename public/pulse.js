let client,
  member,
  area,
  channel,
  map,
  timer,
  sharing,
  generation = 0
async function rpc(mode, extra = {}) {
  const { data, error } = await client.rpc('ward_pulse', {
    mode,
    ward: area,
    ...extra,
  })
  if (error) throw error
  return data
}
export function connect(c, id, ward, toast, update) {
  if (member === id && area === ward) return
  reset()
  client = c
  member = id
  area = ward
  channel = c
    .channel('ward-signal-' + id)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'ward_signal',
        filter: 'person=eq.' + id,
      },
      () => {
        if (member !== id) return
        const button = document.querySelector('[data-tab=Alerts]')
        if (button) button.textContent = 'Alerts •'
        toast('New ward update · Open Alerts')
        update()
      },
    )
    .subscribe()
}
export async function stop() {
  if (!sharing) return
  clearInterval(sharing)
  sharing = null
  try {
    await rpc('stop')
  } catch {}
}
export function leaveMap() {
  generation++
  clearInterval(timer)
  if (map) map.remove()
  map = null
  stop()
}
export function reset() {
  leaveMap()
  if (channel) client.removeChannel(channel)
  channel = member = area = null
}
globalThis.document?.addEventListener('visibilitychange', () => {
  if (document.hidden && sharing) {
    stop()
    const s = document.querySelector('#crewStatus')
    if (s) s.textContent = 'Sharing stopped. Reopen Live map to start again.'
  }
})
globalThis.window?.addEventListener('pagehide', () => stop())

export function clusters(posts) {
  const cells = new Map()
  for (const p of posts) {
    if (p.hidden || p.kind !== 'Issue' || p.stage === 'Verified') continue
    const m = p.message.match(/\n📍 (\d{1,2}\.\d{5}),(\d{1,2}\.\d{5})$/u)
    if (!m || +m[1] < 6 || +m[1] > 37.6 || +m[2] < 68 || +m[2] > 97.6) continue
    const lat = Math.round(+m[1] * 200) / 200,
      lng = Math.round(+m[2] * 200) / 200,
      key = lat + ',' + lng
    const cell = cells.get(key) || { lat, lng, n: 0 }
    cell.n++
    cells.set(key, cell)
  }
  return [...cells.values()]
}
export function servicePins(resources = []) {
  return resources.flatMap((r) => {
    const pin = r.detail?.match(/\n📍 (\d{1,2}\.\d{5}),(\d{1,2}\.\d{5})$/u)
    if (!pin || +pin[1] < 6 || +pin[1] > 37.6 || +pin[2] < 68 || +pin[2] > 97.6)
      return []
    const group =
      r.kind === 'Bin'
        ? 'Bins'
        : r.kind === 'Recycling centre'
          ? 'Recycling'
          : 'Other services'
    return [
      {
        lat: +pin[1],
        lng: +pin[2],
        group,
        label: [r.kind, r.title, r.capacity].filter(Boolean).join(' · '),
      },
    ]
  })
}
export async function panel(box, tab, data, demo, uid) {
  const ticket = generation
  box.innerHTML =
    '<section class="sheet"><h2></h2><p class="explain"></p><div id="pulseBody"></div></section>'
  const body = box.querySelector('#pulseBody'),
    desc = box.querySelector('p')
  box.querySelector('h2').textContent =
    (demo ? 'Demo · ' : '') +
    (tab === 'Rankings'
      ? 'Ward resolution scores'
      : 'Waste hotspots & vehicles')
  if (tab === 'Rankings') {
    desc.textContent =
      'Verified resolutions ÷ visible issues reported in 30 days. Top 20 managed wards with at least five issues. This measures follow-through, not street cleanliness.'
    try {
      const rows = demo
        ? [
            { ward: 'Sample A', score: 90, resolved: 9, total: 10 },
            { ward: 'Sample B', score: 75, resolved: 6, total: 8 },
          ]
        : await rpc('scores')
      if (!rows.length) body.textContent = 'No wards qualify yet.'
      rows.forEach((r, i) => {
        const el = document.createElement('p'),
          bar = document.createElement('progress')
        el.textContent =
          i +
          1 +
          '. ' +
          [r.ward, r.council, r.district, r.province]
            .filter(Boolean)
            .join(' · ') +
          ' — ' +
          r.score +
          '% (' +
          r.resolved +
          '/' +
          r.total +
          ')'
        bar.max = 100
        bar.value = r.score
        bar.style.width = '100%'
        body.append(el, bar)
      })
    } catch {
      body.textContent = 'Scores unavailable. Try Refresh.'
    }
    return
  }
  desc.textContent =
    'Unresolved issues grouped into roughly 500 m cells from recent ward posts. Yellow = 1, orange = 2–4, red = 5+. Use the layers menu to filter pinned services and reports.'
  body.innerHTML =
    '<div id="pulseMap"></div><p id="truckStatus" role="status"></p>'
  const status = body.querySelector('#truckStatus')
  const cells = demo
    ? [
        { lat: 19.075, lng: 72.875, n: 3 },
        { lat: 19.09, lng: 72.89, n: 1 },
        { lat: 19.08, lng: 72.88, n: 7 },
      ]
    : clusters(data.posts)
  const view = (map = L.map('pulseMap', {
    scrollWheelZoom: false,
    maxZoom: 18,
  }))
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(view)
  const layers = { 'Open reports': L.layerGroup().addTo(view) }
  const places = servicePins(data.resources)
  for (const place of places) {
    layers[place.group] ??= L.layerGroup().addTo(view)
    const popup = document.createElement('span')
    popup.textContent = place.label
    L.circleMarker([place.lat, place.lng], {
      radius: 9,
      weight: 2,
      color: 'white',
      fillOpacity: 1,
      fillColor:
        place.group === 'Bins'
          ? '#005c9a'
          : place.group === 'Recycling'
            ? '#008653'
            : '#7835b1',
    })
      .bindPopup(popup)
      .addTo(layers[place.group])
  }
  L.control.layers({}, layers, { collapsed: true }).addTo(view)
  for (const x of cells)
    L.circle([x.lat, x.lng], {
      radius: 240,
      color: x.n >= 5 ? '#c53926' : x.n >= 2 ? '#e47710' : '#d2a106',
      fillOpacity: 0.52,
    })
      .bindPopup(x.n + ' unresolved')
      .addTo(layers['Open reports'])
  const fit = (items) =>
    view.fitBounds(
      items.map((x) => [x.lat, x.lng]),
      { padding: [25, 25], maxZoom: 14 },
    )
  if (cells.length || places.length) fit([...cells, ...places])
  else
    view.fitBounds([
      [6, 68],
      [37, 98],
    ])
  const vehicles = L.layerGroup().addTo(view)
  let first = true,
    pending = false
  async function poll() {
    if (pending || document.hidden) return
    pending = true
    try {
      const rows = demo ? [] : await rpc('trucks')
      if (ticket !== generation) return
      vehicles.clearLayers()
      for (const r of rows)
        L.marker([r.lat, r.lng], {
          icon: L.divIcon({
            html: '🚛',
            className: 'vehicle',
            iconSize: [38, 38],
          }),
        })
          .bindPopup(
            'Pickup #' +
              Number(r.job) +
              ' · ' +
              new Date(r.at).toLocaleTimeString(),
          )
          .addTo(vehicles)
      if (rows.length && first) {
        fit([...cells, ...places, ...rows])
        first = false
      }
      status.textContent =
        (cells.length ? '' : 'No open pinned reports. ') +
        (demo
          ? 'Illustrative hotspots only.'
          : rows.length
            ? rows.length +
              ' sharing now · Approximate GPS · Updated every 20 seconds'
            : 'No crew currently sharing a location.')
    } catch {
      vehicles.clearLayers()
      status.textContent = 'Live locations unavailable.'
    } finally {
      pending = false
    }
  }
  if (!demo && data.role === 'resident') {
    status.textContent =
      'Vehicle positions are restricted to assigned crew and ward administrators.'
    return
  }
  poll()
  if (!demo) timer = setInterval(poll, 20000)
  if (demo || data.role !== 'crew') return
  const jobs = data.posts.filter(
    (p) => p.crew === uid && p.stage === 'Assigned',
  )
  if (!jobs.length) return
  const label = document.createElement('label'),
    select = document.createElement('select'),
    btn = document.createElement('button'),
    msg = document.createElement('p')
  label.textContent =
    'Only while on duty in a vehicle. Your approximate location will be visible to you and verified ward administrators. Stop before leaving the route. Updates expire after two minutes.'
  for (const job of jobs) select.add(new Option('Pickup #' + job.id, job.id))
  label.append(select)
  msg.id = 'crewStatus'
  btn.type = 'button'
  btn.textContent = 'Start GPS sharing'
  body.append(label, btn, msg)
  btn.onclick = () => {
    if (sharing) {
      stop()
      btn.textContent = 'Start GPS sharing'
      select.disabled = false
      msg.textContent = 'Stopped'
      return
    }
    if (!navigator.geolocation) {
      msg.textContent = 'GPS unavailable'
      return
    }
    const end = () => {
      stop()
      btn.textContent = 'Start GPS sharing'
      select.disabled = false
      msg.textContent =
        'Sharing stopped. Check permission and active assignment.'
    }
    const send = () =>
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (sharing !== handle || ticket !== generation) return
          try {
            await rpc('share', {
              job: Number(select.value),
              lat: +pos.coords.latitude.toFixed(3),
              lng: +pos.coords.longitude.toFixed(3),
            })
            if (sharing !== handle) return
            msg.textContent = 'Sharing · ' + new Date().toLocaleTimeString()
            poll()
          } catch {
            end()
          }
        },
        () => {
          if (sharing === handle) end()
        },
        { timeout: 12000, maximumAge: 10000 },
      )
    const handle = (sharing = setInterval(send, 20000))
    btn.textContent = 'Stop GPS sharing'
    select.disabled = true
    msg.textContent = 'Waiting for permission…'
    send()
  }
}
