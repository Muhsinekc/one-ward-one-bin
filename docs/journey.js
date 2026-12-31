import { makeFinder } from './sort-guide.js'
import { street } from './ward-scene.js'
const ml = localStorage.getItem('language') === 'ml'
const t = (en, mal) => (ml ? mal : window.journeyText?.(en) || en)
const paths = [
  [
    t('Wet', 'ജൈവം'),
    '#108557',
    '#07593f',
    'leaf',
    t('Fruit peels and leftover food', 'പഴത്തൊലിയും ഭക്ഷണാവശിഷ്ടങ്ങളും'),
    t(
      'Use home composting where available. For this example, a separate collection takes food scraps for composting.',
      'സാധ്യമെങ്കിൽ വീട്ടിൽ കമ്പോസ്റ്റ് ചെയ്യാം. ഈ ഉദാഹരണത്തിൽ ഭക്ഷണാവശിഷ്ടങ്ങൾ പ്രത്യേകം ശേഖരിക്കുന്നു.',
    ),
    t('Compost yard', 'കമ്പോസ്റ്റ് കേന്ദ്രം'),
    t(
      'Microbes break the food scraps down into compost.',
      'സൂക്ഷ്മജീവികൾ ജൈവ മാലിന്യത്തെ കമ്പോസ്റ്റാക്കി മാറ്റുന്നു.',
    ),
  ],
  [
    t('Dry', 'അജൈവം'),
    '#237dbb',
    '#14537f',
    'package',
    t(
      'Clean paper and empty plastic bottles',
      'വൃത്തിയുള്ള കടലാസും ഒഴിഞ്ഞ പ്ലാസ്റ്റിക് കുപ്പികളും',
    ),
    t(
      'Hand clean, dry items to the collection team. They travel separately from food scraps.',
      'വൃത്തിയുള്ള ഉണങ്ങിയ വസ്തുക്കൾ ഭക്ഷണാവശിഷ്ടങ്ങളിൽ നിന്ന് വേർതിരിച്ച് കൈമാറുക.',
    ),
    t('Sorting centre', 'തരംതിരിക്കൽ കേന്ദ്രം'),
    t(
      'Workers separate paper, metal and plastic. Recyclable material goes to a recycler.',
      'കടലാസ്, ലോഹം, പ്ലാസ്റ്റിക് എന്നിവ തരംതിരിച്ച് പുനരുപയോഗിക്കാവുന്നവ കൈമാറുന്നു.',
    ),
  ],
  [
    t('Sanitary', 'സാനിറ്ററി'),
    '#b45581',
    '#823459',
    'shield-check',
    t('Used diapers and sanitary pads', 'ഉപയോഗിച്ച ഡയപ്പറുകളും സാനിറ്ററി പാഡുകളും'),
    t(
      'Wrap securely and keep separate. Follow the collection instructions from your local body.',
      'ഭദ്രമായി പൊതിഞ്ഞ് പ്രത്യേകം സൂക്ഷിക്കുക. തദ്ദേശ സ്ഥാപനത്തിന്റെ നിർദേശം പാലിക്കുക.',
    ),
    t('Treatment', 'സംസ്കരണം'),
    t(
      'The designated service takes wrapped waste for appropriate treatment.',
      'നിയുക്ത സേവനം പൊതിഞ്ഞ മാലിന്യം സംസ്കരണത്തിന് കൈമാറുന്നു.',
    ),
  ],
  [
    t('Special care', 'പ്രത്യേകം'),
    '#d37420',
    '#97451c',
    'triangle-alert',
    t('Old bulbs and paint cans', 'പഴയ ബൾബുകളും പെയിന്റ് ടിന്നുകളും'),
    t(
      'Keep separate for a designated drop-off point or an authorised agency. This is a separate route.',
      'നിർദിഷ്ട കേന്ദ്രത്തിലോ അംഗീകൃത ഏജൻസിക്കോ കൈമാറാൻ പ്രത്യേകം സൂക്ഷിക്കുക.',
    ),
    t('Specialist facility', 'പ്രത്യേക കേന്ദ്രം'),
    t(
      'An authorised agency arranges the right treatment for each material.',
      'അംഗീകൃത ഏജൻസി ഓരോ വസ്തുവിനും അനുയോജ്യമായ സംസ്കരണം നടത്തുന്നു.',
    ),
  ],
]
const icon = (n) =>
  !window.lucide
    ? { x: '×', play: '▶', pause: 'Ⅱ' }[n] || ''
    : '<i data-lucide="' + n + '"></i>'
const bin = (p, i) =>
  `<button class="bin" data-stream="${i}" aria-pressed="false"><svg viewBox="0 0 70 88" aria-hidden="true"><ellipse cx="35" cy="81" rx="30" ry="4" fill="#234f3f" opacity=".13"/><path fill="${p[2]}" d="M8 22H62L56 76H15Z"/><path fill="${p[1]}" d="M8 22H53L49 74H15Z"/><path stroke="white" stroke-opacity=".25" stroke-width="3" d="M16 27L20 65"/><circle cx="21" cy="76" r="6" fill="#213e37"/><circle cx="51" cy="76" r="6" fill="#213e37"/><g class="lid"><path fill="${p[2]}" d="M21 13V6H48V13H43V10H26V13Z"/><rect x="4" y="13" width="62" height="10" rx="3" fill="${p[2]}"/><rect x="4" y="12" width="51" height="7" rx="3" fill="${p[1]}"/></g></svg>${icon(p[3])}<span>${p[0]}</span></button>`
const hero = document.querySelector('#journey')
const panel = document.querySelector('#binPanel')
hero.innerHTML = `<div class="land"><div class="scene">${street}</div><div class="intro"><div class="kicker"><i></i>${t('INDIA • ROUTE DEMO', 'ഇന്ത്യ • മാതൃകാ യാത്ര')}</div><h2>${t('Where does <br>our waste <em>go?</em>', 'മാലിന്യം <br>എവിടേക്ക്?')}</h2><div class="tripTools"><button class="deep" id="followTruck" aria-expanded="false" aria-controls="trip">${icon('truck')}${t('Follow the truck', 'യാത്ര കാണുക')}</button><button id="openBins">${icon('trash-2')}${t('Sort waste', 'തരംതിരിക്കുക')}</button></div></div></div><div id="trip" hidden></div>`
const trip = hero.querySelector('#trip')
const toggle = hero.querySelector('#followTruck')
const sort = document.querySelector('#sortModal')
const compact = matchMedia('(max-width:940px)')
const local = (en, hi, ml, ta) =>
  ({ hi, ml, ta })[document.documentElement.lang] || en
const shortcut = document.querySelector('#myRoute')
if (shortcut) hero.querySelector('.tripTools').append(shortcut)
const cab = document.createElement('button')
cab.className = 'cab'
cab.type = 'button'
cab.setAttribute(
  'aria-label',
  local('Explore the truck route', 'ट्रक की यात्रा', 'യാത്ര കാണുക', 'லாரி பயணம்'),
)
cab.innerHTML = '<span>' + icon('play') + '<b></b></span>'
cab.onclick = () => toggle.click()
hero.querySelector('.scene').append(cab)
let selectedItem = ''
let stream = 0,
  step = 0,
  playing = false,
  timer
const stageNames = () => [
  t('At home', 'വീട്ടിൽ'),
  stream === 3
    ? local('Drop-off', 'जमा केंद्र', 'കൈമാറ്റം', 'ஒப்படைப்பு')
    : t('Collection', 'ശേഖരണം'),
  t('On the road', 'യാത്രയിൽ'),
  paths[stream][6],
]
function renderBins() {
  panel.innerHTML = `<div class="binHead"><h3>${t('Which bin?', 'ഏത് ബിൻ?')}</h3><button class="closeBins" aria-label="Close">${icon('x')}</button></div><p>${t('Pick a bin to explore its route.', 'യാത്ര അറിയാൻ ഒരു ബിൻ തിരഞ്ഞെടുക്കുക.')}</p><label class="finder">${icon('search')}<input id="findItem" type="search" autocomplete="off" maxlength="60" aria-label="Find a waste item" placeholder="${local('Search an item, e.g. banana', 'वस्तु खोजें, जैसे केला', 'ഉദാ. പഴം, കുപ്പി', 'எ.கா. பழம், பாட்டில்')}"></label><div id="foundItems" role="status"></div><div class="binRow">${paths.map(bin).join('')}</div><div class="binDetail" aria-live="polite"></div><button class="trace">${icon('route')}${t('See the journey', 'യാത്ര കാണുക')}</button><small>${t('Illustrative colours. Check local collection rules.', 'നിറങ്ങൾ മാതൃക മാത്രം. പ്രാദേശിക നിർദേശങ്ങൾ പാലിക്കുക.')}</small>`
  panel.querySelector('.closeBins').onclick = () => sort.close()
  panel.querySelector('.trace').onclick = () => {
    sort.close()
    start()
  }
  panel
    .querySelectorAll('.bin')
    .forEach((b, i) => (b.onclick = () => choose(i)))
  makeFinder(
    panel,
    choose,
    paths.map((p) => p[0]),
    local(
      'No match. Check with your local collection team.',
      'स्थानीय टीम से पूछें।',
      'പ്രാദേശിക സംഘത്തോട് ചോദിക്കുക.',
      'உள்ளூர் குழுவிடம் கேளுங்கள்.',
    ),
  )
  choose(stream)
}
function choose(i, item = '') {
  selectedItem = item
  if (!item) {
    panel.querySelector('#findItem').value = ''
    panel.querySelector('#foundItems').replaceChildren()
  }
  hero.dataset.stream = i
  cab.querySelector('b').textContent = paths[i][6]
  panel.querySelector('.trace').innerHTML =
    icon('route') + paths[i][0] + ' → ' + paths[i][6]
  window.lucide?.createIcons({ root: panel.querySelector('.trace') })
  stream = i
  stop()
  step = 0
  panel
    .querySelectorAll('.bin')
    .forEach((b, n) => b.setAttribute('aria-pressed', n === i))
  panel.querySelector('.binDetail').innerHTML =
    '<strong>' + (item || paths[i][4]) + '</strong><p>' + paths[i][5] + '</p>'
  if (!trip.hidden) draw()
}
function stop() {
  clearTimeout(timer)
  playing = false
}
function draw() {
  const p = paths[stream]
  const text = [
    selectedItem || p[4],
    p[5],
    t(
      'The vehicle carries this stream to the designated destination without mixing it with other waste.',
      'മറ്റ് മാലിന്യങ്ങളുമായി കലർത്താതെ വാഹനത്തിൽ കേന്ദ്രത്തിലേക്ക് കൊണ്ടുപോകുന്നു.',
    ),
    p[7],
  ]
  hero.dataset.stop = step
  cab.querySelector('b').textContent = stageNames()[step]
  hero.classList.toggle('rolling', playing)
  hero.querySelector('.scene').classList.add('inTransit')
  trip.innerHTML = `<div class="tripHead"><select aria-label="Waste stream">${paths.map((path, i) => '<option value="' + i + '" ' + (stream === i ? 'selected' : '') + '>' + path[0] + '</option>').join('')}</select><strong>${t('Example route · No live GPS', 'മാതൃകാ യാത്ര · തത്സമയ GPS അല്ല')}</strong><button id="playTrip" aria-label="${playing ? 'Pause' : 'Play'}">${icon(playing ? 'pause' : 'play')}</button><button id="closeTrip" aria-label="Close route">${icon('x')}</button></div>
 <div class="stops">${stageNames()
   .map(
     (label, i) =>
       `<button aria-pressed="${step === i}" data-stop="${i}"><b>${i + 1}</b>${label}</button>`,
   )
   .join('')}</div>
 <div class="tripStory"><p role="status">${text[step]}</p><button data-do="report" data-missed="yes">${icon('flag')}${t('Missed pickup?', 'ശേഖരണം മുടങ്ങിയോ?')}</button></div>`
  trip.querySelector('select').onchange = (e) => choose(Number(e.target.value))
  trip.querySelectorAll('[data-stop]').forEach(
    (b) =>
      (b.onclick = () => {
        stop()
        step = Number(b.dataset.stop)
        draw()
        trip.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
      }),
  )
  trip.querySelector('#closeTrip').onclick = close
  trip.querySelector('#playTrip').onclick = () => {
    if (playing) stop()
    else {
      if (step === 3) step = 0
      playing = true
    }
    draw()
    trip.querySelector('#playTrip').focus({ preventScroll: true })
  }
  clearTimeout(timer)
  if (playing)
    timer = setTimeout(() => {
      step++
      if (step === 3) stop()
      draw()
    }, 4400)
  window.lucide?.createIcons({ root: trip })
}
function start() {
  stop()
  step = 0
  trip.hidden = false
  toggle.setAttribute('aria-expanded', 'true')
  playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  draw()
  hero.scrollIntoView({ block: 'start' })
}
function close() {
  stop()
  trip.hidden = true
  toggle.setAttribute('aria-expanded', 'false')
  delete hero.dataset.stop
  hero.classList.remove('rolling')
  hero.querySelector('.scene').classList.remove('inTransit')
  cab.querySelector('b').textContent = paths[stream][6]
}
toggle.onclick = () => (trip.hidden ? start() : close())
hero.querySelector('#openBins').onclick = () => {
  if (compact.matches) {
    sort.append(panel)
    sort.showModal()
  } else {
    panel.scrollIntoView({ block: 'nearest' })
    panel.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
  }
}
compact.onchange = () => {
  sort.close()
  document.querySelector('aside').prepend(panel)
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) {
    stop()
    draw()
  }
})
renderBins()
const mini = document.createElement('div')
mini.className = 'miniBins'
mini.innerHTML =
  '<button type="button" class="miniTitle">' +
  t('Which bin?', 'ഏത് ബിൻ?') +
  icon('search') +
  '</button>' +
  paths
    .map((p, i) =>
      bin(p, i)
        .replace('data-stream=', 'data-mini-stream=')
        .replace(' aria-pressed="false"', ''),
    )
    .join('')
mini.onclick = (e) => {
  const b = e.target.closest('button')
  if (!b) return
  hero.querySelector('#openBins').click()
  if (b.dataset.miniStream) choose(Number(b.dataset.miniStream))
  else panel.querySelector('#findItem').focus()
}
hero.append(mini)
export function showJourney(visible) {
  hero.hidden = !visible
  if (!visible) close()
}
