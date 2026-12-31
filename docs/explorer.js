import { fields, key, listing, views, summarize } from './atlas-model.js'
const el = (id) => document.getElementById(id)
const word = (n, term) =>
  n.toLocaleString('en-IN') + ' ' + term + (n === 1 ? '' : 's')
const cache = new Map()
function geometry(file) {
  if (!cache.has(file))
    cache.set(
      file,
      fetch('areas/' + file + '.json')
        .then((r) => {
          if (!r.ok) throw Error('Map layer missing')
          return r.json()
        })
        .catch((e) => {
          cache.delete(file)
          throw e
        }),
    )
  return cache.get(file)
}
export function navigationRows(scope, index, bodies, options) {
  const level = fields.find((k) => !scope[k])
  if (!level) return []
  const body = bodies.find(
    (r) => key(r[0], 'council') === key(scope.council, 'council'),
  )
  const centres = new Map()
  if (level === 'council')
    for (const b of bodies) centres.set(key(b[0], level), b[4])
  if (level === 'ward')
    for (const n of listing(body)) {
      const item = body?.[5]?.[n]
      if (item?.length === 3) centres.set(key(n, level), item.slice(1))
    }
  const codes = new Map(
    (index[scope.province] || []).map(([id, name]) => [
      key(name, 'district'),
      id,
    ]),
  )
  return options.map(({ value, text }) => ({
    level,
    value,
    label: text,
    code: level === 'district' ? codes.get(key(value, level)) : null,
    pt:
      level === 'province'
        ? views[value]?.slice(0, 2)
        : centres.get(key(value, level)),
  }))
}
export function pinPair(lat, lng) {
  return Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 6 &&
    lat <= 37.6 &&
    lng >= 68 &&
    lng <= 97.6
    ? lat.toFixed(5) + ',' + lng.toFixed(5)
    : ''
}
export function filterPlaces(rows, search) {
  const parts = search.trim().toLocaleLowerCase('en-IN').split(/\s+/)
  return rows
    .filter((r) =>
      parts.every((s) => r.label.toLocaleLowerCase('en-IN').includes(s)),
    )
    .slice(0, 9)
}
const colour = {
  color: '#1b6977',
  weight: 1.35,
  fillColor: '#40aa91',
  fillOpacity: 0.14,
}
const highlight = { color: '#114b63', weight: 2.6, fillOpacity: 0.34 }
export function explorer(view, { choose, onPoint, selectors, escapeHTML }) {
  const shapes = L.featureGroup().addTo(view)
  const labels = L.layerGroup().addTo(view)
  const bar = el('mapTools'),
    search = el('areaSearch'),
    results = el('areaMatches')
  const host = el('atlasMap'),
    drop = el('dropPin'),
    status = el('pinHint')
  let current,
    items = [],
    totals,
    bounds,
    revision = 0,
    fitting = true,
    pinMode = false,
    draft
  const stopFit = () => {
    fitting = false
  }
  view.on('dragstart', stopFit)
  host.addEventListener('wheel', stopFit, { passive: true })
  host.addEventListener('pointerdown', stopFit)
  view.on('zoomend moveend', labelAreas)
  host.addEventListener('focusin', () => view.scrollWheelZoom.enable())
  host.addEventListener('pointerleave', () => view.scrollWheelZoom.disable())
  host.addEventListener('pointerdown', () => view.scrollWheelZoom.enable())
  host.addEventListener('focusout', () => view.scrollWheelZoom.disable())
  el('areaBack').onclick = () => {
    const rev = fields
      .slice()
      .reverse()
      .find((k) => current.scope[k])
    if (rev) choose(rev, '')
  }
  function info(row) {
    if (!current.ready) return 'Counts unavailable'
    const s = totals.get(key(row.value, row.level))
    return (
      word(s?.piles.length || 0, 'pile') +
      ' · ' +
      word(s?.bins.length || 0, 'bin')
    )
  }
  const navigate = (row) => {
    results.hidden = true
    search.value = ''
    choose(row.level, row.value)
  }
  function filter() {
    const choices = filterPlaces(items, search.value)
    results.replaceChildren()
    for (const row of choices) {
      const b = document.createElement('button')
      b.type = 'button'
      b.innerHTML =
        '<span>' +
        escapeHTML(row.label) +
        '</span><small>' +
        info(row) +
        '</small>'
      b.onclick = () => navigate(row)
      results.append(b)
    }
    if (!choices.length)
      results.textContent = 'No matching area. Try another spelling.'
    results.hidden = false
  }
  search.onfocus = filter
  search.oninput = filter
  search.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault()
      if (results.hidden) filter()
      const first = results.querySelector('button')
      if (e.key === 'Enter') first?.click()
      else first?.focus()
    }
  }
  results.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next =
        e.key === 'ArrowDown'
          ? e.target.nextElementSibling
          : e.target.previousElementSibling || search
      next?.focus()
    }
  }
  bar.addEventListener('focusout', (e) => {
    if (!bar.contains(e.relatedTarget)) results.hidden = true
  })
  document.addEventListener('pointerdown', (e) => {
    if (!bar.contains(e.target)) results.hidden = true
  })
  function pinning(active) {
    pinMode = active
    drop.setAttribute('aria-pressed', active)
    drop.querySelector('span').textContent = active ? 'Cancel' : 'Drop pin'
    host.classList.toggle('pinning', active)
    status.hidden = !active
    if (active) {
      stopFit()
      view.closePopup()
      results.hidden = true
      status.textContent = 'Zoom in and tap a public landmark'
      shapes.remove()
      labels.remove()
    } else {
      draft?.remove()
      draft = null
      shapes.addTo(view)
      labels.addTo(view)
      labelAreas()
    }
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!results.hidden) {
        results.hidden = true
        search.blur()
      }
      if (pinMode) pinning(false)
    }
  })
  drop.onclick = () => pinning(!pinMode)
  function dropAt(latlng) {
    const pair = pinPair(latlng.lat, latlng.lng)
    if (!pair) {
      status.textContent = 'Choose a public place within India'
      return
    }
    if (view.getZoom() < 14) {
      view.setView(latlng, Math.min(15, view.getZoom() + 4))
      status.textContent = 'Zoom closer or tap again to refine the location'
      return
    }
    status.textContent = 'Drag to adjust or tap a new location'
    if (!draft) {
      draft = L.marker(latlng, {
        draggable: true,
        autoPan: true,
        zIndexOffset: 1400,
        title: 'Draft location',
        icon: L.divIcon({
          className: 'atlasPin pile draftPin',
          html: '<b><span>+</span></b>',
          iconAnchor: [17, 38],
          iconSize: [34, 40],
        }),
      }).addTo(view)
      draft.on('dragend', () => {
        const point = draft.getLatLng()
        if (!pinPair(point.lat, point.lng)) {
          draft.remove()
          draft = null
          status.textContent = 'Choose a public place within India'
          return
        }
        dropAt(point)
      })
    }
    const box = document.createElement('div')
    box.className = 'pointInfo draftInfo'
    box.innerHTML =
      '<strong>Public landmark</strong><p>' +
      pair +
      '</p><small>Private draft · Drag the pin to adjust.</small><button type="button">Report waste here →</button>'
    if (current.example) {
      box.querySelector('strong').textContent = 'Practice pin'
      box.querySelector('small').textContent =
        'This is a sample. Nothing will be posted.'
      box.querySelector('button').textContent = 'Clear practice pin'
    }
    function finish(kind) {
      pinning(false)
      if (!current.example) onPoint(kind, pair)
    }
    box.querySelector('button').onclick = () => finish('report')
    if (current.admin) {
      const b = document.createElement('button')
      b.textContent = 'Register a bin here →'
      b.type = 'button'
      b.onclick = () => finish('bin')
      box.append(b)
    }
    draft
      .setLatLng(latlng)
      .bindPopup(box, {
        autoPanPaddingTopLeft: [9, 46],
        autoPanPaddingBottomRight: [43, 25],
        offset: [0, -26],
        maxWidth: 205,
      })
      .openPopup()
  }
  view.on('click', ({ latlng }) => {
    if (pinMode) return dropAt(latlng)
    if (current?.scope.district && view.getZoom() >= 14) {
      pinning(true)
      dropAt(latlng)
    }
  })
  function drawShape(coords, row) {
    const shape = L.geoJSON(
      { type: 'MultiPolygon', coordinates: coords },
      {
        interactive: !!row,
        bubblingMouseEvents: false,
        className: row ? 'areaShape' : 'areaOutline',
        style: row ? colour : { ...colour, weight: 2.4, fillOpacity: 0.035 },
      },
    ).addTo(shapes)
    if (row) {
      shape.bindTooltip(escapeHTML(row.label) + '<br>' + info(row), {
        sticky: true,
        className: 'regionHint',
      })
      shape.on('mouseover', () => shape.setStyle(highlight))
      shape.on('mouseout', () => shape.setStyle(colour))
      shape.on('click', () => navigate(row))
      shape.eachLayer((l) =>
        l.getElement()?.setAttribute('data-area', row.value),
      )
    }
    return shape.getBounds()
  }
  function labelAreas() {
    if (!current || pinMode || !view.getZoom()) return
    labels.clearLayers()
    if (current.example) return
    const size = view.getSize()
    const used = current.pins.map((p) => ({
      ...view.latLngToContainerPoint(p),
      w: 21,
    }))
    const small = size.x < 500
    const priority = [
      'Kerala',
      'Kozhikode',
      'Delhi',
      'Maharashtra',
      'Assam',
      'Gujarat',
      'West Bengal',
      'Tamil Nadu',
      'Karnataka',
      'Rajasthan',
    ]
    const rank = (a) => {
      const i = priority.indexOf(a.value)
      return i < 0 ? 100 : i
    }
    for (const row of items
      .filter((r) => r.pt)
      .sort((a, b) => rank(a) - rank(b))) {
      const { x, y } = view.latLngToContainerPoint(row.pt)
      if (x < -8 || x > size.x + 8 || y < -8 || y > size.y + 8) continue
      const txt =
        row.level === 'ward'
          ? 'W' + row.value
          : row.level === 'council'
            ? row.value
            : row.label
      const w = Math.min(85, txt.length * (small ? 3.1 : 3.7) + 14)
      const crowded =
        used.some(
          (p) =>
            Math.abs(p.x - x) < w + p.w + 5 &&
            Math.abs(p.y - y) < (small ? 29 : 35),
        ) ||
        x < w ||
        size.x - x < w ||
        (y < 48 && x < 260 + w) ||
        (x > size.x - 52 - w && (y < 160 || y > size.y - 95)) ||
        y > size.y - 22
      if (crowded && ['district', 'province'].includes(row.level)) continue
      if (crowded && (y < 50 || x < 7 || size.x - x < 7 || size.y - y < 23))
        continue
      if (
        crowded &&
        used.some((p) => Math.abs(p.x - x) < p.w + 6 && Math.abs(p.y - y) < 17)
      )
        continue
      used.push({ x, y, w: crowded ? 5 : w })
      const title = row.label + ' · ' + info(row)
      const mark = L.marker(row.pt, {
        icon: L.divIcon({
          className: crowded ? 'jumpDot' : 'stateJump',
          html: crowded ? '<b></b>' : '<span>' + escapeHTML(txt) + ' ›</span>',
          iconSize: [1, 1],
        }),
        keyboard: !crowded,
        title,
        zIndexOffset: -750,
      }).addTo(labels)
      mark.getElement()?.setAttribute('aria-label', title)
      mark.getElement()?.setAttribute('data-jump', row.value)
      mark.bindTooltip(escapeHTML(title), {
        direction: 'top',
        offset: [0, -14],
        className: 'regionHint',
      })
      mark.on('click', () => navigate(row))
    }
  }
  async function sync(data, move) {
    const id = ++revision
    const change =
      !current ||
      current.scope !== data.scope ||
      current.example !== data.example
    current = data
    const { scope, index, bodies, example, stats } = data
    const navLegend = el('areaKey')
    navLegend.hidden = true
    if (change) {
      fitting = true
      results.hidden = true
      search.value = ''
      if (pinMode) pinning(false)
    }
    const step = fields.findIndex((k) => !scope[k])
    const options = step < 0 ? [] : Array.from(selectors[step].options).slice(1)
    items = navigationRows(scope, index, bodies, options)
    if (!example && items.some((r) => r.pt) && scope.district) {
      navLegend.hidden = false
      navLegend.textContent = scope.council
        ? 'Ward centres'
        : 'Local body centres'
    }
    totals = new Map()
    if (step >= 0) {
      const k = fields[step]
      for (const row of stats.rows) {
        const id = key(row[k], k)
        if (!totals.has(id)) totals.set(id, [])
        totals.get(id).push(row)
      }
      for (const [k, rows] of totals) totals.set(k, summarize(rows, {}))
    }
    el('areaBack').hidden = !scope.province
    el('areaBack').title = scope.ward
      ? 'All wards'
      : scope.council
        ? 'All local bodies'
        : scope.district
          ? 'All districts'
          : 'All India'
    search.hidden = !items.length
    search.placeholder =
      [
        'Find a state or UT',
        'Find a district',
        'Find a local body',
        'Find a ward',
      ][step] || ''
    search.setAttribute('aria-label', search.placeholder || 'Find an area')
    drop.hidden = false
    bar.hidden = false
    el('areaTrail').replaceChildren()
    if (scope.province && !example) {
      const path = [
        ['India', 'province'],
        ...fields
          .slice(0, step < 0 ? fields.length - 1 : step - 1)
          .map((k, i) => [
            scope[k] + (k === 'district' ? ' district' : ''),
            fields[i + 1],
          ]),
      ]
      for (const [name, key] of path) {
        const b = document.createElement('button')
        b.type = 'button'
        b.textContent = name + ' ›'
        b.onclick = () => choose(key, '')
        el('areaTrail').append(b)
      }
    }
    if (!results.hidden) filter()
    shapes.clearLayers()
    bounds = null
    labelAreas()
    if (example) return
    try {
      const states = await geometry('india')
      if (id !== revision) return
      if (!scope.province) {
        for (const r of items)
          if (states[r.value]) {
            const [, pt, coords] = states[r.value]
            r.pt = pt
            drawShape(coords, r)
          }
      } else {
        const parent = states[scope.province]
        if (!parent) return
        const districts = await geometry(parent[0])
        if (id !== revision) return
        if (scope.district) {
          const code = index[scope.province]?.find(
            (d) => key(d[1]) === key(scope.district),
          )?.[0]
          if (districts[code]) bounds = drawShape(districts[code][1])
        } else {
          bounds = drawShape(parent[2])
          for (const r of items)
            if (districts[r.code]) {
              const [pt, coords] = districts[r.code]
              r.pt = pt
              drawShape(coords, r)
            }
        }
      }
      if (!scope.district && shapes.getLayers().length) {
        navLegend.hidden = false
        navLegend.textContent = scope.province
          ? 'District outlines'
          : 'State / UT outlines'
      }
      if (fitting && !pinMode && move && bounds && !scope.council) {
        view.fitBounds(bounds, {
          paddingTopLeft: [24, 52],
          paddingBottomRight: [26, 45],
          maxZoom: 12,
          animate: false,
        })
      }
      labelAreas()
    } catch {
      if (id === revision)
        el('mapCaption').textContent =
          'Outlines unavailable · use the area selector'
    }
  }
  return {
    sync,
    reset: () => {
      fitting = true
      if (pinMode) pinning(false)
    },
    isPlacing: () => pinMode,
  }
}
