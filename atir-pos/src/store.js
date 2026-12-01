import { useSyncExternalStore } from 'react'
import { createClient } from '@supabase/supabase-js'
import { createSync, supabaseBackend } from './sync.js'

const KEY = 'atir-pos-state-v3'
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export const PERM_GROUPS = [
  ['Bo\'limlarga kirish', [
    ['kassa', '🛒 Kassa (sotuv qilish)'], ['mijozlar', '👤 Mijozlar'], ['ombor', '📦 Ombor (o\'z filiali, ko\'rish)'],
    ['savdolarim', '📊 Mening savdolarim va grafiklar'], ['vazifalar', '✅ Vazifalar'], ['qoidalar', '📜 Qoidalar'], ['smenalar', '🗓️ Smenalar'],
  ]],
  ['Amallar', [
    ['nasiya', '🧾 Nasiyaga sotish'], ['bonus', '🎁 Mijoz bonusidan foydalanish'], ['razlivOchish', '🔓 Flakonni razlivga ochish'],
    ['omborKirim', '➕ Omborga kirim qilish'], ['omborUmumiy', '🏢 Umumiy ombor va barcha filial qoldiqlarini ko\'rish'], ['omborKochirish', '⇄ Ombor/filiallar orasida ko\'chirma yaratish'], ['omborTasdiq', '✔️ Ko\'chirmalarni tasdiqlash'], ['omborTahrir', '✏️ Ombor: mahsulot qo\'shish va tahrirlash'], ['narxFilial', '💲 Filial narxlarini belgilash (o\'z filiali uchun)'],
    ['filialNazorat', '🛡️ O\'z filiali savdo nazorati (barcha sotuvchilar)'], ['mijozQoshish', '✍️ Mijoz qo\'shish / tahrirlash'], ['qarzQabul', '💰 Mijoz qarzini qabul qilish'],
    ['chegirma', '🏷️ Chegirma berish'], ['narxTahrir', '✏️ Sotuv narxini o\'zgartirish'], ['hisobotlarim', '📈 Hisobotlarim bo\'limi'], ['xarajat', '💸 Xarajat va qarzlar (o\'z filiali: kiritish va tahrirlash)'],
  ]],
]
export const ALL_PERMS = PERM_GROUPS.flatMap(([, l]) => l.map(([k]) => k))
export const PERM_PRESETS = {
  'Oddiy sotuvchi': ['kassa', 'mijozlar', 'savdolarim', 'vazifalar', 'qoidalar', 'smenalar', 'bonus', 'mijozQoshish', 'chegirma', 'narxTahrir', 'hisobotlarim'],
  'Katta sotuvchi': ['kassa', 'mijozlar', 'ombor', 'savdolarim', 'vazifalar', 'qoidalar', 'smenalar', 'nasiya', 'bonus', 'razlivOchish', 'mijozQoshish', 'qarzQabul', 'chegirma', 'narxTahrir', 'hisobotlarim'],
  'Filial mudiri': ALL_PERMS.filter((k) => k !== 'omborTahrir'),
  'Ombor xodimi': ['ombor', 'omborKirim', 'omborUmumiy', 'omborKochirish', 'omborTasdiq', 'omborTahrir', 'vazifalar', 'qoidalar', 'smenalar'],
  'Faqat kassa': ['kassa', 'qoidalar', 'smenalar', 'mijozQoshish'],
}
export const permsFrom = (keys) => Object.fromEntries(ALL_PERMS.map((k) => [k, keys.includes(k)]))
const mkRole = (id, name, icon, keys) => ({ id, name, icon, perms: permsFrom(keys) })
export const DEFAULT_ROLES = [
  mkRole('sotuvchi', 'Sotuvchi', '🛒', PERM_PRESETS['Oddiy sotuvchi']),
  mkRole('katta', 'Katta sotuvchi', '🌟', PERM_PRESETS['Katta sotuvchi']),
  mkRole('filial', 'Filial rahbari', '🏬', ALL_PERMS.filter((k) => !['omborTahrir', 'omborUmumiy'].includes(k))),
  mkRole('ombor', 'Ombor xodimi', '📦', PERM_PRESETS['Ombor xodimi']),
  mkRole('ombor-sotuvchi', 'Ombor + sotuvchi', '🧩', [...new Set([...PERM_PRESETS['Ombor xodimi'], ...PERM_PRESETS['Oddiy sotuvchi']])]),
  mkRole('kassir', 'Kassir', '💳', PERM_PRESETS['Faqat kassa']),
]
export const roleOf = (s, u) => (s.settings.roles || []).find((r) => r.id === u?.roleId)
export const can = (user, k) => user?.role === 'rahbar' || !!user?.perms?.[k]
// Filialga xos narx: p.prices[branchId] bo'sh bo'lsa umumiy narx ishlatiladi
export const priceOf = (p, bid) => {
  const o = (bid && p.prices?.[bid]) || {}
  const g = (k) => (o[k] != null && o[k] !== '' ? +o[k] : +p[k] || 0)
  return { priceFlakon: g('priceFlakon'), priceMl: g('priceMl'), minPriceFlakon: g('minPriceFlakon'), minPriceMl: g('minPriceMl'), custom: Object.values(o).some((v) => v != null && v !== '') }
}
// Ilova ichidagi bildirishnomalar (update() ichida chaqiriladi)
export const notifyUsers = (d, ids, text, kind = 'info', ref = null) => {
  d.notifs = d.notifs || []
  const now = Date.now()
  ids.forEach((to) => d.notifs.push({ id: uid(), date: now, to, text, kind, ref, read: false }))
  if (d.notifs.length > 400) d.notifs = d.notifs.slice(-300)
}
// Ko'chirmadan xabardor bo'ladigan xodimlar: rahbar, umumiy ombor xodimlari, ishtirok etayotgan filiallar rahbarlari/tasdiqlovchilari
export const transferAudience = (d, t, actorId) => d.users.filter((u) => u.id !== actorId && (
  u.role === 'rahbar' || !!u.perms?.omborUmumiy ||
  ([t.from, t.to].includes(u.branchId) && (!!u.perms?.omborTasdiq || u.roleId === 'filial' || !!u.perms?.filialNazorat))
)).map((u) => u.id)
export const canPrice = (user, bid) => user?.role === 'rahbar' || (!!user?.perms?.narxFilial && (!bid || bid === user.branchId))

const DEFAULT_BRANCHES = ['Bosh filial', '2-filial', '3-filial', '4-filial', '5-filial'].map((name, i) => ({ id: 'b' + (i + 1), name, address: '', phone: '', manager: '' }))

const initial = () => ({
  updatedAt: 0,
  settings: {
    shop: 'ATIR POS', logo: '', qrLink: '', cardNumber: '',
    bossBotToken: '', bossChatId: '', custBotToken: '', reportBotToken: '', reportChatId: '', reportSeller: true, reportAuto: true, reportTime: '21:00',
    notifyShift: true, notifySale: false, notifyTask: true, notifyLowStock: true, notifyTransfer: true, notifyExpense: true,
    lockMin: 5, maxDiscountPct: 15, commissionPct: 7, commissionOn: true, shiftNormalH: 10, overtimeRate: 10000, lunchPay: 20000, geoBlock: false, bonusPercent: 3, bonusEnabled: true,
    shopPhone: '', shopAddress: '', receiptFooter: 'Rahmat!',
    mlChips: '3,5,10,15,20,30,50,100', mlMax: 100,
    payMethods: { naqd: true, qr: true, karta: true, nasiya: true }, nasiyaLimit: 0,
    lowFlakon: 1, lowMl: 100,
    defaultHourly: 6000, defaultPreset: 'Oddiy sotuvchi', defaultRoleId: 'sotuvchi', roles: DEFAULT_ROLES, sendLocation: true,
    modules: { vazifalar: true, qoidalar: true, smenalar: true, telegram: true },
    animations: true,
    recipeMoy: 0.56, recipeIng: 0.6,
    recipes: { 3: { moy: 1.7, ing: 1.8 }, 5: { moy: 2.8, ing: 3 }, 15: { moy: 8.4, ing: 9 }, 10: { moy: 5.6, ing: 6 }, 20: { moy: 11.2, ing: 12 }, 30: { moy: 16.8, ing: 18 }, 50: { moy: 28, ing: 30 }, 100: { moy: 56, ing: 60 } },
  },
  branches: DEFAULT_BRANCHES, transfers: [], reportLog: [], visits: {}, stockLog: [], notifs: [], expenses: [],
  users: [
    { id: 'u1', name: 'Rahbar', role: 'rahbar', pin: '1111', hourly: 0, branchId: 'b1' },
    { id: 'u2', name: 'Xodim', role: 'xodim', pin: '2222', hourly: 6000, branchId: 'b1' },
  ],
  products: [], customers: [], sales: [], shifts: [], corrections: [], payables: [],
  tasks: [], rules: [], plan: [],
  ...(import.meta.env.VITE_DEMO ? demo() : {}),
})

function demo() {
  const d = demo0()
  d.branches = DEFAULT_BRANCHES.map((b) => ({ ...b }))
  { const dp = d.products.find((x) => x.category === 'dubai'); const mp = d.products.find((x) => x.category === 'moyli'); if (dp) dp.prices = { b2: { priceFlakon: dp.priceFlakon + 20000, priceMl: dp.priceMl + 1000 }, b3: { priceFlakon: dp.priceFlakon - 10000 } }; if (mp) mp.prices = { b2: { priceMl: mp.priceMl + 2000 } } }
  Object.assign(d.branches[0], { lat: 41.311081, lng: 69.240562, radius: 100 })
  Object.assign(d.branches[1], { lat: 41.2995, lng: 69.2401, radius: 100 })
  // Markaziy omborga namunaviy qoldiq
  d.products.forEach((p) => {
    p.flakon ||= {}; p.razliv ||= {}; p.recvF ||= {}; p.recvMl ||= {}
    if (p.category === 'moyli' || p.category === 'ing') { p.razliv.wh = 2000; p.recvMl.wh = 3000 }
    else if (p.category === 'dubai') { p.flakon.wh = 12; p.recvF.wh = 20 }
    else if (p.category === 'idish') { p.flakon.wh = 60; p.recvF.wh = 100 }
  })
  const m1 = d.products.find((x) => x.id === 'g1'); if (m1) { m1.razliv.wh = 40 }
  const T = Date.now(), DY = 864e5
  { const k = (() => { const x = new Date(); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}` })(); d.visits = { [k + ':u2']: 6, [k + ':u3']: 2 } }
  { const k = (n) => Date.now() - n * 864e5
    d.expenses = [
      { id: 'e1', date: k(5), branchId: 'b1', cat: 'Ijara', amount: 4500000, note: 'Noyabr ijarasi', by: 'u1', byName: 'Rahbar' },
      { id: 'e2', date: k(3), branchId: 'b1', cat: 'Kommunal (svet, suv, gaz)', amount: 380000, note: '', by: 'u1', byName: 'Rahbar' },
      { id: 'e3', date: k(2), branchId: 'b2', cat: 'Transport', amount: 150000, note: 'Yuk tashish', by: 'u3', byName: 'Jasur' },
      { id: 'e4', date: k(1), branchId: 'b3', cat: 'Reklama', amount: 600000, note: 'Instagram reklama', by: 'u5', byName: 'Nodira (filial rahbari)' },
    ]
    d.payables = [{ id: 'p1', name: 'Atir yetkazuvchi (Dubai)', amount: 2400000, branchId: 'b1', note: 'Noyabr yuki' }, { id: 'p2', name: "Idish ta'minotchisi", amount: 850000, branchId: 'b2', note: '' }] }
  d.notifs = [
    { id: 'n1', date: T - 36e5, to: 'u1', text: "🔁 Yangi ko'chirma: Markaziy ombor → 2-filial\nDubai Night: 3 flakon\nYubordi: Sardor (ombor)", kind: 'transfer', ref: 'tr3', read: false },
    { id: 'n2', date: T - 36e5, to: 'u4', text: "🔁 Yangi ko'chirma: Markaziy ombor → 2-filial\nDubai Night: 3 flakon\nYubordi: Sardor (ombor)", kind: 'transfer', ref: 'tr3', read: false },
  ]
  d.transfers = [
    { id: 'tr1', date: T - 2 * DY, from: 'wh', to: 'b1', pid: 'm1', a: 0, m: 500, status: 'tasdiqlandi', by: 'u4', approvedBy: 'u2', approvedAt: T - 2 * DY + 36e5, note: 'Haftalik yuklama' },
    { id: 'tr2', date: T - DY, from: 'b1', to: 'b2', pid: 'd1', a: 2, m: 0, status: 'tasdiqlandi', by: 'u2', approvedBy: 'u3', approvedAt: T - DY + 72e5, note: '' },
    { id: 'tr3', date: T - 36e5, from: 'wh', to: 'b2', pid: 'd2', a: 3, m: 0, status: 'yolda', by: 'u4', note: 'Do\'kon uchun' },
  ]
  const d2 = d.products.find((x) => x.id === 'd2'); if (d2) d2.flakon.wh -= 3
  return d
}

function demo0() {
  const now = Date.now(), H = 36e5
  const svg = (inner) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#17352a"/><stop offset="1" stop-color="#0a1510"/></linearGradient></defs><rect width="100" height="100" fill="url(#b)"/>${inner}</svg>`)
  const vial = (c, cap) => svg(`<rect x="39" y="14" width="22" height="14" rx="4" fill="${cap}"/><rect x="34" y="28" width="32" height="58" rx="9" fill="${c}" fill-opacity=".8"/><rect x="39" y="38" width="5" height="38" rx="2.5" fill="#fff" fill-opacity=".4"/>`)
  const round = (c, cap) => svg(`<rect x="43" y="12" width="14" height="13" rx="3" fill="${cap}"/><circle cx="50" cy="58" r="29" fill="${c}" fill-opacity=".8"/><ellipse cx="40" cy="48" rx="5" ry="11" fill="#fff" fill-opacity=".35"/>`)
  const slim = (c, cap) => svg(`<rect x="44" y="10" width="12" height="16" rx="3" fill="${cap}"/><rect x="40" y="26" width="20" height="64" rx="7" fill="${c}" fill-opacity=".8"/><rect x="44" y="34" width="4" height="46" rx="2" fill="#fff" fill-opacity=".4"/>`)
  const roll = (c, cap) => svg(`<circle cx="50" cy="18" r="9" fill="${cap}"/><rect x="36" y="26" width="28" height="12" rx="3" fill="${cap}"/><rect x="34" y="38" width="32" height="50" rx="8" fill="${c}" fill-opacity=".8"/><rect x="39" y="46" width="5" height="34" rx="2.5" fill="#fff" fill-opacity=".4"/>`)
  const drop = (c) => svg(`<path d="M50 14C50 14 24 46 24 62a26 26 0 0 0 52 0C76 46 50 14 50 14Z" fill="${c}" fill-opacity=".85"/><ellipse cx="40" cy="60" rx="5" ry="10" fill="#fff" fill-opacity=".35"/>`)
  const moyli = (id, name, cost, price, st, rc, photo) => ({ id, name, photo, category: 'moyli', flakonMl: 1, costFlakon: cost, priceFlakon: 0, priceMl: price, minPriceMl: Math.round(price * .85 / 100) * 100, flakon: {}, razliv: st, recvF: {}, recvMl: rc })
  const dubai = (id, name, c, p, pm, f, r, rf, rr, photo) => ({ id, name, photo, category: 'dubai', flakonMl: 100, costFlakon: c, priceFlakon: p, priceMl: pm, minPriceFlakon: Math.round(p * .92 / 1000) * 1000, minPriceMl: Math.round(pm * .85 / 100) * 100, flakon: f, razliv: r, recvF: rf, recvMl: rr })
  const idish = (id, size, label, cost, st, rc, photo) => ({ id, name: `${size} ml idish · ${label}`, photo, category: 'idish', sizeMl: size, flakonMl: 1, costFlakon: cost, priceFlakon: 0, priceMl: 0, flakon: st, razliv: {}, recvF: rc, recvMl: {} })
  const ing = (id, name, cost, st, rc, photo) => ({ id, name, photo, category: 'ing', flakonMl: 1, costFlakon: cost, priceFlakon: 0, priceMl: 0, flakon: {}, razliv: st, recvF: {}, recvMl: rc })
  const hist = []
  const wave = [3, 5, 4, 7, 6, 9, 8, 5, 7, 10, 8, 11, 9]
  wave.forEach((k, i) => { const day = now - (13 - i) * 24 * H; for (let j = 0; j < 2; j++) { const br = (i + j) % 3 === 0 ? 'b2' : 'b1', price = k * 28000 + j * 15000; hist.push({ id: 'h' + i + j, no: 0, date: day - j * 3 * H, userId: br === 'b2' ? 'u3' : 'u2', branchId: br, customerId: null, items: [{ pid: 'd1', name: 'Dubai Gold', cat: 'dubai', kind: j ? 'razliv' : 'flakon', qty: 1, ml: j ? 30 : 0, need: j ? 30 : 1, price, cost: price * 0.48 }], total: price, pay: ['naqd', 'karta', 'qr'][(i + j) % 3], bonusEarned: 0 }) } })
  return {
    users: [
      { id: 'u1', name: 'Rahbar', role: 'rahbar', pin: '1111', hourly: 0, branchId: 'b1' },
      { id: 'u2', name: 'Aziza', role: 'xodim', pin: '2222', hourly: 6000, branchId: 'b1' },
      { id: 'u3', name: 'Jasur', role: 'xodim', pin: '3333', hourly: 7000, branchId: 'b2' },
      { id: 'u4', name: 'Sardor (ombor)', role: 'xodim', pin: '4444', hourly: 6500, branchId: 'wh', permsV: 5, roleId: 'ombor', perms: permsFrom(PERM_PRESETS['Ombor xodimi']) },
      { id: 'u5', name: 'Nodira (filial rahbari)', role: 'xodim', pin: '5555', hourly: 9000, branchId: 'b3', permsV: 5, roleId: 'filial', perms: DEFAULT_ROLES[2].perms },
      { id: 'u6', name: 'Bobur (ombor + sotuvchi)', role: 'xodim', pin: '6666', hourly: 7000, branchId: 'b2', permsV: 5, roleId: 'ombor-sotuvchi', perms: DEFAULT_ROLES[4].perms },
    ],
    products: [
      moyli('m1', 'Oud Moyli', 1800, 4000, { b1: 1500, b2: 800 }, { b1: 2000, b2: 1000 }, vial('#d4a23a', '#f2d27a')),
      moyli('m2', 'Amber Moyli', 1500, 3500, { b1: 900, b3: 600 }, { b1: 1000, b3: 600 }, round('#c97a2b', '#e8b26a')),
      moyli('m3', 'Musk Moyli', 1200, 3000, { b1: 700, b2: 500 }, { b1: 800, b2: 500 }, slim('#e9f3ed', '#9fc9b3')),
      dubai('d1', 'Dubai Gold', 120000, 260000, 3200, { b1: 6, b2: 3 }, { b1: 400 }, { b1: 8, b2: 3 }, { b1: 500 }, vial('#34c77b', '#e9f3ed')),
      dubai('d2', 'Dubai Night', 150000, 320000, 4000, { b1: 4, b4: 5 }, { b1: 120 }, { b1: 5, b4: 5 }, { b1: 200 }, slim('#1b2a4a', '#8aa6d8')),
      ing('g1', 'Ing · suyultiruvchi A', 400, { b1: 3000, b2: 1500 }, { b1: 4000, b2: 2000 }, drop('#5ec6d9')),
      ing('g2', 'Ing · premium B', 650, { b1: 1200 }, { b1: 1500 }, drop('#a3d977')),
      idish('i3a', 3, 'shaffof', 1300, { b1: 120, b2: 70 }, { b1: 150, b2: 70 }, vial('#cfe9dc', '#e9f3ed')),
      idish('i3b', 3, 'yashil', 1500, { b1: 90 }, { b1: 120 }, slim('#34c77b', '#e9f3ed')),
      idish('i3c', 3, 'qora yumaloq', 1600, { b1: 70 }, { b1: 100 }, round('#1a1f1c', '#8da296')),
      idish('i3d', 3, 'roll-on', 1800, { b1: 65 }, { b1: 90 }, roll('#a3d977', '#e9f3ed')),
      idish('i15a', 15, 'shaffof', 2700, { b1: 60, b2: 40 }, { b1: 90, b2: 40 }, vial('#cfe9dc', '#e9f3ed')),
      idish('i15b', 15, 'yashil', 2900, { b1: 30 }, { b1: 60 }, slim('#34c77b', '#e9f3ed')),
      idish('i15c', 15, 'qora yumaloq', 3000, { b1: 10 }, { b1: 40 }, round('#1a1f1c', '#8da296')),
      idish('i15d', 15, 'roll-on', 3200, { b1: 5 }, { b1: 30 }, roll('#a3d977', '#e9f3ed')),
      idish('i5a', 5, 'shaffof', 1500, { b1: 150, b2: 80 }, { b1: 200, b2: 100 }, vial('#cfe9dc', '#e9f3ed')),
      idish('i5b', 5, 'yashil', 1700, { b1: 90, b2: 40 }, { b1: 120, b2: 50 }, vial('#34c77b', '#e9f3ed')),
      idish('i5c', 5, 'qora yumaloq', 1900, { b1: 60 }, { b1: 80 }, round('#1a1f1c', '#8da296')),
      idish('i5d', 5, 'roll-on', 2100, { b1: 45 }, { b1: 60 }, roll('#a3d977', '#e9f3ed')),
      idish('i10a', 10, 'shaffof', 2200, { b1: 90, b2: 60 }, { b1: 120, b2: 60 }, vial('#cfe9dc', '#e9f3ed')),
      idish('i10b', 10, 'yashil', 2500, { b1: 70 }, { b1: 90 }, slim('#34c77b', '#e9f3ed')),
      idish('i10c', 10, 'qora yumaloq', 2600, { b1: 50 }, { b1: 70 }, round('#1a1f1c', '#8da296')),
      idish('i10d', 10, 'roll-on', 2800, { b1: 45 }, { b1: 60 }, roll('#a3d977', '#e9f3ed')),
      idish('i20a', 20, 'shaffof', 3200, { b1: 40, b2: 30 }, { b1: 70, b2: 30 }, vial('#cfe9dc', '#e9f3ed')),
      idish('i20b', 20, 'yashil', 3500, { b1: 20 }, { b1: 40 }, slim('#34c77b', '#e9f3ed')),
      idish('i20c', 20, 'qora yumaloq', 3600, { b1: 8 }, { b1: 20 }, round('#1a1f1c', '#8da296')),
      idish('i20d', 20, 'roll-on', 3800, { b1: 6 }, { b1: 10 }, roll('#a3d977', '#e9f3ed')),
      idish('i30a', 30, 'shaffof', 4200, { b1: 30, b2: 25 }, { b1: 60, b2: 25 }, vial('#cfe9dc', '#e9f3ed')),
      idish('i30b', 30, 'yashil', 4500, { b1: 10 }, { b1: 30 }, slim('#34c77b', '#e9f3ed')),
      idish('i30c', 30, 'qora yumaloq', 4600, { b1: 8 }, { b1: 10 }, round('#1a1f1c', '#8da296')),
      idish('i30d', 30, 'roll-on', 4800, { b1: 6 }, { b1: 8 }, roll('#a3d977', '#e9f3ed')),
      idish('i50a', 50, 'shaffof', 5200, { b1: 25, b2: 20 }, { b1: 55, b2: 20 }, vial('#cfe9dc', '#e9f3ed')),
      idish('i50b', 50, 'yashil', 5500, { b1: 10 }, { b1: 25 }, slim('#34c77b', '#e9f3ed')),
      idish('i50c', 50, 'qora yumaloq', 5600, { b1: 8 }, { b1: 10 }, round('#1a1f1c', '#8da296')),
      idish('i50d', 50, 'roll-on', 5800, { b1: 6 }, { b1: 8 }, roll('#a3d977', '#e9f3ed')),
      idish('i100a', 100, 'shaffof', 6000, { b1: 20, b2: 10 }, { b1: 50, b2: 10 }, vial('#cfe9dc', '#e9f3ed')),
      idish('i100b', 100, 'yashil', 6300, { b1: 10 }, { b1: 20 }, slim('#34c77b', '#e9f3ed')),
      idish('i100c', 100, 'qora yumaloq', 6400, { b1: 8 }, { b1: 10 }, round('#1a1f1c', '#8da296')),
      idish('i100d', 100, 'roll-on', 6600, { b1: 6 }, { b1: 8 }, roll('#a3d977', '#e9f3ed')),
    ],
    customers: [
      { id: 'c1', name: 'Dilshod', phone: '+998 90 111 22 33', debt: 120000, bonus: 8400 },
      { id: 'c2', name: 'Madina', phone: '+998 91 222 33 44', debt: 0, bonus: 15000 },
    ],
    sales: [
      ...hist,
      { id: 's1', no: 1, date: now - 3 * H, userId: 'u2', branchId: 'b1', customerId: 'c2', items: [{ pid: 'm1', name: 'Oud Moyli', cat: 'moyli', kind: 'razliv', qty: 1, ml: 10, need: 5.6, moy: 5.6, price: 40000, cost: 13340, cont: 'i10a', ing: { id: 'g1', amt: 6 } }], total: 40000, pay: 'naqd', bonusEarned: 1200 },
      { id: 's2', no: 2, date: now - 2 * H, userId: 'u3', branchId: 'b2', customerId: null, items: [{ pid: 'd1', name: 'Dubai Gold', cat: 'dubai', kind: 'flakon', qty: 1, ml: 0, need: 1, price: 260000, cost: 120000 }], total: 260000, pay: 'karta', bonusEarned: 0 },
      { id: 's4', no: 4, date: now - 5 * H, userId: 'u2', branchId: 'b1', customerId: null, items: [{ pid: 'd2', name: 'Dubai Silver', cat: 'dubai', kind: 'flakon', qty: 1, ml: 0, need: 1, price: 330000, listPrice: 300000, cost: 140000 }], subtotal: 330000, discount: 0, total: 330000, pay: 'naqd', bonusEarned: 0, extra: 30000, cheap: 0 },
      { id: 's5', no: 5, date: now - 4 * H, userId: 'u2', branchId: 'b1', customerId: null, items: [{ pid: 'd1', name: 'Dubai Gold', cat: 'dubai', kind: 'razliv', qty: 1, ml: 50, need: 50, price: 170000, listPrice: 160000, cost: 60000 }, { pid: 'd1', name: 'Dubai Gold', cat: 'dubai', kind: 'flakon', qty: 1, ml: 0, need: 1, price: 230000, listPrice: 260000, minPrice: 239000, below: 20500, cost: 120000 }], subtotal: 400000, discount: 20000, total: 380000, pay: 'karta', bonusEarned: 0, extra: 10000, cheap: -30000, below: 20500 },
      { id: 's3', no: 3, date: now - H, userId: 'u2', branchId: 'b1', customerId: 'c1', items: [{ pid: 'd1', name: 'Dubai Gold', cat: 'dubai', kind: 'razliv', qty: 1, ml: 30, need: 30, price: 96000, cost: 36000 }], total: 96000, pay: 'nasiya', bonusEarned: 0 },
    ],
    shifts: [{ id: 'sh1', userId: 'u2', branchId: 'b1', start: now - 6 * H, end: now - 1.5 * H, pay: 27000 }],
    tasks: [
      { id: 't1', title: 'Vitrinani tozalash', desc: "Ertalabgacha tayyor bo'lsin", userId: 'u2', due: '', status: 'yangi', createdAt: now },
      { id: 't2', title: 'Inventarizatsiya', desc: '', userId: 'u3', due: '', status: 'jarayonda', createdAt: now },
    ],
    rules: [
      { id: 'r1', title: 'Ish vaqti', text: "Smena boshlanishidan 10 daqiqa oldin ish joyida bo'lish.", updatedAt: now },
      { id: 'r2', title: 'Mijozga munosabat', text: 'Har bir mijozni salom bilan kutib oling, atirni tanlashda yordam bering.', updatedAt: now },
    ],
  }
}

function migrate(s) {
  const base = initial()
  const o = { ...base, ...s, settings: { ...base.settings, ...s.settings } }
  o.settings.payMethods = { ...base.settings.payMethods, ...(s.settings?.payMethods || {}) }
  o.settings.recipes = { ...base.settings.recipes, ...(s.settings?.recipes || {}) }
  o.settings.modules = { ...base.settings.modules, ...(s.settings?.modules || {}) }
  o.transfers = s.transfers || []
  o.reportLog = s.reportLog || []
  o.visits = s.visits || {}
  o.stockLog = s.stockLog || []
  o.notifs = s.notifs || []
  o.expenses = s.expenses || []
  { const fl = (o.settings.roles || []).find((r) => r.id === 'filial'); if (fl?.perms && (fl.perms.narxFilial === undefined || fl.perms.xarajat === undefined)) fl.perms = { ...fl.perms, narxFilial: true, xarajat: true } }
  o.users = (o.users || []).map((u) => (u.roleId === 'filial' && u.perms && (u.perms.narxFilial === undefined || u.perms.xarajat === undefined) ? { ...u, perms: { ...u.perms, narxFilial: u.perms.narxFilial ?? true, xarajat: u.perms.xarajat ?? true } } : u))
  if (o.settings.mlChips === '5,10,20,30,50,100') o.settings.mlChips = base.settings.mlChips
  if (!o.branches?.length) o.branches = DEFAULT_BRANCHES
  while (o.branches.length < 5) o.branches.push({ id: uid(), name: `${o.branches.length + 1}-filial`, address: '', phone: '', manager: '' })
  const b0 = o.branches[0].id
  o.users = o.users.map((u) => ({ ...u, role: u.role === 'rahbar' ? 'rahbar' : 'xodim', branchId: u.branchId || b0, perms: u.permsV >= 4 ? u.perms : { ...permsFrom(PERM_PRESETS['Oddiy sotuvchi']), ...(u.perms || {}), ...(u.role === 'rahbar' ? {} : { mijozQoshish: !u.perms || !!u.perms.kassa || !!u.perms.mijozQoshish, chegirma: true, narxTahrir: true, hisobotlarim: true }) }, permsV: 4 }))
  { const roles = o.settings.roles || (o.settings.roles = DEFAULT_ROLES); const sm = (a, b) => ALL_PERMS.every((k) => !!a?.[k] === !!b?.[k]); o.users = o.users.map((u) => (u.role === 'rahbar' ? u : { ...u, roleId: u.roleId ?? (roles.find((r) => sm(r.perms, u.perms))?.id || '') })) }
  o.products = o.products.map((p) => {
    if (p.category) return p
    const { stock, stockMl, ...r } = p
    const st = stock || { [b0]: stockMl || 0 }
    const flakon = {}, razliv = {}
    Object.keys(st).forEach((b) => { flakon[b] = Math.floor(st[b] / (p.flakonMl || 100)); razliv[b] = Math.round((st[b] - flakon[b] * (p.flakonMl || 100)) * 10) / 10 })
    return { ...r, category: 'dubai', flakon, razliv, recvF: { ...flakon }, recvMl: { ...razliv } }
  })
  o.opens = o.opens || []
  o.sales = o.sales.map((x) => ({ ...x, branchId: x.branchId || b0 }))
  o.shifts = o.shifts.map((x) => ({ ...x, branchId: x.branchId || b0 }))
  return o
}

let state = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || (import.meta.env.VITE_DEMO ? null : localStorage.getItem('atir-pos-state-v2')))
    if (s) return migrate(s)
  } catch {}
  return migrate(initial())
})()
const listeners = new Set()

// ---- Sinxronlash (ixtiyoriy): src/sync.js ----
const SB_URL = import.meta.env.VITE_SUPABASE_URL
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const sb = SB_URL && SB_KEY ? createClient(SB_URL, SB_KEY) : null
const testBackend = typeof window !== 'undefined' ? window.__SYNC_BACKEND__ : null
const backend = testBackend || (sb ? supabaseBackend(sb) : null)
export const syncEnabled = !!backend
let syncStatus = backend ? 'ulanmoqda' : 'lokal'
export const getSyncStatus = () => syncStatus
const setStatus = (s) => { if (s !== syncStatus) { syncStatus = s; listeners.forEach((l) => l()) } }
const baseState = () => { const b = initial(); Object.keys(b).forEach((k) => { if (Array.isArray(b[k])) b[k] = [] }); b.visits = {}; return b }
const sync = backend ? createSync({
  backend, get: () => state, base: baseState, onStatus: setStatus,
  set: (st) => { state = migrate(st); try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {}; listeners.forEach((l) => l()) },
}) : null
if (sync) setTimeout(() => sync.start(), 0)
if (testBackend) window.__ATIR__ = { update: (fn) => update(fn), getState: () => state, sync }

export function update(fn) {
  const next = structuredClone(state)
  fn(next)
  next.updatedAt = Date.now()
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {}
  listeners.forEach((l) => l())
  if (sync) sync.onLocal(state)
}
export const getState = () => state
export function replaceState(obj) {
  state = migrate({ ...obj, updatedAt: Date.now() })
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {}
  listeners.forEach((l) => l())
  if (sync) sync.onLocal(state)
}
export function useStore() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => state)
}
export { uid }

// ---- yordamchilar ----
export const money = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n || 0)).replace(/ /g, ' ') + " so'm"
export const fmtDate = (t) => new Date(t).toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
export const UZ_DAYS = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan']
export const UZ_DAYS_LONG = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba']
export const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
export const uzLong = (t) => { const d = new Date(t); return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}, ${UZ_DAYS_LONG[d.getDay()]}` }
export const hoursOf = (s) => ((s.end || Date.now()) - s.start) / 3600000
// Smena haqi: oddiy soatlar (normadan oshmaydi) + tasdiqlangan qo'shimcha soatlar (rahbar belgilagan narxda)
export const otRate = (s, u) => (u?.overtime != null && u.overtime !== '' ? +u.overtime : +s.settings.overtimeRate || 0)
export const shiftPay = (s, u, x, end) => {
  const h = ((end ?? x.end ?? Date.now()) - x.start) / 3600000
  const N = +s.settings.shiftNormalH || 10
  const reg = Math.min(h, N), ot = x.ot ? Math.max(0, h - N) : 0
  const otPay = Math.round(ot * otRate(s, u))
  return { h, reg, ot, otPay, pay: Math.round(reg * (u?.hourly || 0)) + otPay }
}
export const fmtH = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} soat ${m % 60} daq` }
export const WH = 'wh'
export const branchName = (s, id) => (id === WH ? 'Markaziy ombor' : s.branches.find((b) => b.id === id)?.name || '—')
export const locations = (s) => [{ id: WH, name: '🏭 Markaziy ombor' }, ...s.branches]
export const locLabel = (s, id) => (id === WH ? '🏭 Markaziy ombor' : '🏬 ' + branchName(s, id))
export const userName = (s, id) => s.users.find((u) => u.id === id)?.name || '—'

export const CATS = { moyli: 'Moyli atirlar', dubai: 'Dubai atirlar', idish: 'Razliv idishlar', ing: 'Ing (suyuqlik)' }
export const CAT_ICON = { moyli: '💧', dubai: '🧴', idish: '🫙', ing: '🧪' }
export const r1 = (x) => Math.round((x || 0) * 10) / 10
export const isBulk = (c) => c === 'moyli' || c === 'ing'
export const recipeFor = (st, ml) => st.recipes?.[ml] || { moy: r1(ml * (st.recipeMoy ?? 0.56)), ing: r1(ml * (st.recipeIng ?? 0.6)) }
export const costPerMl = (p) => (p.flakonMl ? p.costFlakon / p.flakonMl : 0)
const sum = (o, bid) => (bid ? o?.[bid] || 0 : Object.values(o || {}).reduce((a, b) => a + b, 0))
export const nF = (p, bid) => sum(p.flakon, bid)   // butun flakon yoki idish (dona)
export const nMl = (p, bid) => sum(p.razliv, bid)  // razliv / moyli (ml)
export const recF = (p, bid) => sum(p.recvF, bid)
export const recMl = (p, bid) => sum(p.recvMl, bid)
export const valueOf = (p, bid) => (p.category === 'idish' ? p.costFlakon * nF(p, bid) : isBulk(p.category) ? costPerMl(p) * nMl(p, bid) : p.costFlakon * nF(p, bid) + costPerMl(p) * nMl(p, bid))
export const saleValueOf = (p, bid) => {
  if (p.category === 'idish' || p.category === 'ing') return 0
  if (!bid) { let t = 0; new Set([...Object.keys(p.flakon || {}), ...Object.keys(p.razliv || {})]).forEach((b) => { t += saleValueOf(p, b) }); return t }
  const pr = priceOf(p, bid)
  return p.category === 'moyli' ? pr.priceMl * nMl(p, bid) : pr.priceFlakon * nF(p, bid) + pr.priceMl * nMl(p, bid)
}
export function stockLabel(p, bid) {
  if (p.category === 'idish') return `${nF(p, bid)} dona`
  if (isBulk(p.category)) return `${r1(nMl(p, bid))} ml`
  return `${nF(p, bid)} flakon · ${r1(nMl(p, bid))} ml razliv`
}
export const isEmpty = (p, bid) => nF(p, bid) <= 0 && nMl(p, bid) <= 0
export const addTo = (o, bid, n) => { o[bid] = Math.max(0, (o[bid] || 0) + n) }

export async function tg(token, chatId, text, loc) {
  if (!token || !chatId) return false
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text }) })
    if (loc) await fetch(`https://api.telegram.org/bot${token}/sendLocation`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, latitude: loc.lat, longitude: loc.lng }) })
    return r.ok
  } catch { return false }
}
export const tgBoss = (s, text, loc) => tg(s.settings.bossBotToken, s.settings.bossChatId, text, loc)

// Logo: shaffoflikni saqlash uchun PNG
export function compressLogo(file, max = 256) {
  return new Promise((res) => {
    const r = new FileReader()
    r.onload = () => {
      const img = new Image()
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height))
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        res(c.toDataURL('image/png'))
      }
      img.src = r.result
    }
    r.readAsDataURL(file)
  })
}
export function compressImage(file, max = 480) {
  return new Promise((res) => {
    const r = new FileReader()
    r.onload = () => {
      const img = new Image()
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height))
        const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        res(c.toDataURL('image/jpeg', 0.75))
      }
      img.src = r.result
    }
    r.readAsDataURL(file)
  })
}
