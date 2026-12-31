import { explorer } from './explorer.js'
import { states, norm } from './india.js'
import {
  choices,
  fields,
  key,
  inScope,
  labelWard,
  scopeName,
  listing,
  countWards,
  views,
  examples,
  summarize,
} from './atlas-model.js'
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const el = (id) => document.getElementById(id)
const count = (n) => Number(n).toLocaleString('en-IN')
const icon = (name) => '<i data-lucide="' + name + '" aria-hidden="true"></i>'
const icons = (root) => window.lucide?.createIcons({ root })
const report = () =>
  '<button type="button" class="pileCTA" data-report-pile>' +
  icon('map-pin-plus') +
  'Report waste</button>'
const defaultText = [
  'All India',
  'All districts',
  'All local bodies',
  'All wards',
]
const captions = ['State / UT', 'District', 'Panchayat or urban body', 'Ward']
const pretty = (name, type) =>
  name +
  ({ P: ' · Panchayat', M: ' · Urban body', C: ' · Corporation' }[type] || '')
function options(select, items, value, k) {
  const group = document.createDocumentFragment()
  group.append(new Option(defaultText[fields.indexOf(k)], ''))
  for (const [v, lab] of items)
    group.append(new Option(lab || v, v, false, key(v, k) === key(value, k)))
  select.replaceChildren(group)
  select.disabled = !items.length
}
export function mountAtlas(client, callbacks) {
  const shell = el('atlas')
  if (!shell) return
  shell.innerHTML = `<div class="scopeBar">
 <button id="resetScope" title="Show India">${icon('earth')}India</button>
 ${fields.map((k, i) => '<label><span>' + captions[i] + '</span><select aria-label="' + captions[i] + '" id="geo-' + k + '"><option>' + defaultText[i] + '</option></select></label>').join('')}
 <button type="button" id="homeScope" hidden>${icon('locate-fixed')} My ward</button></div>
 <div id="areaError" class="notice" role="status" hidden></div>
 <div id="exampleNotice" class="notice" hidden>Sample map · All pins and counts are fictional. <button id="leaveExample">Return to live data</button></div>
 <div class="atlasGrid">
 <section class="mapPanel">
 <div class="mapBar"><div><div id="areaTrail"></div><span class="mapBrow" id="mapBrow">COMMUNITY MAP</span><h1 id="focusLabel">India</h1></div>
 <div class="layerTabs" aria-label="Map layers">
 <button data-layer="pile" aria-pressed="true"><i></i>Waste piles <b id="pileTotal"></b></button><button data-layer="bin" aria-pressed="false"><i></i>Bins <b id="binTotal"></b></button><button data-layer="both" aria-pressed="false">Both</button>
 </div></div>
 <div class="mapHost">
 <div id="atlasMap" aria-label="Waste locations in the selected area"></div>
 <div id="mapTools"><button id="areaBack" title="Go up one area" aria-label="Go up one area" hidden>${icon('arrow-left')}</button><input id="areaSearch" type="search" autocomplete="off" aria-label="Find an area" aria-controls="areaMatches" placeholder="Find a state or UT"><button id="dropPin" title="Select a public landmark" aria-pressed="false">${icon('map-pin-plus')}<span>Drop pin</span></button><div id="areaMatches" hidden></div></div>
 <div id="pinHint" role="status" hidden></div>
 <div class="mapControls"><button aria-label="Fit selected area" title="Fit selected area" id="refit">${icon('scan')}</button><button aria-label="Locate my device" title="Locate my device" id="findMe">${icon('locate-fixed')}</button><button aria-label="Expand map" title="Expand map" id="bigMap">${icon('expand')}</button></div>
 <button id="placeLookup" hidden>${icon('map-pin')}Find area on map</button>
 <div class="noMap" hidden id="tileNotice"></div>
 <div class="mapCaption" id="mapCaption"></div>
 </div>
 <div class="mapFooter"><span class="mapKeys"><span id="mapLegend"></span><span id="areaKey" hidden></span></span><span class="secondaryActions"><button id="sampleMap">Try sample map</button><a href="map.html">Find a place ↗</a></span></div>
 </section>
 <aside class="statusSide">
 <section class="scopeCard">
 <div class="sideTitle"><h2 id="scopeTitle">Area status</h2><button id="refreshAtlas" aria-label="Refresh map" title="Refresh map">${icon('refresh-cw')}</button></div>
 <div aria-live="polite" id="areaStats"><p>Checking records…</p></div>
 <div class="reportRow">${report()}<button id="binAdd" hidden>Add bin</button></div></section>
 <section class="scopeCard updates"><div class="sideTitle"><h2 id="activityTitle">Waste hotspots</h2><button id="allPlaces">View all</button></div>
 <div id="activityList"></div></section>
 </aside>
 </div>
 <details id="coverage"><summary><span>${icon('list-tree')}Area breakdown</span><small id="coverageTitle"></small></summary><div id="coverageBody"></div></details>
 <dialog id="placeList"><div class="sideTitle"><h2>Recorded locations</h2><button id="closePlaces">Close</button></div><div id="placesBody"></div></dialog>`
  icons(shell)
  let directoryReady = false
  let scope = {},
    index = {},
    bodies = [],
    records = [],
    account = null,
    layer = 'pile',
    view,
    markers,
    navigatorMap,
    here,
    stats,
    example = false,
    failed = false,
    loaded = false,
    fetchId = 0,
    areaId = 0,
    dirError = false,
    manual = false
  const selects = fields.map((k) => el('geo-' + k))
  const cache = new Map()
  const getJSON = async (path) => {
    const res = await fetch('places/' + path + '.json')
    if (!res.ok) throw Error()
    return res.json()
  }
  function areaOptions() {
    const rows = example
      ? examples()
      : [...records, ...(account ? [account.area] : []), scope]
    const body = bodies.find(
      (b) => key(b[0], 'council') === key(scope.council, 'council'),
    )
    const byState = scope.province
      ? rows.filter((r) => r.province === scope.province)
      : []
    const byDistrict = scope.district
      ? byState.filter((r) => norm(r.district) === norm(scope.district))
      : []
    const byCouncil = scope.council
      ? byDistrict.filter(
          (r) => key(r.council, 'council') === key(scope.council, 'council'),
        )
      : []
    const additions = (rows, k) => rows.map((r) => r[k])
    const cities = new Map(bodies.map((b) => [key(b[0], 'council'), b]))
    const ds = choices(
      [
        ...(example ? [] : index[scope.province] || []).map((r) => r[1]),
        ...additions(byState, 'district'),
      ],
      'district',
    )
    const cs = choices(
      [...bodies.map((b) => b[0]), ...additions(byDistrict, 'council')],
      'council',
    )
    const ws = choices(
      [...listing(body), ...additions(byCouncil, 'ward')],
      'ward',
    )
    options(
      selects[0],
      (example ? ['Kerala'] : states).map((s) => [s]),
      scope.province,
      'province',
    )
    options(
      selects[1],
      ds.map((s) => [s]),
      scope.district,
      'district',
    )
    options(
      selects[2],
      cs.map((s) => [s, pretty(s, cities.get(key(s, 'council'))?.[1])]),
      scope.council,
      'council',
    )
    options(
      selects[3],
      ws.map((s) => [
        s,
        labelWard(s) + (body?.[5]?.[s]?.[0] ? ' · ' + body[5][s][0] : ''),
      ]),
      scope.ward,
      'ward',
    )
  }
  async function updateArea(next) {
    const id = ++areaId
    navigatorMap?.reset()
    if (view) view.closePopup()
    scope = Object.fromEntries(fields.map((k) => [k, next[k] || '']))
    bodies = []
    dirError = false
    const district = index[scope.province]?.find(
      (d) => norm(d[1]) === norm(scope.district),
    )
    if (district?.[2] && !example) {
      const idFile = district[0]
      if (!cache.has(idFile)) {
        areaOptions()
        display(true)
        selects[2].disabled = selects[3].disabled = true
        selects[2].replaceChildren(new Option('Loading…', ''))
        try {
          cache.set(idFile, await getJSON(idFile))
        } catch {
          if (id === areaId) dirError = true
        }
      }
      if (id !== areaId) return
      bodies = cache.get(idFile) || []
    }
    areaOptions()
    display(true)
  }
  function choose(k, v) {
    manual = true
    const i = fields.indexOf(k)
    updateArea({
      ...Object.fromEntries(fields.slice(0, i).map((f) => [f, scope[f]])),
      [k]: v,
    })
  }
  selects.forEach((s, i) => (s.onchange = () => choose(fields[i], s.value)))
  let savedScope = {}
  const reset = () => {
    example = false
    manual = true
    layer = 'pile'
    updateArea({})
  }
  el('resetScope').onclick = reset
  el('leaveExample').onclick = () => {
    if (new URLSearchParams(location.search).get('sample') === 'map') {
      const url = new URL(location.href)
      url.searchParams.delete('sample')
      history.replaceState(null, '', url)
    }
    example = false
    manual = true
    layer = 'pile'
    updateArea(savedScope)
  }
  el('sampleMap').onclick = () => {
    shell.scrollIntoView({ block: 'start' })
    savedScope = scope
    example = true
    manual = true
    layer = 'both'
    updateArea(examples()[0])
  }
  el('homeScope').onclick = () => {
    example = false
    manual = false
    updateArea(account.area)
  }
  shell.querySelectorAll('[data-layer]').forEach(
    (b) =>
      (b.onclick = () => {
        layer = b.dataset.layer
        display(true)
      }),
  )
  function initMap() {
    if (!window.L) {
      el('tileNotice').hidden = false
      el('tileNotice').textContent = 'Map unavailable. Use the location list.'
      return
    }
    view = L.map('atlasMap', {
      scrollWheelZoom: false,
      zoomSnap: 0.25,
      minZoom: 3,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
      worldCopyJump: true,
    })
    L.control.zoom({ position: 'bottomright' }).addTo(view)
    L.control.attribution({ prefix: false, position: 'bottomleft' }).addTo(view)
    const tile = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
    let received = 0
    tile.on('loading', () => {
      received = 0
    })
    tile.on('tileerror', () => {
      if (!received) {
        el('tileNotice').hidden = false
        el('tileNotice').textContent =
          'Map tiles unavailable. Locations remain in the list.'
      }
    })
    tile.on('tileload', () => {
      received++
      el('tileNotice').hidden = true
    })
    tile.addTo(view)
    markers = L.layerGroup().addTo(view)
    navigatorMap = explorer(view, {
      choose,
      selectors: selects,
      escapeHTML: esc,
      onPoint(which, pair) {
        if (shell.classList.contains('largeMap')) el('bigMap').click()
        action(which, pair)
      },
    })
    view.on('zoomend', drawPins)
    new ResizeObserver(() => view.invalidateSize({ animate: false })).observe(
      el('atlasMap'),
    )
    el('refit').onclick = () => {
      navigatorMap.reset()
      display(true)
    }
    el('bigMap').onclick = () => {
      const expanded = shell.classList.toggle('largeMap')
      el('bigMap').setAttribute(
        'aria-label',
        expanded ? 'Restore map' : 'Expand map',
      )
      el('bigMap').innerHTML = icon(expanded ? 'minimize' : 'expand')
      icons(el('bigMap'))
      requestAnimationFrame(() => {
        view.invalidateSize({ animate: false })
      })
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && shell.classList.contains('largeMap'))
        el('bigMap').click()
    })
    el('findMe').onclick = () => {
      if (!navigator.geolocation)
        return notice('Location is unavailable. Use the area selectors.')
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const pt = [pos.coords.latitude, pos.coords.longitude]
          here?.remove()
          here = L.circleMarker(pt, {
            radius: 8,
            color: '#fff',
            fillColor: '#2065c0',
            fillOpacity: 1,
            weight: 3,
          })
            .bindPopup('My device · visible only to me')
            .addTo(view)
          view.setView(pt, 15)
          notice(
            'Device location shown privately. Area totals still use your selection.',
          )
        },
        () => notice('Location unavailable. Choose your area above.'),
        { timeout: 9000 },
      )
    }
  }
  function notice(msg) {
    el('areaError').hidden = !msg
    el('areaError').textContent = msg
  }
  function pins() {
    return (
      layer === 'pile'
        ? stats.piles
        : layer === 'bin'
          ? stats.bins
          : [...stats.bins, ...stats.piles]
    ).filter((r) => r.pin)
  }
  function bodyCentre() {
    const b = bodies.find(
      (r) => key(r[0], 'council') === key(scope.council, 'council'),
    )
    const pt = b?.[5]?.[key(scope.ward, 'ward')]
    if (pt?.length === 3) return [pt[1], pt[2], 15]
    if (b?.[4]) return [...b[4], 12]
    const all = bodies.filter((b) => b[4])
    if (all.length)
      return [
        ...[0, 1].map(
          (i) => all.reduce((acc, x) => acc + x[4][i], 0) / all.length,
        ),
        9,
      ]
    return null
  }
  function fit() {
    if (!view || !stats) return
    const points = pins().map((r) => r.pin)
    let centre = bodyCentre()
    el('placeLookup').hidden = !(
      scope.district &&
      !points.length &&
      !example &&
      (!centre || (centre[2] < 12 && scope.council))
    )
    if (points.length && example)
      view.fitBounds(points, {
        maxZoom: scope.ward ? 16 : 14,
        padding: [56, 56],
        animate: false,
      })
    else if (!scope.province)
      view.fitBounds(
        [
          [6, 68],
          [37.6, 97.6],
        ],
        { padding: [7, 7], animate: false },
      )
    else if (points.length && scope.district)
      view.fitBounds(points, {
        maxZoom: scope.ward ? 16 : scope.council ? 14 : 12,
        padding: [56, 56],
        animate: false,
      })
    else {
      const [lat, lng, z] = centre || views[scope.province] || [22.2, 80.3, 5]
      view.setView(
        [lat, lng],
        z - (view.getSize().x < 560 && z < 9 ? 0.65 : 0),
        { animate: false },
      )
    }
    drawPins()
  }
  let lastQuery = 0
  const lookups = new Map()
  el('placeLookup').onclick = async () => {
    if (Date.now() - lastQuery < 1600) return
    const id = areaId
    const q = [scope.council, scope.district, scope.province, 'India']
      .filter(Boolean)
      .join(', ')
    const btn = el('placeLookup')
    btn.disabled = true
    lastQuery = Date.now()
    try {
      if (!lookups.has(q)) {
        const res = await fetch(
          'https://nominatim.openstreetmap.org/search?' +
            new URLSearchParams({
              q,
              countrycodes: 'in',
              format: 'jsonv2',
              limit: 1,
            }),
          { signal: AbortSignal.timeout(10000) },
        )
        if (!res.ok) throw Error()
        lookups.set(q, (await res.json())[0])
      }
      if (id !== areaId) return
      const p = lookups.get(q)
      if (!p) throw Error()
      view.setView([+p.lat, +p.lon], scope.council ? 12 : 9)
      notice(
        'Approximate place from OpenStreetMap. Boundaries are not verified.',
      )
    } catch {
      if (id === areaId)
        notice(
          'Could not locate this area. Counts still reflect your selection.',
        )
    } finally {
      btn.disabled = false
    }
  }
  const names = (w) =>
    [labelWard(w.ward), w.council, w.district, w.province].join(' · ')
  function short(r) {
    return r.kind === 'bin'
      ? 'Bin · ' + (r.level || 'Level unknown')
      : 'Waste pile · ' + r.n + (r.n === 1 ? ' report' : ' reports')
  }
  const updated = (r) =>
    example
      ? 'Example'
      : new Date(r.at).toLocaleString('en-IN', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Kolkata',
        }) + ' IST'
  function details(r) {
    const node = document.createElement('div')
    node.className = 'pointInfo'
    node.innerHTML =
      '<strong>' +
      esc(short(r)) +
      '</strong><p>' +
      esc(names(r.w)) +
      '</p><p>' +
      esc(updated(r)) +
      '</p>' +
      (r.kind === 'pile'
        ? '<p>Approximate area · ' + r.assigned + ' assigned for collection</p>'
        : '') +
      (r.pin ? '<small>' + r.pin.join(', ') + '</small>' : '') +
      '<button type="button">View ward →</button>'
    node.querySelector('button').onclick = () => {
      manual = true
      updateArea(r.w)
    }
    return node
  }
  function drawPins() {
    if (!view || !stats) return
    markers.clearLayers()
    const groups = new Map()
    for (const r of pins()) {
      const point = view.project(r.pin, view.getZoom())
      const k = [Math.round(point.x / 38), Math.round(point.y / 38)].join(',')
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k).push(r)
    }
    for (const group of groups.values()) {
      const pile = group.find((x) => x.kind === 'pile'),
        row = pile || group[0]
      const type = pile
        ? 'pile'
        : group.some((b) => ['Full', 'Overflowing'].includes(b.level))
          ? 'full'
          : 'bin'
      const label =
        group.length > 1
          ? group.length
          : row.kind === 'bin'
            ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l2 15h10l2-15M10 10v7m4-7v7"/></svg>'
            : '!'
      const marker = L.marker(row.pin, {
        icon: L.divIcon({
          className: 'atlasPin ' + type,
          html: '<b><span>' + label + '</span></b>',
          iconSize: [34, 40],
          iconAnchor: [17, 38],
        }),
        title: group.length > 1 ? group.length + ' locations' : short(row),
        zIndexOffset: pile ? 500 : 0,
      }).addTo(markers)
      if (group.length === 1) marker.bindPopup(() => details(row))
      else
        marker.on('click', () => {
          const pos = group.map((x) => x.pin)
          if (
            view.getZoom() >= 17 ||
            pos.every((a) => a.join() === pos[0].join())
          )
            return openList(group)
          view.fitBounds(pos, { padding: [42, 42], maxZoom: 18 })
        })
    }
  }
  function focusPin(r) {
    el('placeList').close()
    if (!r.pin || !view) return
    el('atlasMap').scrollIntoView({ block: 'center' })
    view.setView(r.pin, 17, { animate: false })
    L.popup().setLatLng(r.pin).setContent(details(r)).openOn(view)
  }
  function rowsTo(target, rows) {
    target.replaceChildren()
    for (const r of rows) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'pointRow ' + r.kind
      b.innerHTML =
        '<span>' +
        icon(r.kind === 'pile' ? 'map-pin' : 'trash-2') +
        '</span><div><strong>' +
        esc(short(r)) +
        '</strong><small>' +
        esc(names(r.w)) +
        '</small><small>' +
        esc(updated(r)) +
        (r.pin ? '' : ' · No pin') +
        '</small></div>' +
        icon('chevron-right')
      b.onclick = () => focusPin(r)
      b.disabled = !r.pin
      target.append(b)
    }
    icons(target)
  }
  function openList(arr) {
    let i = 0
    const box = el('placesBody')
    box.replaceChildren()
    const more = document.createElement('button')
    more.textContent = 'Load more locations'
    const add = () => {
      const page = document.createElement('section')
      rowsTo(page, arr.slice(i, i + 30))
      i += 30
      box.append(page, more)
      more.hidden = i >= arr.length
    }
    more.onclick = add
    add()
    el('placeList').showModal()
  }
  el('closePlaces').onclick = () => el('placeList').close()
  function breakdown() {
    const lev = fields.findIndex((k) => !scope[k])
    const target = el('coverageBody')
    target.replaceChildren()
    if (lev < 0) {
      target.textContent = stats.bins.length
        ? 'This ward has ' +
          count(stats.bins.length) +
          ' registered bins. ' +
          count(stats.unmapped) +
          ' have no map pin.'
        : 'No bins are registered here. Ask a verified ward coordinator to check the inventory and record the first public bin.'
      return
    }
    const values = Array.from(selects[lev].options).slice(1)
    const buckets = new Map()
    for (const r of stats.rows) {
      const k = key(r[fields[lev]], fields[lev])
      if (!buckets.has(k)) buckets.set(k, [])
      buckets.get(k).push(r)
    }
    const results = values
      .map((o) => {
        const rows = summarize(buckets.get(key(o.value, fields[lev])) || [], {})
        return { o, piles: rows.piles.length, bins: rows.bins.length }
      })
      .sort((a, b) => b.piles - a.piles || a.bins - b.bins)
    if (lev === 3 && results.length) {
      const info = document.createElement('p')
      const missing = results.filter((r) => !r.bins).length
      info.textContent =
        count(missing) +
        ' of ' +
        count(results.length) +
        ' wards have no registered bin. Check local inventory before planning a new installation.'
      target.append(info)
    }
    let displayed = 0
    const more = document.createElement('button')
    more.textContent = 'Show more'
    const add = () => {
      for (const { o, piles, bins } of results.slice(
        displayed,
        displayed + 35,
      )) {
        const item = document.createElement('button')
        item.innerHTML =
          '<span>' +
          esc(o.text) +
          '</span><b>' +
          count(piles) +
          (piles === 1 ? ' pile' : ' piles') +
          '</b><span>' +
          count(bins) +
          (bins === 1 ? ' bin' : ' bins') +
          '</span>'
        item.onclick = () => {
          choose(fields[lev], o.value)
          shell.scrollIntoView({ block: 'start' })
        }
        target.append(item)
      }
      displayed += 35
      more.hidden = displayed >= results.length
      target.append(more)
    }
    more.onclick = add
    add()
    if (!results.length)
      target.textContent = 'No smaller areas listed here yet.'
  }
  function display(move) {
    const all = example ? examples() : records
    stats = summarize(all, scope)
    const unavailable = !example && (!loaded || failed)
    el('exampleNotice').hidden = !example
    el('sampleMap').hidden = example
    document.querySelectorAll('[data-report-pile]').forEach((b) => {
      b.disabled = example
      b.title = example ? 'Return to live data to report waste' : ''
    })
    el('mapBrow').textContent = example
      ? 'EXAMPLE MAP'
      : scope.ward
        ? scope.district + ' · ' + scope.province
        : scope.council
          ? scope.district + ' · ' + scope.province
          : scope.district
            ? scope.province
            : 'PUBLIC WASTE MAP'
    const current = bodies.find(
      (b) => key(b[0], 'council') === key(scope.council, 'council'),
    )
    const name = current?.[5]?.[key(scope.ward, 'ward')]?.[0]
    const called =
      scope.council && !scope.ward && current
        ? pretty(scope.council, current[1])
        : scopeName(scope)
    el('focusLabel').textContent = called + (name ? ' · ' + name : '')
    const level = scope.ward
      ? 'Ward'
      : scope.council
        ? 'Local body'
        : scope.district
          ? 'District'
          : scope.province
            ? 'State / UT'
            : 'India'
    el('scopeTitle').textContent = example ? 'Sample status' : level + ' status'
    const known = countWards(scope, index, bodies)
    const num = (n) => (unavailable ? '—' : count(n))
    el('pileTotal').textContent = num(stats.piles.length)
    el('binTotal').textContent = num(stats.bins.length)
    const muted = unavailable
      ? failed
        ? 'Records unavailable. Refresh to retry.'
        : 'Fetching reports…'
      : example
        ? 'These are fictional examples. Return to live data to report a pile.'
        : 'Only records shared on this site are counted. Zero means none recorded.'
    const cover = scope.ward
      ? stats.bins.length
        ? 'Bin recorded'
        : 'No bin recorded'
      : num(stats.covered) +
        (stats.covered === 1 ? ' ward' : ' wards') +
        ' with a registered bin'
    el('areaStats').innerHTML =
      '<button data-stat="pile" class="pileMetric"><span>' +
      icon('map-pin') +
      '</span><div><strong>' +
      num(stats.piles.length) +
      '</strong>Waste hotspots<small>' +
      num(stats.reports) +
      (stats.reports === 1 ? ' open pile report' : ' open pile reports') +
      '</small></div>' +
      icon('chevron-right') +
      '</button>' +
      '<button data-stat="bin" class="binMetric"><span>' +
      icon('trash-2') +
      '</span><div><strong>' +
      num(stats.bins.length) +
      '</strong>Registered bins<small>' +
      num(stats.full) +
      ' full or overflowing</small></div>' +
      icon('chevron-right') +
      '</button>' +
      '<p class="coverageLine">' +
      icon('target') +
      '<span>One bin per ward<small>' +
      esc(unavailable ? 'Coverage unknown' : cover) +
      '</small></span></p>' +
      '<small class="atlasCaveat">' +
      muted +
      '</small>'
    icons(el('areaStats'))
    el('areaStats')
      .querySelectorAll('button')
      .forEach(
        (b) =>
          (b.onclick = () => {
            layer = b.dataset.stat
            display(true)
            if (window.innerWidth < 941)
              el('atlasMap').scrollIntoView({ block: 'center' })
          }),
      )
    el('homeScope').hidden = !account
    el('binAdd').hidden =
      example ||
      !scope.ward ||
      !account ||
      account.role !== 'admin' ||
      !inScope(account.area, scope)
    el('activityTitle').textContent =
      layer === 'bin' ? 'Bin locations' : 'Waste hotspots'
    const rows =
      layer === 'bin'
        ? [...stats.bins].sort(
            (a, b) =>
              Number(!!b.pin) - Number(!!a.pin) ||
              Date.parse(b.at) - Date.parse(a.at),
          )
        : stats.piles
    el('allPlaces').hidden = !rows.length
    el('allPlaces').onclick = () => openList(rows)
    rowsTo(el('activityList'), rows.slice(0, 3))
    if (!rows.length)
      el('activityList').innerHTML =
        '<div class="emptyAtlas">' +
        icon(layer === 'bin' ? 'trash-2' : 'map-pinned') +
        '<div><b>' +
        esc(
          unavailable
            ? 'Checking availability'
            : layer === 'bin'
              ? 'No bins registered'
              : 'No open piles reported',
        ) +
        '</b><small>' +
        esc(
          unavailable
            ? muted
            : layer === 'bin'
              ? 'Inventory is maintained by verified ward staff.'
              : 'Use Report waste to mark a public pile.',
        ) +
        '</small></div></div>'
    icons(el('activityList'))
    el('coverage').hidden = unavailable
    el('coverageTitle').textContent = example
      ? 'Sample records'
      : known
        ? count(known) + (known === 1 ? ' ward' : ' wards') + ' in directory'
        : 'Directory coverage unavailable'
    if (el('coverage').open) breakdown()
    el('coverage').ontoggle = () => {
      if (el('coverage').open) breakdown()
    }
    shell
      .querySelectorAll('[data-layer]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.layer === layer))
    el('mapCaption').textContent = example
      ? 'Sample pins only'
      : unavailable
        ? 'No current data'
        : !pins().length
          ? scope.province
            ? 'No mapped ' +
              (layer === 'bin'
                ? 'bins'
                : layer === 'pile'
                  ? 'piles'
                  : 'locations') +
              ' here yet'
            : 'Choose a state to explore'
          : count(pins().length) +
            (pins().length === 1 ? ' mapped location' : ' mapped locations')
    if (!example && !unavailable && !pins().length) {
      if (!scope.province)
        el('mapCaption').textContent = 'Tap a state or search above'
      else if (!scope.district)
        el('mapCaption').textContent = 'Explore a district'
      else if (!scope.council && bodies.length)
        el('mapCaption').textContent = 'Choose a local body'
      else if (scope.council && !scope.ward && selects[3].options.length > 1)
        el('mapCaption').textContent = 'Choose a ward'
    }
    el('mapLegend').innerHTML =
      (layer !== 'bin' ? '<span><i></i>Waste pile · approximate</span>' : '') +
      (layer !== 'pile'
        ? '<span class="keyBin"><i></i>Bin</span><span class="keyFull"><i></i>Full bin</span>'
        : '') +
      (layer !== 'pile' && stats.unmapped
        ? ' · ' +
          stats.unmapped +
          (stats.unmapped === 1 ? ' bin without a pin' : ' bins without pins')
        : '')
    if (move && !navigatorMap?.isPlacing()) fit()
    else drawPins()
    navigatorMap?.sync(
      {
        scope,
        index,
        bodies,
        stats,
        example,
        pins: pins().map((r) => r.pin),
        ready: !unavailable,
        admin: !el('binAdd').hidden,
      },
      move,
    )
    notice(
      example
        ? ''
        : failed
          ? 'Live records unavailable. Refresh to reconnect.'
          : dirError || (directoryReady && !Object.keys(index).length)
            ? 'Area directory unavailable. Showing loaded records only.'
            : '',
    )
  }
  async function reload() {
    const id = ++fetchId
    el('refreshAtlas').disabled = true
    try {
      const { data, error } = await client.rpc('waste_overview')
      if (id !== fetchId) return
      if (error || !Array.isArray(data)) throw Error()
      records = data
      failed = false
    } catch {
      if (id !== fetchId) return
      failed = true
      records = []
    } finally {
      if (id === fetchId) {
        loaded = true
        el('refreshAtlas').disabled = false
        areaOptions()
        display(true)
      }
    }
  }
  function action(which, pair) {
    if (example) {
      notice('This is a sample map. Return to live data before reporting.')
      shell.scrollIntoView()
      return
    }
    callbacks[which](scope, pair)
  }
  document
    .querySelectorAll('[data-report-pile]')
    .forEach((b) => (b.onclick = () => action('report')))
  el('binAdd').onclick = () => action('bin')
  el('refreshAtlas').onclick = async () => {
    if (!Object.keys(index).length || dirError) await initDirectory()
    await reload()
  }
  async function initDirectory() {
    try {
      index = await getJSON('index')
    } catch {
      index = {}
    }
    directoryReady = true
    await updateArea(scope)
  }
  initMap()
  if (!view) el('mapTools').hidden = true
  areaOptions()
  display(true)
  initDirectory()
  reload()
  if (new URLSearchParams(location.search).get('sample') === 'map')
    el('sampleMap').click()
  window.addEventListener('online', () => {
    if (failed || dirError || !Object.keys(index).length)
      el('refreshAtlas').click()
  })
  return {
    reload,
    openHome() {
      if (account) el('homeScope').click()
      shell.scrollIntoView({ block: 'start' })
    },
    pickerView() {
      if (!view || example || !account || !inScope(account.area, scope))
        return ''
      const { lat, lng } = view.getCenter()
      return (
        '#view=' +
        lat.toFixed(5) +
        ',' +
        lng.toFixed(5) +
        ',' +
        Math.round(view.getZoom())
      )
    },
    setAccount(next) {
      const changed = next?.area?.id !== account?.area?.id
      if (!changed && next?.role === account?.role) return
      account = next?.area ? { area: next.area, role: next.role } : null
      if (changed && !manual && !example) updateArea(account?.area || {})
      else {
        areaOptions()
        display(false)
      }
    },
  }
}
