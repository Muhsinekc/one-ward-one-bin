import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
const dest = 'docs/'
mkdirSync(dest + 'leaflet/images', { recursive: true })
const copy = (src, name) => copyFileSync(src, dest + name)
for (const file of [
  'icon.svg',
  'india.js',
  'ward-scene.js',
  'network.css',
  'network.js',
  'map.js',
  'map.css',
  'kerala.svg',
])
  copy('public/' + file, file)
for (const file of ['style.css', 'journey.css'])
  writeFileSync(
    dest + file,
    readFileSync('public/' + file, 'utf8').replaceAll('url(/', 'url('),
  )
for (const file of [
  'leaflet.css',
  'leaflet.js',
  'images/marker-icon.png',
  'images/marker-icon-2x.png',
  'images/marker-shadow.png',
  'images/layers.png',
  'images/layers-2x.png',
])
  copy('node_modules/leaflet/dist/' + file, 'leaflet/' + file)
copy('node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'supabase.js')
copy(
  'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  'font.woff2',
)
for (const lib of [
  'leaflet',
  '@supabase/supabase-js',
  '@fontsource-variable/manrope',
])
  copy(
    'node_modules/' + lib + '/LICENSE',
    lib.split('/').pop() + '-LICENSE.txt',
  )
const host = 'https://ogwlouufkyoabdnuccmv.supabase.co'
function html(file, connect, images) {
  return readFileSync('public/' + file, 'utf8').replace(
    '<head>',
    `<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' ${connect}; img-src 'self' data: blob: ${images}; media-src 'self' blob: ${host}; base-uri 'none'; form-action 'none'; object-src 'none'">
<meta name="referrer" content="strict-origin-when-cross-origin">`,
  )
}
writeFileSync(
  dest + 'index.html',
  html(
    'network.html',
    host +
      ' wss://ogwlouufkyoabdnuccmv.supabase.co https://nominatim.openstreetmap.org',
    host + ' https://tile.openstreetmap.org',
  )
    .replace(
      '</head>',
      `<link rel="stylesheet" href="leaflet/leaflet.css"><link rel="stylesheet" href="home.css"><link rel="stylesheet" href="community.css"><link rel="stylesheet" href="atlas.css">
    <link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="app-192.png"><meta name="theme-color" content="#124737">
    <script defer src="icons.js"></script><script defer src="leaflet/leaflet.js"></script>
    <script type="module" src="home.js"></script></head>`,
    )
    .replace(
      '<span>INDIA</span>',
      `<nav class="topLinks" aria-label="Explore"><a href="#atlas">Waste map</a><a href="#workspace">Community reports</a><a href="#journey">Bins &amp; truck</a><a href="trial.html">Volunteer hub</a></nav><button class="pileCTA" type="button" data-report-pile><i data-lucide="map-pin-plus"></i>Report waste</button><select id="lang" aria-label="Language"><option value="en">English</option><option value="hi">हिन्दी</option><option value="ml">മലയാളം</option><option value="ta">தமிழ்</option></select><a id="joinTop" href="#joinWard">Join in</a>`,
    )
    .replace(
      '<div class="wrap" id="workspace">',
      `<main id="atlas" aria-label="Public waste map"></main><div id="journey"></div><button id="myRoute" type="button" hidden><i data-lucide="list-checks"></i>My tracker</button>
    <div class="homeGrid"><aside><div class="card" id="binPanel"></div></aside><section id="portal"><div class="wrap" id="workspace">`,
    )
    .replace(
      '<dialog id="editor">',
      `</section></div><dialog id="sortModal"></dialog><dialog id="editor">`,
    )
    .replace(
      '<script defer src="/supabase.js"',
      '<script defer src="passkeys.js"></script><script defer src="/supabase.js"',
    )
    .replace(
      /<div class="modeBar">[\s\S]*?<\/div>/,
      '<nav class="modeBar" aria-label="Shortcuts"><a href="#atlas"><i data-lucide="map"></i>Map</a><a href="#workspace"><i data-lucide="layout-grid"></i>Feed</a><a href="#journey"><i data-lucide="truck"></i>Truck</a><a href="sort.html"><i data-lucide="gamepad-2"></i>Play</a><a href="trial.html"><i data-lucide="book-open"></i>Guide</a></nav>',
    )
    .replace(
      '</body>',
      '<footer class="communityFoot"><a href="sort.html">Play &amp; learn</a><a href="privacy.html#directory">Map sources</a><a href="privacy.html">Privacy & guidelines</a><a href="?preview=1">Dashboard preview</a><button id="install">Install app</button></footer></body>',
    )
    .replace('<body>', '<body data-hosted>')
    .replace(
      'Ward network · One Ward One Bin',
      'One Ward One Bin · Community waste action across India',
    )
    .replace(
      'width="35" src="/icon.svg" alt="" />One Ward One Bin',
      'width="49" height="46" src="/ward-logo.svg" alt="" /><strong>One Ward,<br>One Bin</strong>',
    )
    .replace('href="/icon.svg"', 'href="/ward-logo.svg"')
    .replaceAll('="/', '="./'),
)
writeFileSync(
  dest + 'map.html',
  html(
    'map.html',
    'https://nominatim.openstreetmap.org',
    'https://tile.openstreetmap.org',
  ).replace('href="network.html"', 'href="./"'),
)
copy(
  'node_modules/@simplewebauthn/browser/dist/bundle/index.umd.min.js',
  'passkeys.js',
)
copy('node_modules/@simplewebauthn/browser/LICENSE.md', 'passkeys-LICENSE.md')
for (const name of [
  'community.js',
  'atlas-model.js',
  'atlas.js',
  'explorer.js',
  'atlas.css',
  'ward-logo.svg',
  'community.css',
  'sort-guide.js',
  'cleanup.webp',
  'extras.js',
  'device.js',
  'shift.html',
  'shift.js',
  'shift.css',
  'privacy.html',
  'sort.html',
  'sort.js',
  'trial.html',
  'trial.js',
  'home.js',
  'home.css',
  'journey.js',
  'pulse.js',
  'manifest.webmanifest',
  'app-192.png',
  'app-512.png',
  'sw.js',
])
  copy('public/' + name, name)
copy('node_modules/lucide/dist/umd/lucide.min.js', 'icons.js')
copy('node_modules/qrcode-generator/dist/qrcode.mjs', 'qr.js')
copy('node_modules/lucide/LICENSE', 'lucide-LICENSE.txt')
writeFileSync(dest + '.nojekyll', '')
