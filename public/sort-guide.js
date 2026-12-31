// Match only catalogue entries. Unrecognised text never chooses a waste stream.
const items = [
  [0, 'Banana peel', 'banana skin केला വാഴപ്പഴം வாழைப்பழம்'],
  [0, 'Fruit peels', 'apple orange mango fruit छिलका പഴം பழம்'],
  [0, 'Vegetable scraps', 'vegetables onion carrot सब्जी പച്ചക്കറി காய்கறி'],
  [0, 'Leftover food', 'rice scraps food खाना ഭക്ഷണം உணவு'],
  [0, 'Fallen leaves', 'garden leaves पत्ते ഇല இலை'],
  [1, 'Clean plastic bottle', 'empty PET bottle बोतल കുപ്പി பாட்டில்'],
  [1, 'Clean cardboard', 'carton box गत्ता കാർഡ്ബോർഡ് அட்டை'],
  [1, 'Newspaper', 'paper अखबार കടലാസ് പത്രം காகிதம்'],
  [1, 'Clean metal can', 'aluminium drinks tin metal धातु ലോഹം உலோகம்'],
  [2, 'Used sanitary pad', 'period pads पैड പാഡ് நாப்கின்'],
  [2, 'Used diaper', 'diapers nappy nappies डायपर ഡയപ്പർ டயப்பர்'],
  [3, 'Old bulb', 'lamp light bulbs बल्ब ബൾബ് பல்பு'],
  [3, 'Leftover paint', 'paint can पेंट പെയിന്റ് பெயிண்ட்'],
]
export function findItems(q) {
  const key = q.trim().normalize('NFKC').toLowerCase()
  if (!key) return []
  return items
    .filter(([, label, tags]) =>
      [label, tags].some((s) => s.toLowerCase().includes(key)),
    )
    .slice(0, 5)
}
export function makeFinder(panel, choose, labels, words) {
  const field = panel.querySelector('#findItem'),
    list = panel.querySelector('#foundItems')
  field.addEventListener('input', () => {
    list.replaceChildren()
    if (!field.value.trim()) return
    const matches = findItems(field.value)
    if (!matches.length) list.textContent = words
    for (const [i, label] of matches) {
      const b = document.createElement('button')
      b.type = 'button'
      b.textContent = label + ' → ' + labels[i]
      b.onclick = () => {
        field.value = label
        list.replaceChildren()
        choose(i, label)
        panel
          .querySelector('[aria-pressed=true]')
          .focus({ preventScroll: true })
      }
      list.append(b)
    }
  })
  field.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      list.querySelector('button')?.click()
    }
    if (e.key === 'ArrowDown' && list.firstElementChild) {
      e.preventDefault()
      list.firstElementChild.focus()
    }
  }
}
