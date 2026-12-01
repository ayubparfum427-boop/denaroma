// Joylashuvni do'kon koordinatasi bilan solishtirish (davomatni tekshirish)
export const hasGeo = (b) => b && b.lat != null && b.lat !== '' && b.lng != null && b.lng !== ''
export function distM(a, b) {
  const R = 6371000, r = (x) => (x * Math.PI) / 180
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(h)))
}
// status: ok | far | noloc | nostore
export function geoCheck(branch, loc) {
  if (!hasGeo(branch)) return { status: 'nostore' }
  if (!loc) return { status: 'noloc' }
  const dist = distM({ lat: +branch.lat, lng: +branch.lng }, loc)
  return { status: dist <= (+branch.radius || 100) ? 'ok' : 'far', dist }
}
export const fmtDist = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m')
export const geoText = (g) => ({
  ok: `✅ Do'konda (${fmtDist(g.dist || 0)} masofada)`,
  far: `⚠️ DO'KONDAN UZOQDA: ${fmtDist(g.dist || 0)}`,
  noloc: '⚠️ Joylashuv olinmadi (ruxsat berilmagan)',
  nostore: "📍 Do'kon joylashuvi kiritilmagan",
}[g.status])
