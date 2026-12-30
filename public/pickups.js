import { districts } from './districts.js'
const ml = localStorage.getItem('language') === 'ml'
const t = (a, b) => (ml ? b : a)
const choices = {
  seen: t('Truck spotted', 'വാഹനം കണ്ടു'),
  collected: t('Waste collected', 'ശേഖരിച്ചു'),
  missed: t('Pickup missed', 'ശേഖരണം മുടങ്ങി'),
}
const root = document.querySelector('#pickupBoard')
let userId = null,
  shared = false,
  location = null,
  version = 0
const title = t('Pickup board', 'ശേഖരണ വിവരങ്ങൾ')
root.innerHTML = `<button id="boardToggle" aria-controls="boardBody" aria-expanded="false"><i data-lucide="radio"></i><strong>${title}</strong><span>${t('What’s happening in your ward?', 'നിങ്ങളുടെ വാർഡിൽ എന്താണ് നടക്കുന്നത്?')}</span><b>${t('Check ward', 'വാർഡ് നോക്കുക')}</b><i data-lucide="chevron-down"></i></button>
<div id="boardBody" hidden>
 <p id="boardMode"></p>
 <form id="wardLookup">
 <label>${t('District', 'ജില്ല')}<select name="boardDistrict" required><option value="">${t('Choose district', 'ജില്ല തിരഞ്ഞെടുക്കുക')}</option>${districts.map(([d]) => '<option>' + d + '</option>').join('')}</select></label>
 <label>${t('Panchayat or municipality', 'പഞ്ചായത്ത് / നഗരസഭ')}<input name="council" placeholder="${t('Local body name', 'തദ്ദേശ സ്ഥാപനം')}" required minlength="2" maxlength="64"></label>
 <label>${t('Ward number', 'വാർഡ് നമ്പർ')}<input name="boardWard" type="number" min="1" max="999" required placeholder="12"></label>
 <button class="primary">${t('Check reports', 'വിവരങ്ങൾ നോക്കുക')}</button></form>
 <div id="boardResults" aria-live="polite"></div>
 <small>${t('Community observations from the past 24 hours. These are not official schedules or GPS locations. Use only a local body name, never a home address.', 'കഴിഞ്ഞ 24 മണിക്കൂറിലെ നാട്ടുകാരുടെ വിവരങ്ങൾ. ഔദ്യോഗിക സമയക്രമമോ GPS വിവരങ്ങളോ അല്ല. വീട്ടുവിലാസം നൽകരുത്.')}</small>
 </div>`
const toggle = root.querySelector('#boardToggle'),
  body = root.querySelector('#boardBody'),
  form = root.querySelector('form'),
  results = root.querySelector('#boardResults'),
  mode = root.querySelector('#boardMode')
function clear() {
  version++
  results.replaceChildren()
  location = null
}
export function setBoardUser(id) {
  if (userId !== id) {
    userId = id
    clear()
  }
}
toggle.onclick = async () => {
  body.hidden = !body.hidden
  toggle.setAttribute('aria-expanded', String(!body.hidden))
  if (body.hidden) return
  form.hidden = true
  try {
    const r = await fetch('/api/board')
    if (!r.ok) throw Error()
    shared = (await r.json()).shared
    mode.textContent = shared
      ? t(
          'Shared board · Checking sends the selected area to Supabase. Posting adds a status and a ward-specific anonymous code.',
          'പങ്കിട്ട ബോർഡ് · തിരഞ്ഞെടുത്ത പ്രദേശം Supabase-ലേക്ക് അയയ്ക്കുന്നു. റിപ്പോർട്ടിനൊപ്പം വാർഡിന് മാത്രമുള്ള കോഡും അയയ്ക്കും.',
        )
      : t(
          'Local board · Only visible on this server.',
          'പ്രാദേശിക ബോർഡ് · ഈ സെർവറിൽ മാത്രം.',
        )
    form.hidden = false
  } catch {
    mode.textContent = t(
      'Board unavailable. Reopen to try again.',
      'ബോർഡ് ലഭ്യമല്ല. വീണ്ടും തുറക്കുക.',
    )
  }
}
form.oninput = clear
form.onsubmit = (e) => {
  e.preventDefault()
  location = Object.fromEntries(new FormData(form))
  location = {ward:Number(location.boardWard),district:location.boardDistrict,council:location.council}
  lookup(null)
}
async function lookup(state) {
  if (!location) return
  const current = ++version
  results.textContent = t('Checking…', 'പരിശോധിക്കുന്നു…')
  try {
    const r = await fetch('/api/board', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...location, state }),
    })
    const data = await r.json()
    if (current !== version) return
    if (!r.ok) throw Error(data.error)
    const sum = data.seen + data.collected + data.missed
    const last = data.latest
      ? new Date(data.latest).toLocaleString(ml ? 'ml-IN' : 'en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short',
        }) + ' IST'
      : ''
    results.innerHTML = `<div class="line"><strong>${sum ? t('Last report', 'അവസാന വിവരം') + ' · ' + last : t('No reports in the past 24 hours', 'കഴിഞ്ഞ 24 മണിക്കൂറിൽ റിപ്പോർട്ടുകളില്ല')}</strong><button class="quiet" type="button" data-update="">${t('Refresh', 'പുതുക്കുക')}</button></div>
 <div class="pickupCounts">${Object.entries(choices)
   .map(([k, n]) => '<div><b>' + data[k] + '</b>' + n + '</div>')
   .join('')}</div>
 ${
   userId
     ? `<p>${t('Your latest observation replaces your previous one in this ward.', 'ഈ വാർഡിൽ നിങ്ങളുടെ ഏറ്റവും പുതിയ വിവരം മാത്രം നിലനിൽക്കും.')}</p><div class="reportOptions">${Object.entries(
         choices,
       )
         .map(
           ([k, n]) =>
             '<button data-update="' +
             k +
             '" aria-pressed="' +
             (k === data.mine) +
             '">' +
             n +
             '</button>',
         )
         .join(
           '',
         )}${data.mine ? '<button data-update="withdraw">' + t('Withdraw', 'പിൻവലിക്കുക') + '</button>' : ''}</div>`
     : '<button class="quiet" data-do="login">' +
       t('Log in to report a pickup', 'വിവരം നൽകാൻ ലോഗിൻ ചെയ്യുക') +
       '</button>'
 }`
  } catch (e) {
    if (current === version) results.textContent = e.message
  }
}
results.onclick = (e) => {
  const b = e.target.closest('[data-update]')
  if (b) lookup(b.dataset.update || null)
}
