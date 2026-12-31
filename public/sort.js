const $ = (s) => document.querySelector(s)
const items = [
  ['🍌 Banana peel', 0],
  ['🧴 Clean plastic bottle', 1],
  ['🩹 Used sanitary pad', 2],
  ['💡 Old bulb', 3],
  ['🍃 Fallen leaves', 0],
  ['📦 Clean cardboard', 1],
  ['🧷 Used nappy', 2],
  ['🎨 Leftover paint', 3],
]
const streams = ['Wet', 'Dry', 'Sanitary', 'Special care']
const notes = [
  'Composting can turn this into soil conditioner.',
  'A sorting centre separates recyclable materials.',
  'Wrap separately for the designated collection service.',
  'Use an authorised collection point.',
]
let deck, correct, miss
function draw() {
  $('progress').value = 8 - deck.length
  $('#item').textContent = deck.length
    ? deck[0][0]
    : 'Finished · ' + correct + ' of 8 right on the first try'
  $('#again').hidden = !!deck.length
  $('#targets').hidden = !deck.length
}
function begin() {
  deck = [...items]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  correct = 0
  miss = false
  $('[role=status]').textContent = ''
  draw()
}
function check(i) {
  if (!deck.length) return
  const [name, k] = deck[0]
  if (i !== k) {
    miss = true
    $('[role=status]').textContent = 'Try another bin. Hint: ' + notes[k]
    return
  }
  if (!miss) correct++
  miss = false
  deck.shift()
  $('[role=status]').textContent = name + ' → ' + streams[k] + '. ' + notes[k]
  draw()
}
$('#item').ondragstart = (e) =>
  e.dataTransfer.setData('text/plain', 'ward-item')
streams.forEach((stream, i) => {
  const bin = document.createElement('button')
  bin.textContent = stream
  bin.onclick = () => check(i)
  bin.ondragover = (e) => e.preventDefault()
  bin.ondrop = (e) => {
    e.preventDefault()
    if (e.dataTransfer.getData('text/plain') === 'ward-item') check(i)
  }
  $('#targets').append(bin)
})
$('#again').onclick = begin
begin()
