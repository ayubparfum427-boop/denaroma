import { useState } from 'react'
import { useStore, update, uid, money, costPerMl, compressImage, CATS, CAT_ICON, nF, nMl, recF, recMl, valueOf, saleValueOf, stockLabel, addTo, branchName, can, r1, isBulk, locations, WH, priceOf, canPrice } from '../store.js'
import { TransferList, NewTransfer, LowStock, seesAll, canCreate } from './Kochirma.jsx'
import { Donut, CountUp, Bars } from '../charts.jsx'

const emptyP = (category) => ({ category, name: '', photo: '', flakonMl: category === 'dubai' ? 100 : 1, sizeMl: 5, costFlakon: 0, priceFlakon: 0, priceMl: 0, minPriceFlakon: 0, minPriceMl: 0 })

/* ---------- Qoldiqni aniq qiymatga o'rnatish (jurnal bilan) ---------- */
function applyStock(d, q, loc, ef, em, by) {
  const c = q.category
  const oF = nF(q, loc), oM = r1(nMl(q, loc)), nf = Math.max(0, +ef || 0), nm = Math.max(0, +em || 0)
  const hasF = c === 'dubai' || c === 'idish', hasM = isBulk(c) || c === 'dubai'
  const chF = hasF && nf !== oF, chM = hasM && nm !== oM
  if (chF) { q.flakon = { ...(q.flakon || {}), [loc]: nf }; if (nf > (q.recvF?.[loc] || 0)) q.recvF = { ...(q.recvF || {}), [loc]: nf } }
  if (chM) { q.razliv = { ...(q.razliv || {}), [loc]: nm }; if (nm > (q.recvMl?.[loc] || 0)) q.recvMl = { ...(q.recvMl || {}), [loc]: nm } }
  if (chF || chM) { d.stockLog = d.stockLog || []; d.stockLog.push({ id: uid(), date: Date.now(), pid: q.id, loc, f: hasF ? [oF, nf] : null, ml: hasM ? [oM, nm] : null, by: by || '' }) }
}

/* ---------- Bitta ombor/filialdagi qoldiqni tahrirlash ---------- */
function StockEdit({ p, loc, user, onClose }) {
  const s = useStore()
  const c = p.category
  const [ef, setEf] = useState(nF(p, loc)); const [em, setEm] = useState(r1(nMl(p, loc)))
  const save = () => { update((d) => { const q = d.products.find((x) => x.id === p.id); if (q) applyStock(d, q, loc, ef, em, user?.name) }); onClose() }
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3>{p.name}: qoldiq</h3>
      <div className="card sm" style={{ margin: '10px 0' }}>📍 <b>{loc === WH ? 'Markaziy ombor' : branchName(s, loc)}</b> · hozir: {stockLabel(p, loc)}</div>
      <div className="f">
        <div className="row">
          {(c === 'dubai' || c === 'idish') && <div style={{ flex: 1 }}><label>{c === 'dubai' ? 'Butun flakon (dona)' : 'Idish (dona)'}</label><input type="number" min="0" value={ef} onChange={(e) => setEf(e.target.value)} /></div>}
          {(isBulk(c) || c === 'dubai') && <div style={{ flex: 1 }}><label>{c === 'dubai' ? 'Razliv (ml)' : 'Miqdor (ml)'}</label><input type="number" min="0" step="any" value={em} onChange={(e) => setEm(e.target.value)} /></div>}
        </div>
        <div className="mut sm">Sanoq natijasidagi aniq qoldiqni kiriting. O'zgarish jurnalga yoziladi.</div>
        {(s.stockLog || []).filter((x) => x.pid === p.id && x.loc === loc).slice(-3).reverse().map((x) => <div className="mut sm" key={x.id}>🕘 {new Date(x.date).toLocaleDateString('ru-RU')} · {x.f ? `${x.f[0]}→${x.f[1]} dona ` : ''}{x.ml ? `${x.ml[0]}→${x.ml[1]} ml` : ''} · {x.by}</div>)}
        <button className="btn gold" onClick={save}>Saqlash</button>
      </div>
    </div></div>
  )
}

/* ---------- Qoldiq taqsimoti: markaziy ombor + har bir filial + jami ---------- */
const sumF = (p, ids) => ids.reduce((a, b) => a + nF(p, b), 0)
const sumM = (p, ids) => ids.reduce((a, b) => a + nMl(p, b), 0)
const cellTxt = (p, f, m) => {
  if (p.category === 'idish') return `${r1(f)} dona`
  if (p.category === 'dubai') return `${r1(f)} fl${m ? ' · ' + r1(m) + ' ml' : ''}`
  return `${r1(m)} ml`
}
const empty = (p, f, m) => (p.category === 'idish' ? !f : p.category === 'dubai' ? !f && !m : !m)
function Taqsim({ user, canEdit, onEdit }) {
  const s = useStore()
  const bids = s.branches.map((b) => b.id)
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  const transit = (p) => s.transfers.filter((t) => t.status === 'yolda' && t.pid === p.id).reduce((a, t) => ({ f: a.f + (t.a || 0), m: a.m + (t.m || 0) }), { f: 0, m: 0 })
  const sumCat = (c, ids) => {
    const ps = s.products.filter((p) => p.category === c)
    return { f: ps.reduce((a, p) => a + sumF(p, ids), 0), m: ps.reduce((a, p) => a + sumM(p, ids), 0) }
  }
  const transitCat = (c) => s.products.filter((p) => p.category === c).reduce((a, p) => { const t = transit(p); return { f: a.f + t.f, m: a.m + t.m } }, { f: 0, m: 0 })
  const txt = (c, v) => (c === 'idish' ? `${r1(v.f)} dona` : c === 'dubai' ? `${r1(v.f)} flakon · ${r1(v.m)} ml` : `${r1(v.m)} ml`)
  const list = s.products.filter((p) => (!cat || p.category === cat) && p.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="f" style={{ gap: 16 }}>
      <div className="card">
        <h3 style={{ marginBottom: 4 }}>Markaziy ombor va filiallar: jami qoldiq</h3>
        <div className="mut sm" style={{ marginBottom: 12 }}>Markaziy ombordan filiallarga tarqatilgandan keyin qancha qolgani, filiallarda qancha borligi va umumiy yig'indi.</div>
        <div style={{ overflowX: 'auto' }}>
          <table><thead><tr><th>Kategoriya</th><th>🏭 Markaziy omborda qoldi</th><th>🏬 Filiallarda jami</th><th>🚚 Yo'lda</th><th>🏢 Umumiy jami</th></tr></thead><tbody>
            {Object.keys(CATS).map((c) => {
              const w = sumCat(c, [WH]), f = sumCat(c, bids), tr = transitCat(c)
              return <tr key={c}><td><b>{CAT_ICON[c]} {CATS[c]}</b></td><td className="gold"><b>{txt(c, w)}</b></td><td>{txt(c, f)}</td><td className="mut">{tr.f || tr.m ? txt(c, tr) : '—'}</td><td><b>{txt(c, { f: w.f + f.f + tr.f, m: w.m + f.m + tr.m })}</b></td></tr>
            })}
          </tbody></table>
        </div>
      </div>

      <div className="row between wrap">
        <div className="tabs"><button className={'tab' + (!cat ? ' on' : '')} onClick={() => setCat('')}>Hammasi</button>{Object.entries(CATS).map(([k, l]) => <button key={k} className={'tab' + (cat === k ? ' on' : '')} onClick={() => setCat(k)}>{l}</button>)}</div>
        <input placeholder="🔍 Qidirish" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 170 }} />
      </div>
      {canEdit && <div className="mut sm">✎ Qoldiqni o'zgartirish uchun kerakli ombor yoki filial katagini bosing.</div>}

      <div className="card" style={{ overflowX: 'auto', padding: 0 }}>
        <table style={{ minWidth: 980 }}><thead><tr>
          <th style={{ position: 'sticky', left: 0, background: 'var(--card)', zIndex: 1 }}>Mahsulot</th>
          <th>🏭 Markaziy ombor</th>
          {s.branches.map((b) => <th key={b.id}>🏬 {b.name}</th>)}
          <th>Σ Filiallar</th><th>🚚 Yo'lda</th><th>🏢 Umumiy</th>
        </tr></thead><tbody>
          {list.map((p) => {
            const w = [sumF(p, [WH]), sumM(p, [WH])], f = [sumF(p, bids), sumM(p, bids)], tr = transit(p)
            const cell = (id) => {
              const a = nF(p, id), m = nMl(p, id), em = empty(p, a, m)
              return <td key={id} onClick={() => canEdit && onEdit(p, id)} style={{ cursor: canEdit ? 'pointer' : 'default', whiteSpace: 'nowrap' }} title={canEdit ? "Qoldiqni o'zgartirish" : ''}><span className={em ? 'mut' : ''}>{em ? '0' : cellTxt(p, a, m)}</span>{canEdit && <span className="mut" style={{ marginLeft: 6 }}>✎</span>}</td>
            }
            return (
              <tr key={p.id}>
                <td style={{ position: 'sticky', left: 0, background: 'var(--card)', zIndex: 1 }}><b>{p.name}</b></td>
                {cell(WH)}
                {bids.map((id) => cell(id))}
                <td style={{ whiteSpace: 'nowrap' }}>{empty(p, f[0], f[1]) ? '0' : cellTxt(p, f[0], f[1])}</td>
                <td className="mut" style={{ whiteSpace: 'nowrap' }}>{tr.f || tr.m ? cellTxt(p, tr.f, tr.m) : '—'}</td>
                <td className="gold" style={{ whiteSpace: 'nowrap' }}><b>{cellTxt(p, w[0] + f[0] + tr.f, w[1] + f[1] + tr.m)}</b></td>
              </tr>
            )
          })}
          {!list.length && <tr><td colSpan={s.branches.length + 5} className="mut">Mahsulot topilmadi</td></tr>}
        </tbody></table>
      </div>
    </div>
  )
}

/* ---------- Mahsulot qo'shish / tahrirlash ---------- */
function Form({ init, bid, lock, user, onClose }) {
  const s = useStore()
  const [sl, setSl] = useState(bid || WH)
  const [ef, setEf] = useState(init.id ? nF(init, bid || WH) : 0)
  const [em, setEm] = useState(init.id ? r1(nMl(init, bid || WH)) : 0)
  const pickLoc = (v) => { setSl(v); setEf(nF(init, v)); setEm(r1(nMl(init, v))) }
  const [f, setF] = useState({ ...init, tur: init.category === 'idish' ? (init.name?.split('·')[1]?.trim() || '') : '', branch: bid || WH, addF: 0, addMl: 0 })
  const set = (k, v) => setF({ ...f, [k]: v })
  const num = (k) => <input type="number" min="0" value={f[k]} onChange={(e) => set(k, +e.target.value)} />
  const c = f.category
  const save = () => {
    if (c === 'idish' ? !f.tur.trim() : !f.name.trim()) return alert(c === 'idish' ? 'Idish turini kiriting (masalan: shaffof, yashil)' : 'Nomini kiriting')
    const nm = c === 'idish' ? `${+f.sizeMl} ml idish · ${f.tur.trim()}` : f.name
    update((d) => {
      const base = { name: nm, photo: f.photo, category: c, flakonMl: f.flakonMl, sizeMl: f.sizeMl, costFlakon: f.costFlakon, priceFlakon: c === 'dubai' ? f.priceFlakon : 0, priceMl: c === 'idish' || c === 'ing' ? 0 : f.priceMl, minPriceFlakon: c === 'dubai' ? +f.minPriceFlakon || 0 : 0, minPriceMl: c === 'idish' || c === 'ing' ? 0 : +f.minPriceMl || 0 }
      if (f.id) {
        const q = d.products.find((x) => x.id === f.id)
        Object.assign(q, base)
        applyStock(d, q, sl, ef, em, user?.name)
        return
      }
      const p = { id: uid(), ...base, flakon: {}, razliv: {}, recvF: {}, recvMl: {} }
      if (f.addF > 0) { p.flakon[f.branch] = f.addF; p.recvF[f.branch] = f.addF }
      if (f.addMl > 0) { p.razliv[f.branch] = f.addMl; p.recvMl[f.branch] = f.addMl }
      d.products.push(p)
    })
    onClose()
  }
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3 style={{ marginBottom: 14 }}>{CAT_ICON[c]} {f.id ? 'Tahrirlash' : 'Yangi'}: {CATS[c]}</h3>
      <div className="f">
        {(
          <div className="row">
            {f.photo ? <img src={f.photo} className="pimg" style={{ width: 90 }} /> : <div className="pimg" style={{ width: 90 }}>📷</div>}
            <label className="btn" style={{ margin: 0, cursor: 'pointer' }}>Rasm yuklash
              <input type="file" accept="image/*" hidden onChange={async (e) => e.target.files[0] && set('photo', await compressImage(e.target.files[0]))} />
            </label>
          </div>
        )}
        {c === 'idish'
          ? <div><label>Idish turi (dizayni)</label><input placeholder="shaffof, yashil, qora yumaloq, roll-on..." value={f.tur} onChange={(e) => set('tur', e.target.value)} /><div className="mut sm" style={{ marginTop: 4 }}>Nomi avtomatik: <b>{+f.sizeMl} ml idish · {f.tur || '…'}</b>. Kassada shu hajm tanlanganda tur ko'rinadi.</div></div>
          : <div><label>Nomi</label><input value={f.name} onChange={(e) => set('name', e.target.value)} /></div>}
        {c === 'moyli' && <div className="row"><div style={{ flex: 1 }}><label>Tannarx (1 ml)</label>{num('costFlakon')}</div><div style={{ flex: 1 }}><label>Sotuv narxi (1 ml)</label>{num('priceMl')}</div></div>}
        {c === 'moyli' && <div><label>🔻 Eng arzon sotish narxi (1 ml) — chegara</label>{num('minPriceMl')}<div className="mut sm" style={{ marginTop: 4 }}>Masalan 1 ml = {money(f.priceMl)} bo'lsa, chegirma bilan {money(f.minPriceMl)} gacha sotish mumkin. Bundan arzon sotilsa hisobotda "arzon sotilgan" deb chiqadi. 0 = chegarasiz.</div></div>}
        {c === 'ing' && <div><label>Tannarx (1 ml)</label>{num('costFlakon')}<div className="mut sm" style={{ marginTop: 4 }}>Ing moyni suyultirish uchun ishlatiladi, alohida sotilmaydi.</div></div>}
        {c === 'dubai' && <>
          <div className="row"><div style={{ flex: 1 }}><label>Flakon hajmi (ml)</label>{num('flakonMl')}</div><div style={{ flex: 1 }}><label>Tannarx (1 flakon)</label>{num('costFlakon')}</div></div>
          <div className="row"><div style={{ flex: 1 }}><label>Butun flakon narxi</label>{num('priceFlakon')}</div><div style={{ flex: 1 }}><label>Razliv narxi (1 ml)</label>{num('priceMl')}</div></div>
          <div className="row"><div style={{ flex: 1 }}><label>🔻 Butun flakon: eng arzon narx</label>{num('minPriceFlakon')}</div><div style={{ flex: 1 }}><label>🔻 Razliv: eng arzon (1 ml)</label>{num('minPriceMl')}</div></div>
          <div className="mut sm">Chegaradan arzon sotilsa, hisobotlarda "arzon sotilgan" deb ko'rinadi. 0 = chegarasiz.</div>
          <div className="card sm">Kutilgan foyda: butun <b className="green">{money(f.priceFlakon - f.costFlakon)}</b> · razliv <b className="green">{money(f.priceMl * f.flakonMl - f.costFlakon)}</b> (1 flakon razliv qilinsa)</div>
        </>}
        {c === 'idish' && <div className="row"><div style={{ flex: 1 }}><label>Hajmi (ml)</label>{num('sizeMl')}</div><div style={{ flex: 1 }}><label>Tannarx (1 dona)</label>{num('costFlakon')}</div></div>}
        {!f.id && <>
          <div><label>Qaysi omborga kirim</label><select disabled={lock} value={f.branch} onChange={(e) => set('branch', e.target.value)}>{locations(s).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
          {isBulk(c) && <div><label>Kirim (ml)</label>{<input type="number" min="0" value={f.addMl} onChange={(e) => set('addMl', +e.target.value)} />}</div>}
          {c === 'idish' && <div><label>Kirim (dona)</label><input type="number" min="0" value={f.addF} onChange={(e) => set('addF', +e.target.value)} /></div>}
          {c === 'dubai' && <div className="row"><div style={{ flex: 1 }}><label>Butun flakon (dona)</label><input type="number" min="0" value={f.addF} onChange={(e) => set('addF', +e.target.value)} /></div><div style={{ flex: 1 }}><label>Razliv (ml)</label><input type="number" min="0" value={f.addMl} onChange={(e) => set('addMl', +e.target.value)} /></div></div>}
        </>}
        {f.id && <div className="card f" style={{ padding: 12, background: 'var(--track)' }}>
          <b>📦 Qoldiqni tahrirlash</b>
          <div className="mut sm">Aniq qoldiqni kiriting (sanoq natijasi bo'yicha). O'zgarish jurnalga yoziladi.</div>
          <div><label>Qaysi ombor / filial</label><select disabled={lock} value={sl} onChange={(e) => pickLoc(e.target.value)}>{locations(s).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
          <div className="row">
            {(c === 'dubai' || c === 'idish') && <div style={{ flex: 1 }}><label>{c === 'dubai' ? 'Butun flakon (dona)' : 'Idish (dona)'}</label><input type="number" min="0" value={ef} onChange={(e) => setEf(e.target.value)} /></div>}
            {(isBulk(c) || c === 'dubai') && <div style={{ flex: 1 }}><label>{c === 'dubai' ? 'Razliv (ml)' : c === 'ing' ? 'Ing moy (ml)' : 'Moyli (ml)'}</label><input type="number" min="0" step="any" value={em} onChange={(e) => setEm(e.target.value)} /></div>}
          </div>
          {(s.stockLog || []).filter((x) => x.pid === f.id).slice(-3).reverse().map((x) => <div className="mut sm" key={x.id}>🕘 {new Date(x.date).toLocaleDateString('ru-RU')} · {branchName(s, x.loc)} · {x.f ? `${x.f[0]}→${x.f[1]} dona ` : ''}{x.ml ? `${x.ml[0]}→${x.ml[1]} ml` : ''} · {x.by}</div>)}
        </div>}
        <button className="btn gold" onClick={save}>Saqlash</button>
      </div>
    </div></div>
  )
}

/* ---------- Filial narxlari ---------- */
function PriceModal({ p, user, onClose }) {
  const s = useStore()
  const boss = user?.role === 'rahbar'
  const brs = boss ? s.branches : s.branches.filter((b) => b.id === user.branchId)
  const dub = p.category === 'dubai'
  const fields = dub ? [['priceFlakon', 'Butun flakon narxi'], ['priceMl', 'Razliv narxi (1 ml)'], ['minPriceFlakon', '🔻 Flakon: eng arzon'], ['minPriceMl', '🔻 Razliv: eng arzon (1 ml)']] : [['priceMl', 'Sotuv narxi (1 ml)'], ['minPriceMl', '🔻 Eng arzon (1 ml)']]
  const [g, setG] = useState({ priceFlakon: p.priceFlakon || 0, priceMl: p.priceMl || 0, minPriceFlakon: p.minPriceFlakon || 0, minPriceMl: p.minPriceMl || 0 })
  const [d, setD] = useState(() => JSON.parse(JSON.stringify(p.prices || {})))
  const set = (b, k, v) => setD((x) => ({ ...x, [b]: { ...(x[b] || {}), [k]: v } }))
  const save = () => {
    update((dd) => {
      const q = dd.products.find((x) => x.id === p.id); q.prices = q.prices || {}
      if (boss) fields.forEach(([k]) => { q[k] = +g[k] || 0 })
      brs.forEach((b) => {
        const o = {}; fields.forEach(([k]) => { const v = d[b.id]?.[k]; if (v !== undefined && v !== null && v !== '') o[k] = +v })
        if (Object.keys(o).length) q.prices[b.id] = o; else delete q.prices[b.id]
      })
    })
    onClose()
  }
  return (
    <div className="modal" onClick={onClose}><div className="sheet" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
      <h3>💲 {p.name}: narxlar</h3>
      {boss ? (
        <div className="card f" style={{ padding: 12, marginTop: 10, background: 'var(--track)' }}>
          <b>Umumiy narx (hamma filial uchun)</b>
          <div className="grid g2" style={{ gap: 8 }}>
            {fields.map(([k, l]) => <div key={k}><label>{l}</label><input type="number" min="0" value={g[k]} onChange={(e) => setG({ ...g, [k]: e.target.value })} /></div>)}
          </div>
          {dub && +g.priceMl > 0 && <div className="mut sm">Masalan: butun flakon {money(+g.priceFlakon)}, razliv 1 ml = {money(+g.priceMl)}. Bitta flakon ({p.flakonMl || 100} ml) to'liq razlivda sotilsa: <b className="gold">{money(+g.priceMl * (p.flakonMl || 100))}</b>{+g.priceFlakon > 0 && <> ({Math.round((+g.priceMl * (p.flakonMl || 100) / +g.priceFlakon - 1) * 100)}% {+g.priceMl * (p.flakonMl || 100) >= +g.priceFlakon ? "butun narxdan qimmat" : "butun narxdan arzon"})</>}.</div>}
        </div>
      ) : <div className="mut sm" style={{ margin: '6px 0 12px' }}>Umumiy narx: {dub ? `flakon ${money(p.priceFlakon)} · razliv ${money(p.priceMl)}/ml` : `${money(p.priceMl)}/ml`}. Siz faqat o'z filialingiz narxini belgilay olasiz.</div>}
      <div className="mut sm" style={{ margin: '10px 0' }}>{boss ? "Quyida har bir filial uchun alohida narx qo'yish mumkin. Maydon bo'sh qolsa, filial umumiy narxdan foydalanadi." : "Maydon bo'sh qolsa, filial umumiy narxdan foydalanadi."}</div>
      <div className="f" style={{ maxHeight: '58vh', overflow: 'auto' }}>
        {brs.map((b) => (
          <div className="card f" key={b.id} style={{ padding: 12 }}>
            <b>🏬 {b.name}</b>
            <div className="grid g2" style={{ gap: 8 }}>
              {fields.map(([k, l]) => <div key={k}><label>{l}</label><input type="number" min="0" placeholder={money(p[k] || 0)} value={d[b.id]?.[k] ?? ''} onChange={(e) => set(b.id, k, e.target.value)} /></div>)}
            </div>
          </div>
        ))}
      </div>
      <button className="btn gold" style={{ marginTop: 12 }} onClick={save}>Saqlash</button>
    </div></div>
  )
}

/* ---------- Kirim ---------- */
function Receive({ p, bid, lock, onClose }) {
  const s = useStore()
  const [b, setB] = useState(bid || WH)
  const [a, setA] = useState(0); const [m, setM] = useState(0)
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3>{p.name}: kirim</h3>
      <div className="f" style={{ marginTop: 12 }}>
        {!lock && <div><label>Filial</label><select value={b} onChange={(e) => setB(e.target.value)}>{locations(s).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>}
        {!isBulk(p.category) && <div><label>{p.category === 'idish' ? 'Dona' : 'Butun flakon (dona)'}</label><input type="number" min="0" value={a} onChange={(e) => setA(+e.target.value)} /></div>}
        {p.category !== 'idish' && <div><label>{isBulk(p.category) ? 'Miqdor (ml)' : 'Razliv (ml)'}</label><input type="number" min="0" value={m} onChange={(e) => setM(+e.target.value)} /></div>}
        <button className="btn gold" disabled={!a && !m} onClick={() => { update((d) => { const x = d.products.find((z) => z.id === p.id); x.flakon ||= {}; x.recvF ||= {}; x.razliv ||= {}; x.recvMl ||= {}; if (a) { addTo(x.flakon, b, a); addTo(x.recvF, b, a) } if (m) { addTo(x.razliv, b, m); addTo(x.recvMl, b, m) } }); onClose() }}>Kirim qilish</button>
      </div>
    </div></div>
  )
}

/* ---------- Kompaniya umumiy balansi ---------- */
function Balans() {
  const s = useStore()
  const locs = locations(s)
  const byLoc = locs.map((l) => ({ label: l.name, value: s.products.reduce((a, p) => a + valueOf(p, l.id), 0) }))
  const inLoc = byLoc.reduce((a, x) => a + x.value, 0)
  const stockAll = s.products.reduce((a, p) => a + valueOf(p), 0)   // ba'zi eski kalitlar ham hisobga olinadi
  const other = Math.max(0, stockAll - inLoc)
  const worth = (t) => { const p = s.products.find((x) => x.id === t.pid); if (!p) return 0; return (t.a || 0) * (p.category === 'idish' || p.category === 'dubai' ? p.costFlakon : 0) + (t.m || 0) * (p.category === 'idish' ? 0 : costPerMl(p)) }
  const transit = s.transfers.filter((t) => t.status === 'yolda').reduce((a, t) => a + worth(t), 0)
  const debts = s.customers.reduce((a, c) => a + (c.debt || 0), 0)
  const owe = s.payables.reduce((a, x) => a + (+x.amount || 0), 0)
  const assets = stockAll + transit + debts
  const balance = assets - owe
  const sale = s.products.reduce((a, p) => a + saleValueOf(p), 0)
  const rows = [...byLoc, ...(other > 0 ? [{ label: 'Boshqa', value: other }] : [])].map((x) => ({ ...x, sub: stockAll ? Math.round((x.value / stockAll) * 100) + '%' : '' }))
  return (
    <div className="card" style={{ display: "grid", gap: 16, background: "linear-gradient(135deg,rgba(52,199,123,.12),transparent)" }}>
      <div className="row between wrap"><h3>🏦 Kompaniyaning umumiy balansi</h3><span className="tag gold">Barcha ombor va filiallar</span></div>
      <div className="grid g4">
        <div className="card"><div className="mut sm">📦 Ombordagi tovar (tannarx)</div><div className="big"><CountUp value={stockAll} /> <span className="sm">so'm</span></div></div>
        <div className="card"><div className="mut sm">🚚 Yo'ldagi tovar</div><div className="big">{money(transit)}</div><div className="mut sm">tasdiq kutayotgan ko'chirmalar</div></div>
        <div className="card"><div className="mut sm">👥 Mijozlar qarzi (nasiya)</div><div className="big">{money(debts)}</div></div>
        <div className="card"><div className="mut sm">🧾 Yetkazib beruvchiga qarz</div><div className="big red">−{money(owe)}</div></div>
      </div>
      <div className="row between wrap" style={{ gap: 16 }}>
        <div><div className="mut sm">Jami aktivlar {money(assets)} − majburiyatlar {money(owe)}</div><div className="mut sm">Barcha tovar sotilsa kutilgan tushum: <b>{money(sale)}</b> · foyda <b className="green">{money(sale - stockAll)}</b></div></div>
        <div style={{ textAlign: 'right' }}><div className="mut sm">Sof balans</div><div className="big gold" style={{ fontSize: 30 }}><CountUp value={balance} /> <span className="sm">so'm</span></div></div>
      </div>
      <div><div className="mut sm" style={{ marginBottom: 8 }}>Tovar qaysi omborda qancha turibdi (tannarx)</div><Bars items={rows} format={(v) => money(v)} /></div>
    </div>
  )
}

/* ---------- Mahsulot kartasi ---------- */
function Card({ p, bid, boss, canEdit, canPr, onPrice, onStock, canRecv, canTr, showSplit, onEdit, onRecv, onTr, onDel }) {
  const s = useStore()
  const rows = p.category === 'dubai'
    ? [['Butun flakon', recF(p, bid), nF(p, bid), 'dona'], ['Razliv', recMl(p, bid), nMl(p, bid), 'ml']]
    : isBulk(p.category) ? [[p.category === 'ing' ? 'Ing' : 'Moyli', recMl(p, bid), nMl(p, bid), 'ml']] : [['Idish', recF(p, bid), nF(p, bid), 'dona']]
  const val = valueOf(p, bid)
  const pr = priceOf(p, bid)
  const nCustom = Object.keys(p.prices || {}).length
  return (
    <div className="card tilt" style={{ display: 'flex', gap: 14 }}>
      {p.photo ? <img src={p.photo} className="pimg" style={{ width: 92, height: 92, flex: 'none' }} /> : <div className="pimg" style={{ width: 92, height: 92, flex: 'none' }}>{CAT_ICON[p.category]}</div>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row between"><b>{p.name}</b><span className="tag gold">{CATS[p.category]}</span></div>
        <div className="sm mut" style={{ margin: '4px 0' }}>
          {p.category === 'moyli' && <>Tannarx {money(p.costFlakon)}/ml · Sotuv {money(pr.priceMl)}/ml{pr.minPriceMl > 0 && <> · 🔻 min {money(pr.minPriceMl)}</>}{pr.custom && <span className="tag gold" style={{ marginLeft: 6 }}>filial narxi</span>}</>}
          {p.category === 'ing' && <>Tannarx {money(p.costFlakon)}/ml · suyultiruvchi</>}
          {p.category === 'dubai' && <>Tannarx {money(p.costFlakon)} · Flakon {money(pr.priceFlakon)} · Razliv {money(pr.priceMl)}/ml{pr.custom && <span className="tag gold" style={{ marginLeft: 6 }}>filial narxi</span>}</>}
          {p.category === 'idish' && <>{p.sizeMl} ml · Tannarx {money(p.costFlakon)}/dona</>}
        </div>
        {rows.map(([l, k, q, u]) => (
          <div className="row between sm" key={l} style={{ padding: '3px 0', borderTop: '1px dashed var(--line)' }}>
            <span>{l}</span>
            <span><span className="mut">kelgan {r1(k)}</span> · <span className="mut">sarf {r1(k - q)}</span> · <b className={q <= 0 ? 'red' : q < (u === 'dona' ? (s.settings.lowFlakon || 1) : (s.settings.lowMl || 100)) && p.category !== 'idish' ? 'gold' : 'green'}>qoldi {r1(q)} {u}</b></span>
          </div>
        ))}
        <div className="row between sm" style={{ marginTop: 6 }}><span className="mut">Tannarx qiymati</span><b>{money(val)}</b></div>
        {!bid && showSplit && locations(s).some((b) => nF(p, b.id) || nMl(p, b.id)) && (
          <div className="mut sm" style={{ marginTop: 4 }}>{locations(s).filter((b) => nF(p, b.id) || nMl(p, b.id)).map((b) => `${b.name.replace('🏭 ', '')}: ${stockLabel(p, b.id)}`).join(' · ')}</div>
        )}
        <div className="row wrap" style={{ marginTop: 8 }}>
          {canRecv && <button className="btn sm gold" onClick={() => onRecv(p)}>＋ Kirim</button>}
          {canTr && bid && (nF(p, bid) > 0 || nMl(p, bid) > 0) && <button className="btn sm" onClick={() => onTr(p)}>⇄ Ko'chirish</button>}
          {canPr && (p.category === 'moyli' || p.category === 'dubai') && <button className="btn sm" onClick={() => onPrice(p)}>💲 Narxlar{nCustom ? ` · ${nCustom} filialda alohida` : ''}</button>}
          {canEdit && bid && <button className="btn sm" onClick={() => onStock(p)}>📦 Qoldiq</button>}
          {canEdit && <button className="btn sm" onClick={() => onEdit(p)}>✎</button>}
          {boss && <button className="btn sm red" onClick={() => onDel(p)}>🗑</button>}
        </div>
      </div>
    </div>
  )
}

export default function Ombor({ user }) {
  const s = useStore()
  const boss = user?.role === 'rahbar'
  const all = seesAll(user)
  const locs = locations(s)
  const [view0, setView] = useState('umumiy')
  const view = view0 === 'kochirma' ? 'kochirma' : all ? view0 : 'filial'
  const [bid0, setBid] = useState(WH)
  const bid = all ? bid0 : user.branchId
  const canRecv = boss || can(user, 'omborKirim')
  const canEdit = boss || can(user, 'omborTahrir')
  const [cat, setCat] = useState('')
  const [size, setSize] = useState(0)
  const [q, setQ] = useState('')
  const [modal, setModal] = useState(null)
  const B = view === 'filial' ? bid : undefined
  const waiting = s.transfers.filter((t) => t.status === 'yolda' && (all || t.from === user.branchId || t.to === user.branchId)).length
  const del = (p) => confirm(`${p.name} barcha omborlardan o'chirilsinmi?`) && update((d) => { d.products = d.products.filter((x) => x.id !== p.id) })
  const list = s.products.filter((p) => (!cat || p.category === cat) && (!size || p.category !== 'idish' || p.sizeMl === size) && p.name.toLowerCase().includes(q.toLowerCase()) && (view === 'umumiy' || nF(p, bid) || nMl(p, bid) || (p.recvF?.[bid]) || (p.recvMl?.[bid])))
  const prods = s.products
  const value = prods.reduce((a, p) => a + valueOf(p, B), 0)
  const sale = prods.reduce((a, p) => a + saleValueOf(p, B), 0)
  const catVal = (c) => prods.filter((p) => p.category === c).reduce((a, p) => a + valueOf(p, B), 0)

  return (
    <div className="f" style={{ gap: 16 }}>
      <div className="tabs">
        {all && <button className={'tab' + (view === 'umumiy' ? ' on' : '')} onClick={() => setView('umumiy')}>🏢 Umumiy ombor · balans</button>}
        {all && <button className={'tab' + (view === 'taqsim' ? ' on' : '')} onClick={() => setView('taqsim')}>📋 Qoldiq taqsimoti</button>}
        <button className={'tab' + (view === 'filial' ? ' on' : '')} onClick={() => setView('filial')}>{all ? '🏬 Filiallar ombori' : '🏬 ' + branchName(s, user.branchId) + ' ombori'}</button>
        <button className={'tab' + (view === 'kochirma' ? ' on' : '')} onClick={() => setView('kochirma')}>🔁 Ko'chirmalar{waiting ? ` (${waiting})` : ''}</button>
      </div>

      {view === 'kochirma' && <TransferList user={user} onNew={() => setModal({ t: 'tr' })} />}
      {view === 'taqsim' && all && <Taqsim user={user} canEdit={canEdit} onEdit={(p, loc) => setModal({ t: 'stock', p, loc })} />}

      {view !== 'kochirma' && view !== 'taqsim' && <>
        {all && view === 'filial' && <div className="tabs" style={{ maxWidth: '100%', overflowX: 'auto' }}>{locs.map((b) => <button key={b.id} className={'tab' + (bid === b.id ? ' on' : '')} onClick={() => setBid(b.id)}>{b.name}</button>)}</div>}

        {all && view === 'umumiy' && <Balans />}
        <LowStock user={user} />

        {all && <div className="card"><div className="row between wrap"><h3>Ombor qiymati kategoriya bo'yicha</h3><span className="tag gold">{view === 'filial' ? branchName(s, bid) : 'Barcha ombor va filial'}</span></div>
          <Donut items={Object.keys(CATS).map((c) => ({ label: CATS[c], value: catVal(c) })).filter((x) => x.value)} sub="tannarx" /></div>}
        <div className="grid g4">
          <div className="card"><div className="mut sm">{view === 'filial' ? branchName(s, bid) + ' tannarxi' : 'Jami ombor tannarxi'}</div><div className="big"><CountUp value={value} /> <span className="sm">so'm</span></div></div>
          <div className="card"><div className="mut sm">Kutilgan foyda</div><div className="big green">{money(sale - value)}</div></div>
          {Object.keys(CATS).map((c) => <div className="card" key={c} style={{ cursor: 'pointer' }} onClick={() => setCat(cat === c ? '' : c)}><div className="mut sm">{CAT_ICON[c]} {CATS[c]}</div><div className="big" style={{ fontSize: 20 }}>{money(catVal(c))}</div></div>)}
        </div>

        <div className="row between wrap">
          <div className="row wrap">
            <div className="tabs"><button className={'tab' + (!cat ? ' on' : '')} onClick={() => setCat('')}>Hammasi</button>{Object.entries(CATS).map(([k, l]) => <button key={k} className={'tab' + (cat === k ? ' on' : '')} onClick={() => setCat(k)}>{l}</button>)}</div>
            <input placeholder="🔍 Qidirish" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 170 }} />
          </div>
          <div className="row wrap">
            {canCreate(user) && <button className="btn sm" onClick={() => setModal({ t: 'tr' })}>🔁 Yangi ko'chirma</button>}
            {canEdit && <button className="btn gold" onClick={() => setModal({ t: 'pick' })}>＋ Mahsulot qo'shish</button>}
          </div>
        </div>

        {(cat === 'idish' || !cat) && s.products.some((p) => p.category === 'idish') && (
          <div className="row wrap" style={{ gap: 8 }}>
            <span className="mut sm">🫙 Idish hajmi:</span>
            <button className={'btn sm' + (!size ? ' gold' : '')} onClick={() => setSize(0)}>Hammasi</button>
            {[...new Set(s.products.filter((p) => p.category === 'idish').map((p) => p.sizeMl))].sort((a, b) => a - b).map((z) => {
              const ks = s.products.filter((p) => p.category === 'idish' && p.sizeMl === z)
              return <button key={z} className={'btn sm' + (size === z ? ' gold' : '')} onClick={() => setSize(z)}>{z} ml · {ks.length} xil · {r1(ks.reduce((a, p) => a + nF(p, B), 0))} dona</button>
            })}
          </div>
        )}

        {Object.keys(CATS).filter((c) => !cat || cat === c).map((c) => {
          const items = list.filter((p) => p.category === c)
          if (!items.length) return null
          if (c === 'idish') {
            const sizes = [...new Set(items.map((p) => p.sizeMl))].sort((a, b) => a - b)
            return (
              <div key={c} className="f" style={{ gap: 18 }}>
                <h3 className="serif">{CAT_ICON[c]} {CATS[c]} <span className="tag">{items.length} xil</span></h3>
                {sizes.map((z) => {
                  const g = items.filter((p) => p.sizeMl === z)
                  const total = g.reduce((a, p) => a + nF(p, B), 0)
                  return (
                    <div key={z} className="f" style={{ gap: 10 }}>
                      <div className="row between wrap"><b style={{ fontSize: 17 }}>🫙 {z} ml idishlar <span className="tag gold">{g.length} xil</span></b><span className="row" style={{ gap: 10 }}><span className="mut sm">jami qoldi: <b className="green">{r1(total)} dona</b></span>{canEdit && <button className="btn sm gold" onClick={() => setModal({ t: 'form', init: { ...emptyP('idish'), sizeMl: z } })}>＋ {z} ml yangi xil</button>}</span></div>
                      <div className="grid g2">
                        {g.map((p) => <Card key={p.id} p={p} bid={B} boss={boss} canEdit={canEdit} canPr={canPrice(user, B)} onPrice={(x) => setModal({ t: 'price', p: x })} onStock={(x) => setModal({ t: 'stock', p: x, loc: B })} canRecv={canRecv} canTr={canCreate(user)} showSplit={all} onEdit={(x) => setModal({ t: 'form', init: x })} onRecv={(x) => setModal({ t: 'recv', p: x })} onTr={(x) => setModal({ t: 'tr', pid: x.id })} onDel={del} />)}
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          }
          return (
            <div key={c} className="f" style={{ gap: 12 }}>
              <h3 className="serif">{CAT_ICON[c]} {CATS[c]} <span className="tag">{items.length}</span></h3>
              <div className="grid g2">
                {items.map((p) => <Card key={p.id} p={p} bid={B} boss={boss} canEdit={canEdit} canPr={canPrice(user, B)} onPrice={(x) => setModal({ t: 'price', p: x })} onStock={(x) => setModal({ t: 'stock', p: x, loc: B })} canRecv={canRecv} canTr={canCreate(user)} showSplit={all} onEdit={(x) => setModal({ t: 'form', init: x })} onRecv={(x) => setModal({ t: 'recv', p: x })} onTr={(x) => setModal({ t: 'tr', pid: x.id })} onDel={del} />)}
              </div>
            </div>
          )
        })}
        {!list.length && <div className="card mut">Mahsulot topilmadi</div>}
      </>}

      {modal?.t === 'pick' && (
        <div className="modal" onClick={() => setModal(null)}><div className="sheet" onClick={(e) => e.stopPropagation()}>
          <h3 style={{ marginBottom: 6 }}>＋ Qaysi mahsulot qo'shiladi?</h3>
          <p className="mut sm" style={{ marginTop: 0 }}>Kategoriyani tanlang</p>
          <div className="optgrid">
            {Object.entries(CATS).map(([k, l]) => (
              <button key={k} className="opt" onClick={() => setModal({ t: 'form', init: emptyP(k) })}>
                <div className="pimg" style={{ width: 56, fontSize: 26 }}>{CAT_ICON[k]}</div><b className="sm">{l}</b>
                <span className="sm mut">{k === 'moyli' ? 'ml, faqat razliv' : k === 'dubai' ? 'flakon + razliv' : k === 'idish' ? 'hajm va turi' : 'suyultiruvchi'}</span>
              </button>
            ))}
          </div>
        </div></div>
      )}
      {modal?.t === 'stock' && <StockEdit p={modal.p} loc={modal.loc} user={user} onClose={() => setModal(null)} />}
      {modal?.t === 'price' && <PriceModal p={modal.p} user={user} onClose={() => setModal(null)} />}
      {modal?.t === 'form' && <Form init={modal.init} bid={B} lock={!all} user={user} onClose={() => setModal(null)} />}
      {modal?.t === 'recv' && <Receive p={modal.p} bid={B} lock={!all} onClose={() => setModal(null)} />}
      {modal?.t === 'tr' && <NewTransfer user={user} preset={{ from: view === 'filial' ? bid : undefined, pid: modal.pid }} onClose={() => setModal(null)} />}
    </div>
  )
}
