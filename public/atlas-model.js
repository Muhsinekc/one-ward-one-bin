import { norm } from './india.js'
export const fields = ['province', 'district', 'council', 'ward']
export const key = (s, k) => {
  const v = norm(s)
  if (k === 'ward')
    return v
      .replace(/^ward\s*(no\.?\s*)?[#-]?\s*(?=\d)/, '')
      .replace(/^0+(?=\d)/, '')
  if (k === 'council')
    return v.replace(
      /\s+(?:grama? panchayat|panchayat|municipality|municipal corporation|corporation)$/,
      '',
    )
  return v
}
export const inScope = (row, scope) =>
  fields.every((k) => !scope[k] || key(scope[k], k) === key(row[k], k))
export function listing(body) {
  const all = body?.[2] || []
  return Array.isArray(all)
    ? all
    : Array.from({ length: all }, (_, i) => String(i + 1))
}
export const labelWard = (v) => (/^ward\s/i.test(v) ? v : 'Ward ' + v)
export const scopeName = (scope) =>
  scope.ward
    ? labelWard(scope.ward) + ' · ' + scope.council
    : scope.council || scope.district || scope.province || 'India'
const placeKey = (w) => JSON.stringify(fields.map((k) => key(w[k], k)))
export function summarize(records, scope) {
  const rows = records.filter((r) => inScope(r, scope))
  const cells = new Map(),
    covered = new Set(),
    bins = []
  for (const w of rows) {
    const area = placeKey(w)
    for (const p of w.piles) {
      if (!p.pin) continue
      const k = area + JSON.stringify(p.pin)
      const prev = cells.get(k)
      cells.set(k, {
        ...p,
        n: p.n + (prev?.n || 0),
        assigned: p.assigned + (prev?.assigned || 0),
        at: prev?.at > p.at ? prev.at : p.at,
        kind: 'pile',
        w,
      })
    }
    for (const b of w.bins) {
      bins.push({ ...b, kind: 'bin', w })
      covered.add(area)
    }
  }
  const piles = [...cells.values()].sort(
    (a, b) => b.n - a.n || Date.parse(b.at) - Date.parse(a.at),
  )
  return {
    rows,
    piles,
    bins,
    covered: covered.size,
    unmapped: bins.filter((b) => !b.pin).length,
    reports: piles.reduce((a, b) => a + b.n, 0),
    full: bins.filter((b) => ['Full', 'Overflowing'].includes(b.level)).length,
  }
}
export function choices(values, k) {
  const m = new Map()
  for (const v of values) if (v && !m.has(key(v, k))) m.set(key(v, k), v)
  return Array.from(m.values()).sort((a, b) =>
    a.localeCompare(b, 'en-IN', { numeric: true }),
  )
}
export function countWards(scope, idx, bodies) {
  if (scope.ward) return 1
  if (scope.council)
    return listing(
      bodies.find(
        (r) => key(r[0], 'council') === key(scope.council, 'council'),
      ),
    ).length
  return Object.entries(idx)
    .filter(([s]) => !scope.province || s === scope.province)
    .flatMap(([, rows]) => rows)
    .filter((r) => !scope.district || norm(r[1]) === norm(scope.district))
    .reduce((a, r) => a + r[3], 0)
}
// Approximate viewport centres and zoom only. These are never counted as bin or pile observations.
export const views = {
  'Andaman and Nicobar Islands': [10.8, 92.8, 6],
  'Andhra Pradesh': [15.7, 79.9, 6],
  'Arunachal Pradesh': [28.1, 94.6, 6],
  Assam: [26.35, 92.8, 6],
  Bihar: [25.75, 85.65, 7],
  Chandigarh: [30.73, 76.78, 11],
  Chhattisgarh: [21.3, 82, 6],
  'Dadra and Nagar Haveli and Daman and Diu': [20.47, 71.9, 7],
  Delhi: [28.63, 77.17, 10],
  Goa: [15.35, 74.04, 9],
  Gujarat: [22.6, 71.3, 6],
  Haryana: [29.12, 76.4, 7],
  'Himachal Pradesh': [31.9, 77.2, 7],
  'Jammu and Kashmir': [33.8, 75.2, 7],
  Jharkhand: [23.6, 85.4, 7],
  Karnataka: [14.65, 76.2, 6],
  Kerala: [10.5, 76.35, 6.75],
  Ladakh: [34.6, 77.6, 6],
  Lakshadweep: [10.8, 72.65, 7],
  'Madhya Pradesh': [23.55, 78.5, 6],
  Maharashtra: [19.4, 76.3, 6],
  Manipur: [24.76, 93.9, 8],
  Meghalaya: [25.52, 91.34, 8],
  Mizoram: [23.25, 92.8, 8],
  Nagaland: [26.1, 94.48, 8],
  Odisha: [20.45, 84.5, 6.5],
  Puducherry: [11.94, 79.8, 10],
  Punjab: [30.94, 75.45, 7],
  Rajasthan: [26.55, 73.95, 6],
  Sikkim: [27.58, 88.5, 9],
  'Tamil Nadu': [11, 78.45, 6.25],
  Telangana: [17.95, 79.1, 7],
  Tripura: [23.77, 91.74, 8],
  'Uttar Pradesh': [26.9, 80.8, 6],
  Uttarakhand: [30.15, 79.1, 7],
  'West Bengal': [23.8, 87.8, 6],
}
export function examples() {
  const at = new Date().toISOString()
  return [
    [1, 11.263, 75.782, 3, 3],
    [2, 11.254, 75.788, 2, 1],
    [3, 11.246, 75.781, 1, 0],
  ].map(([ward, lat, lng, n, m]) => ({
    province: 'Kerala',
    district: 'Kozhikode',
    council: 'Sample Panchayat',
    ward: String(ward),
    piles: Array.from({ length: n }, (_, i) => ({
      pin: [lat + i * 0.002, lng + i * 0.004],
      n: n - i,
      assigned: i === 1 ? 1 : 0,
      at,
    })),
    bins: Array.from({ length: m }, (_, i) => ({
      pin: [lat + 0.002 + i * 0.002, lng - 0.002 + i * 0.003],
      level: ['Empty', 'Full', 'Half full'][i],
      at,
    })),
  }))
}
