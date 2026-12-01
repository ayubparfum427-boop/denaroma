// Yozuvlar bo'yicha sinxronlash.
// - Har bir yozuv (sotuv, smena, mijoz, sozlama kaliti...) alohida qator: bir-birining ustidan yozmaydi.
// - Ombor qoldig'i (flakon/razliv/...) "hisoblagich": o'zgarish (delta) serverda atomik qo'shiladi.
// - Pull faqat o'zgarganlarni oladi (seq bo'yicha), internet yo'q bo'lsa navbat (outbox) saqlanib, keyin yuboriladi.
const LS = 'atir-sync-v1'
const STOCK = ['flakon', 'razliv', 'recvF', 'recvMl']
const PAGE = 1000
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) }
const keyOf = (it) => (it && it.id != null ? String(it.id) : 'h' + hash(JSON.stringify(it)))
const stripStock = (p) => { const q = { ...p }; STOCK.forEach((f) => delete q[f]); return q }

export function flatten(st) {
  const rec = new Map(), cnt = new Map()
  for (const [k, v] of Object.entries(st)) {
    if (k === 'updatedAt') continue
    if (Array.isArray(v)) {
      for (const it of v) {
        if (k === 'products' && isObj(it)) {
          const id = keyOf(it)
          rec.set(`A:${k}|${id}`, JSON.stringify(stripStock(it)))
          for (const f of STOCK) if (isObj(it[f])) for (const [loc, n] of Object.entries(it[f])) cnt.set(`${id}|${f}|${loc}`, +n || 0)
        } else rec.set(`A:${k}|${keyOf(it)}`, JSON.stringify(it))
      }
    } else if (isObj(v)) {
      for (const [kk, vv] of Object.entries(v)) { const j = JSON.stringify(vv); if (j !== undefined) rec.set(`O:${k}|${kk}`, j) }
    }
  }
  return { rec, cnt }
}

export function createSync({ backend, get, set, base, onStatus }) {
  let meta = { init: false, seqR: 0, seqC: 0, outRec: {}, outCnt: {}, cnt: {} }
  try { Object.assign(meta, JSON.parse(localStorage.getItem(LS) || '{}')) } catch {}
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(meta)) } catch {} }
  let cur = flatten(get())
  let busy = false, timer = null, retry = 0

  const status = (s) => onStatus && onStatus(s)

  // ---- lokal o'zgarish ----
  function onLocal(next) {
    const nf = flatten(next)
    for (const [k, j] of nf.rec) if (cur.rec.get(k) !== j) meta.outRec[k] = j
    for (const k of cur.rec.keys()) if (!nf.rec.has(k)) meta.outRec[k] = null
    for (const [k, n] of nf.cnt) { const d = n - (cur.cnt.get(k) || 0); if (d) meta.outCnt[k] = (meta.outCnt[k] || 0) + d }
    cur = nf
    save()
    schedule(350)
  }
  const schedule = (ms) => { clearTimeout(timer); timer = setTimeout(tick, ms) }

  // ---- serverdan olingan o'zgarishlarni qo'llash ----
  function applyRec(st, r) {
    const i = r.coll.indexOf(':'), kind = r.coll.slice(0, i), name = r.coll.slice(i + 1)
    if (kind === 'A') {
      const arr = st[name] || (st[name] = [])
      const idx = arr.findIndex((x) => keyOf(x) === r.id)
      if (r.deleted) { if (idx >= 0) arr.splice(idx, 1); return }
      let val = r.data
      if (name === 'products' && isObj(val)) { const old = idx >= 0 ? arr[idx] : {}; val = { ...val }; STOCK.forEach((f) => { val[f] = old[f] || {} }) }
      if (idx >= 0) arr[idx] = val; else arr.push(val)
    } else {
      const o = isObj(st[name]) ? st[name] : (st[name] = {})
      if (r.deleted) delete o[r.id]; else o[r.id] = r.data
    }
  }
  function setCnt(st, key) {
    const a = key.indexOf('|'), b = key.indexOf('|', a + 1)
    const pid = key.slice(0, a), f = key.slice(a + 1, b), loc = key.slice(b + 1)
    const p = (st.products || []).find((x) => String(x.id) === pid)
    if (!p) return
    p[f] = p[f] || {}
    p[f][loc] = (meta.cnt[key] || 0) + (meta.outCnt[key] || 0)
  }

  async function fetchAll() {
    let sR = meta.seqR, sC = meta.seqC; const recs = [], cnts = []
    for (;;) { const r = await backend.pullRecords(sR, PAGE); recs.push(...r); if (r.length) sR = r[r.length - 1].seq; if (r.length < PAGE) break }
    for (;;) { const r = await backend.pullCounters(sC, PAGE); cnts.push(...r); if (r.length) sC = r[r.length - 1].seq; if (r.length < PAGE) break }
    return { recs, cnts, sR, sC }
  }

  async function pull() {
    const { recs, cnts, sR, sC } = await fetchAll()
    if (!meta.init) {
      if (!recs.length && !cnts.length) { await seed(); return }
      const st = base()
      meta.outRec = {}; meta.outCnt = {}; meta.cnt = {}
      recs.forEach((r) => applyRec(st, r))
      cnts.forEach((c) => { meta.cnt[c.key] = +c.value })
      Object.keys(meta.cnt).forEach((k) => setCnt(st, k))
      meta.seqR = sR; meta.seqC = sC; meta.init = true; save()
      set(st); cur = flatten(get())
      return
    }
    if (!recs.length && !cnts.length) return
    const st = structuredClone(get())
    let prod = false
    for (const r of recs) { if (r.coll in meta.outRec || `${r.coll}|${r.id}` in meta.outRec) continue; applyRec(st, r); if (r.coll === 'A:products') prod = true }
    cnts.forEach((c) => { meta.cnt[c.key] = +c.value })
    if (prod) Object.keys(meta.cnt).forEach((k) => setCnt(st, k)); else cnts.forEach((c) => setCnt(st, c.key))
    meta.seqR = sR; meta.seqC = sC; save()
    set(st); cur = flatten(get())
  }

  async function seed() {
    const f = flatten(get())
    const records = [...f.rec].map(([k, j]) => { const i = k.indexOf('|'); return { coll: k.slice(0, i), id: k.slice(i + 1), data: JSON.parse(j), deleted: false } })
    const counters = [...f.cnt].map(([key, value]) => ({ key, value })).sort((a, b) => (a.key < b.key ? -1 : 1))
    await backend.seed(records, counters)
    meta.outRec = {}; meta.outCnt = {}; meta.init = true; save()
  }

  async function flush() {
    if (!meta.init) return
    const rk = Object.keys(meta.outRec).slice(0, 300)
    if (rk.length) {
      const sent = rk.map((k) => meta.outRec[k])
      const rows = rk.map((k, n) => { const i = k.indexOf('|'); return { coll: k.slice(0, i), id: k.slice(i + 1), data: sent[n] === null ? null : JSON.parse(sent[n]), deleted: sent[n] === null } })
      await backend.pushRecords(rows)
      rk.forEach((k, n) => { if (meta.outRec[k] === sent[n]) delete meta.outRec[k] })
      save()
    }
    const ck = Object.keys(meta.outCnt).filter((k) => Math.abs(meta.outCnt[k]) > 1e-9).sort().slice(0, 300)
    if (ck.length) {
      const items = ck.map((k) => ({ key: k, delta: meta.outCnt[k] }))
      await backend.bump(items)
      items.forEach((it) => { meta.outCnt[it.key] -= it.delta; if (Math.abs(meta.outCnt[it.key]) < 1e-9) delete meta.outCnt[it.key] })
      save()
    }
    return rk.length + ck.length
  }

  async function tick() {
    if (busy) { schedule(400); return }
    busy = true
    try {
      if (navigator.onLine === false) { status('oflayn'); return }
      if (meta.init) { let n; do { n = await flush() } while (n >= 300) }
      await pull()
      if (meta.init) { let n; do { n = await flush() } while (n >= 300) }
      retry = 0; status('sinxron')
    } catch (e) {
      console.warn('sync', e); status('xato'); retry = Math.min(retry + 1, 6); schedule(2000 * retry)
    } finally { busy = false }
  }

  function start() {
    status('ulanmoqda')
    tick()
    setInterval(tick, 3000)
    window.addEventListener('online', tick)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() })
  }
  return { onLocal, start, tick, pending: () => Object.keys(meta.outRec).length + Object.keys(meta.outCnt).length }
}

export function supabaseBackend(sb) {
  const chk = ({ error, data }) => { if (error) throw error; return data }
  return {
    pullRecords: async (seq, n) => chk(await sb.from('atir_records').select('coll,id,data,deleted,seq').gt('seq', seq).order('seq').limit(n)),
    pullCounters: async (seq, n) => chk(await sb.from('atir_counters').select('key,value,seq').gt('seq', seq).order('seq').limit(n)),
    pushRecords: async (rows) => chk(await sb.from('atir_records').upsert(rows, { onConflict: 'coll,id' })),
    bump: async (items) => chk(await sb.rpc('atir_bump_many', { p_items: items })),
    seed: async (records, counters) => {
      for (let i = 0; i < records.length; i += 300) chk(await sb.from('atir_records').upsert(records.slice(i, i + 300), { onConflict: 'coll,id' }))
      if (counters.length) chk(await sb.rpc('atir_seed_counters', { p_items: counters }))
    },
  }
}
