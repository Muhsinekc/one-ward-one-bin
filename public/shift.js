const form = document.querySelector('form'),
  fields = form.elements
const statusLine = document.querySelector('[role=status]'),
  entries = document.querySelector('#entries')
const prefix = 'owob-pickup-v1:'
if (/^#[1-9]\d{0,14}$/.test(location.hash))
  fields.job.value = location.hash.slice(1)
function update() {
  for (const field of [fields.kg, fields.facility]) {
    field.disabled = !!fields.reason.value
    field.parentNode.hidden = field.disabled
  }
}
fields.reason.onchange = update
function render() {
  entries.replaceChildren()
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(prefix))
    for (const k of keys) {
      const row = JSON.parse(localStorage.getItem(k))
      const card = document.createElement('article'),
        text = document.createElement('span'),
        remove = document.createElement('button')
      text.textContent =
        '#' +
        k.slice(prefix.length) +
        ' · ' +
        (row.reason || row.kg + ' kg · ' + row.facility) +
        ' · ' +
        new Date(row.time).toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
        }) +
        ' IST'
      remove.textContent = 'Remove note'
      remove.onclick = () => {
        if (confirm('Remove this device note? This cannot be undone.')) {
          localStorage.removeItem(k)
          render()
          statusLine.textContent = 'Note removed.'
        }
      }
      card.append(text, remove)
      entries.append(card)
    }
    if (!keys.length) entries.textContent = 'No pending stops on this device.'
  } catch {
    statusLine.textContent =
      'Cannot read this browser’s saved notes. Keep a paper record.'
  }
}
form.onsubmit = (e) => {
  e.preventDefault()
  const row = Object.fromEntries(new FormData(form))
  if (!row.reason && row.facility.trim().length < 2) {
    statusLine.textContent = 'Enter the facility name.'
    return
  }
  try {
    const key = prefix + row.job
    if (
      localStorage.getItem(key) &&
      !confirm('Replace your existing note for #' + row.job + '?')
    )
      return
    localStorage.setItem(key, JSON.stringify({ ...row, time: Date.now() }))
    statusLine.textContent =
      'Saved #' + row.job + ' on this device. Review it when online.'
    form.reset()
    update()
    render()
  } catch {
    statusLine.textContent = 'Could not save. Keep a paper record.'
  }
}
window.addEventListener('storage', render)
update()
render()
