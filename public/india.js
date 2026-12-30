export const states = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]
export const norm = (v) =>
  String(v || '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
export const validPlace = (value) =>
  typeof value === 'string' &&
  value.trim().length >= 2 &&
  value.length <= 64 &&
  /^[\p{L}\p{M}\p{N} .()'&\u200c\u200d-]+$/u.test(value) &&
  /\p{L}/u.test(value)
export const options = (current = '') =>
  '<option value="">Choose state or UT</option>' +
  states
    .map(
      (s) =>
        '<option value="' +
        s +
        '" ' +
        (s === current ? 'selected' : '') +
        '>' +
        s +
        '</option>',
    )
    .join('')
export function locationFields(obj = {}, required = false) {
  const esc = (v) =>
    String(v || '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
  return (
    '<label>State / UT<select name="province" ' +
    (required ? 'required' : '') +
    '>' +
    options(obj.province) +
    '</select></label><label>District<input name="district" maxlength="64" ' +
    (required ? 'required' : '') +
    ' value="' +
    esc(obj.district) +
    '"></label><label>Local body<input name="council" placeholder="Panchayat, municipality or corporation" maxlength="64" ' +
    (required ? 'required' : '') +
    ' value="' +
    esc(obj.council) +
    '"></label>'
  )
}
export function sameWard(a, b) {
  return ['province', 'district', 'council', 'ward'].every(
    (k) => norm(a[k]) === norm(b?.[k]),
  )
}
export function explorer(items, selected) {
  const counts = new Map()
  for (const p of items)
    counts.set(p.province || '', (counts.get(p.province || '') || 0) + 1)
  const buttons = ['*', ...states, ''].map(
    (s) =>
      '<button data-do="region" data-region="' +
      s +
      '" aria-pressed="' +
      (selected === s) +
      '"><span>' +
      (s === '*' ? 'All India' : s || 'Location missing') +
      '</span><b>' +
      (s === '*' ? items.length : counts.get(s) || 0) +
      '</b></button>',
  )
  return (
    '<div class="card side"><h3>Reports across India</h3><p>Filter by state or union territory. Search by district, local body or ward to narrow the results.</p><div class="indiaGrid">' +
    buttons[0] +
    buttons
      .slice(1)
      .filter((_, i) => counts.has(states[i] || ''))
      .join('') +
    '</div><details><summary>Browse all 36 states and UTs</summary><div class="indiaGrid">' +
    buttons.slice(1, -1).join('') +
    '</div></details></div>'
  )
}
