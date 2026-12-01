import { money, branchName, hoursOf, fmtH, tg, update, uid, uzLong, shiftPay } from './store.js'

const PAY = { naqd: 'Naqd', qr: 'Click/QR', karta: 'Karta', nasiya: 'Nasiya (qarz)' }
const PAYI = { naqd: '💵', qr: '📱', karta: '💳', nasiya: '🧾' }
export const visitKey = (userId, t = Date.now()) => dayKey(t) + ':' + userId
const pct = (n, v) => (v > 0 ? Math.min(100, Math.round((n / v) * 100)) : null)
export const dayStart = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }
export const reportReady = (s) => !!(s.settings.reportBotToken && s.settings.reportChatId)
export const pctOf = pct
export const commRate = (s, u) => (s.settings.commissionOn === false ? 0 : (u?.commission != null && u.commission !== '' ? +u.commission : s.settings.commissionPct ?? 7))
export const commOf = (s, u, sum) => Math.round((sum * commRate(s, u)) / 100)
export const tgReport = (s, text) => tg(s.settings.reportBotToken, s.settings.reportChatId, text)

export function sellerStats(s, userId, from, to) {
  const sales = s.sales.filter((x) => x.userId === userId && x.items?.length && x.date >= from && x.date < to)
  const pays = {}
  sales.forEach((x) => { pays[x.pay] = (pays[x.pay] || 0) + x.total })
  const sold = {}
  sales.forEach((x) => x.items.forEach((i) => { const k = i.name; sold[k] = sold[k] || { f: 0, ml: 0 }; if (i.kind === 'flakon') sold[k].f += i.qty; else sold[k].ml += i.ml }))
  const shifts = s.shifts.filter((x) => x.userId === userId && x.start >= from && x.start < to)
  const visits = s.visits?.[visitKey(userId, from)] || 0
  const sum0 = sales.reduce((a, x) => a + x.total, 0)
  const usr = s.users.find((x) => x.id === userId)
  const wage = shifts.reduce((a, x) => a + (x.end ? x.pay || 0 : shiftPay(s, usr, x).pay), 0)
  const lunch = shifts.length ? +(s.settings.lunchPay || 0) : 0
  const comm0 = commOf(s, usr, sum0)
  return {
    comm: commOf(s, s.users.find((x) => x.id === userId), sum0), rate: commRate(s, s.users.find((x) => x.id === userId)),
    visits, conv: pct(sales.length, visits), avg: sales.length ? Math.round(sum0 / sales.length) : 0,
    n: sales.length,
    sum: sales.reduce((a, x) => a + x.total, 0),
    pays,
    disc: sales.reduce((a, x) => a + (x.discount || 0), 0),
    extra: sales.reduce((a, x) => a + (x.extra || 0), 0),
    cheap: sales.reduce((a, x) => a + (x.cheap || 0), 0),
    below: sales.reduce((a, x) => a + (x.below || 0), 0),
    hours: shifts.reduce((a, x) => a + hoursOf(x), 0),
    otH: shifts.reduce((a, x) => a + (x.end ? x.otH || 0 : shiftPay(s, usr, x).ot), 0), otPay: shifts.reduce((a, x) => a + (x.end ? x.otPay || 0 : shiftPay(s, usr, x).otPay), 0),
    wage, lunch, total: wage + comm0 + lunch,
    sold,
  }
}
const soldText = (sold) => Object.entries(sold).map(([k, v]) => `${k} ${[v.f ? v.f + ' flakon' : '', v.ml ? Math.round(v.ml * 10) / 10 + ' ml' : ''].filter(Boolean).join(' + ')}`).join('; ')

const payLines = (pays) => Object.keys(PAY).map((k) => `   ${PAYI[k]} ${PAY[k]}: ${money(pays[k] || 0)}`)

export function sellerText(s, u, from = dayStart(), to = from + 864e5) {
  const r = sellerStats(s, u.id, from, to)
  const L = [`📊 Kunlik hisobot · ${uzLong(from)}`, `👤 ${u.name} · 🏬 ${branchName(s, u.branchId)}`]
  if (r.hours) L.push(`⏱ Ish vaqti: ${fmtH(r.hours)}`)
  L.push('', `👥 Do'konga kelgan mijozlar: ${r.visits || '—'}${r.visits ? ' ta' : ''}`, `🛍 Xarid qildi: ${r.n} ta${r.conv != null ? ` (${r.conv}%)` : ''}`)
  L.push('', `🧾 Cheklar: ${r.n} ta`, `💰 Kunlik savdo: ${money(r.sum)}`, ...payLines(r.pays), `📈 O'rtacha chek: ${money(r.avg)}`)
  if (r.rate) L.push(`🎁 Xodim haqi (${r.rate}%): ${money(r.comm)}`)
  if (r.otH > 0) L.push(`➕ Qo'shimcha ish soati: ${fmtH(r.otH)} = ${money(r.otPay)}`)
  if (r.hours) L.push(`💼 Bugungi ish haqi: soatbay ${money(r.wage)} + haq ${money(r.comm)}${r.lunch ? ` + obed ${money(r.lunch)}` : ''} = ${money(r.total)}`)
  if (r.disc) L.push(`🏷 Chegirma: −${money(r.disc)}`)
  if (r.extra) L.push(`⬆️ Narxdan qimmat sotilgan: +${money(r.extra)}`)
  if (r.cheap) L.push(`⬇️ Tizim narxidan arzon: −${money(-r.cheap)}`)
  if (r.below) L.push(`⚠️ Chegaradan arzon: −${money(r.below)}`)
  const st = soldText(r.sold); if (st) L.push('', `🛒 Sotilgan: ${st}`)
  return L.join('\n')
}

export function totalRows(s, from = dayStart(), to = from + 864e5) {
  return s.users.map((u) => ({ u, ...sellerStats(s, u.id, from, to) })).filter((r) => r.n || r.hours).sort((a, b) => b.sum - a.sum)
}
export function totalText(s, from = dayStart(), to = from + 864e5) {
  const rows = totalRows(s, from, to)
  const T = (k) => rows.reduce((a, r) => a + r[k], 0)
  const L = [`📊 Kunlik jamlanma · ${uzLong(from)}`, `🏢 ${s.settings.shop || 'Atir POS'}`, '']
  rows.forEach((r, i) => L.push(`${i + 1}. ${r.u.name} (${branchName(s, r.u.branchId)})\n    ${r.n} ta${r.visits ? ' / ' + r.visits + ' kelgan' + (r.conv != null ? ' (' + r.conv + '%)' : '') : ''} · ${money(r.sum)}${r.below ? ' ⚠️' : ''}`))
  if (!rows.length) L.push("Bugun savdo bo'lmadi")
  const n = T('n'), v = T('visits'), sum = T('sum')
  L.push('', `👥 Kelgan mijozlar: ${v || '—'}${v ? ' ta' : ''}`, `🛍 Xarid qildi: ${n} ta${pct(n, v) != null ? ` (${pct(n, v)}%)` : ''}`, '', `🧾 Jami cheklar: ${n} ta`, `💰 Jami savdo: ${money(sum)}`)
  const pays = {}; rows.forEach((r) => Object.entries(r.pays).forEach(([k, x]) => { pays[k] = (pays[k] || 0) + x }))
  L.push(...payLines(pays), `📈 O'rtacha chek: ${money(n ? Math.round(sum / n) : 0)}`)
  if (T('comm')) L.push(`🎁 Xodimlarga haq (savdodan %): ${money(T('comm'))}`)
  if (T('disc')) L.push(`🏷 Chegirmalar: −${money(T('disc'))}`)
  if (T('extra')) L.push(`⬆️ Qimmat sotilgan: +${money(T('extra'))}`)
  if (T('cheap')) L.push(`⬇️ Tizim narxidan arzon: −${money(-T('cheap'))}`)
  if (T('below')) L.push(`⚠️ Chegaradan arzon: −${money(T('below'))}`)
  const byB = {}; rows.forEach((r) => { const o = (byB[r.u.branchId] ||= { sum: 0, n: 0, v: 0 }); o.sum += r.sum; o.n += r.n; o.v += r.visits })
  const bl = Object.entries(byB); if (bl.length > 1) { L.push('', "🏬 Filiallar bo'yicha:"); bl.sort((a, b) => b[1].sum - a[1].sum).forEach(([b, o]) => L.push(`• ${branchName(s, b)}: ${money(o.sum)}${o.v ? ` · ${o.n}/${o.v} (${pct(o.n, o.v)}%)` : ''}`)) }
  return L.join('\n')
}

const log = (kind, userId, ok) => update((d) => { d.reportLog ||= []; d.reportLog.push({ id: uid(), date: Date.now(), kind, userId: userId || null, day: dayKey(), ok }); if (d.reportLog.length > 300) d.reportLog = d.reportLog.slice(-300) })

export async function sendSeller(s, u, auto = false) {
  if (!reportReady(s)) return false
  const ok = await tgReport(s, sellerText(s, u)); log(auto ? 'sotuvchi-auto' : 'sotuvchi', u.id, ok); return ok
}
export async function sendTotal(s, auto = false) {
  if (!reportReady(s)) return false
  const ok = await tgReport(s, totalText(s)); log(auto ? 'jamlanma-auto' : 'jamlanma', null, ok); return ok
}

/** Belgilangan vaqtda: bugungi jamlanma + hali yuborilmagan sotuvchi hisobotlari (ilova ochiq bo'lsa) */
let busy = false
export async function autoTick(s) {
  const st = s.settings
  if (busy || !st.reportAuto || !reportReady(s)) return
  const [h, m] = String(st.reportTime || '21:00').split(':').map(Number)
  const now = new Date(); if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return
  const k = dayKey(); const lg = s.reportLog || []
  if (lg.some((x) => x.day === k && x.kind === 'jamlanma-auto')) return
  busy = true
  try {
    for (const r of totalRows(s)) { if (r.u.role !== 'rahbar' && !lg.some((x) => x.day === k && x.userId === r.u.id && x.kind.startsWith('sotuvchi'))) await sendSeller(s, r.u, true) }
    await sendTotal(s, true)
  } finally { busy = false }
}
