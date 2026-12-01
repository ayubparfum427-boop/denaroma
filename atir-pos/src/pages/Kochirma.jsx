import { useState } from 'react'
import { useStore, update, uid, money, fmtDate, nF, nMl, stockLabel, addTo, can, r1, isBulk, CATS, CAT_ICON, locations, locLabel, branchName, userName, tgBoss, getState, WH, notifyUsers, transferAudience } from '../store.js'

const ST = { yolda: ['🚚 Yo\'lda · tasdiq kutilmoqda', 'tag gold'], tasdiqlandi: ['✅ Tasdiqlandi', 'tag g'], rad: ['⛔ Rad etildi', 'tag r'], bekor: ['↩️ Bekor qilindi', 'tag'] }

export const seesAll = (u) => u?.role === 'rahbar' || can(u, 'omborUmumiy')
export const canCreate = (u) => u?.role === 'rahbar' || can(u, 'omborKochirish')
export const canApprove = (u, t) => u?.role === 'rahbar' || (can(u, 'omborTasdiq') && (u.branchId === t.to || can(u, 'omborUmumiy')))
const amountText = (p, t) => [t.a ? `${r1(t.a)} ${p?.category === 'idish' ? 'dona idish' : 'flakon'}` : '', t.m ? `${r1(t.m)} ml` : ''].filter(Boolean).join(' + ')

function giveBack(d, t) { // manbaga qaytarish
  const x = d.products.find((z) => z.id === t.pid); if (!x) return
  x.flakon ||= {}; x.recvF ||= {}; x.razliv ||= {}; x.recvMl ||= {}
  if (t.a) { addTo(x.flakon, t.from, t.a); addTo(x.recvF, t.from, t.a) }
  if (t.m) { addTo(x.razliv, t.from, t.m); addTo(x.recvMl, t.from, t.m) }
}
function ping(d, r, actor, head, kind = 'transfer') {
  const p = d.products.find((z) => z.id === r.pid)
  const nm = (id) => (id === 'wh' ? 'Markaziy ombor' : d.branches.find((b) => b.id === id)?.name || id)
  const text = `${head}: ${nm(r.from)} → ${nm(r.to)}\n${p?.name}: ${amountText(p, r)}\n${actor.name}`
  notifyUsers(d, transferAudience(d, r, actor.id), text, kind, r.id)
  return text
}
function tgNote(head, t, user) {
  const s = getState()
  if (s.settings.notifyTransfer === false) return
  const p = s.products.find((z) => z.id === t.pid)
  tgBoss(s, `${head}\n${branchName(s, t.from)} → ${branchName(s, t.to)}\n${p?.name}: ${amountText(p, t)}\n${user.name}`)
}
function approve(user, t) {
  update((d) => {
    const x = d.products.find((z) => z.id === t.pid); const r = d.transfers.find((z) => z.id === t.id)
    if (!x || !r || r.status !== 'yolda') return
    x.flakon ||= {}; x.recvF ||= {}; x.razliv ||= {}; x.recvMl ||= {}
    if (r.a) { addTo(x.flakon, r.to, r.a); addTo(x.recvF, r.to, r.a) }
    if (r.m) { addTo(x.razliv, r.to, r.m); addTo(x.recvMl, r.to, r.m) }
    r.status = 'tasdiqlandi'; r.approvedBy = user.id; r.approvedAt = Date.now()
    ping(d, r, user, "✅ Ko'chirma qabul qilindi")
  })
  tgNote("✅ Ko'chirma qabul qilindi", t, user)
}
function reject(user, t, status) {
  update((d) => {
    const r = d.transfers.find((z) => z.id === t.id); if (!r || r.status !== 'yolda') return
    giveBack(d, r); r.status = status; r.approvedBy = user.id; r.approvedAt = Date.now()
    ping(d, r, user, status === 'rad' ? "❌ Ko'chirma rad etildi" : "🚫 Ko'chirma bekor qilindi")
  })
  tgNote(status === 'rad' ? "❌ Ko'chirma rad etildi" : "🚫 Ko'chirma bekor qilindi", t, user)
}

/* ---------- Yangi ko'chirma ---------- */
export function NewTransfer({ user, preset, onClose }) {
  const s = useStore()
  const locs = locations(s)
  const fromOpts = seesAll(user) ? locs : locs.filter((l) => l.id === user.branchId)
  const [from, setFrom] = useState(preset?.from && fromOpts.some((l) => l.id === preset.from) ? preset.from : fromOpts[0]?.id)
  const [to, setTo] = useState(locs.find((l) => l.id !== (preset?.from || fromOpts[0]?.id))?.id)
  const [pid, setPid] = useState(preset?.pid || '')
  const [a, setA] = useState(0); const [m, setM] = useState(0); const [note, setNote] = useState('')
  const avail = s.products.filter((p) => p.category !== 'idish' || true).filter((p) => nF(p, from) > 0 || nMl(p, from) > 0)
  const p = s.products.find((x) => x.id === pid) || null
  const ok = p && (a > 0 || m > 0) && a <= nF(p, from) && m <= nMl(p, from) && from !== to && to
  const send = () => {
    const t = { id: uid(), date: Date.now(), from, to, pid: p.id, a: p.category === 'idish' || !isBulk(p.category) ? +a || 0 : 0, m: p.category === 'idish' ? 0 : +m || 0, status: 'yolda', by: user.id, note: note.trim() }
    update((d) => {
      const x = d.products.find((z) => z.id === t.pid); x.flakon ||= {}; x.recvF ||= {}; x.razliv ||= {}; x.recvMl ||= {}
      if (t.a) { addTo(x.flakon, from, -t.a); addTo(x.recvF, from, -t.a) }
      if (t.m) { addTo(x.razliv, from, -t.m); addTo(x.recvMl, from, -t.m) }
      d.transfers.push(t)
      ping(d, t, user, "🔁 Yangi ko'chirma (tasdiq kutilmoqda)")
    })
    if (s.settings.notifyTransfer !== false) tgBoss(s, `🔁 Ko'chirma: ${branchName(s, from)} → ${branchName(s, to)}\n${p.name}: ${amountText(p, t)}\nYubordi: ${user.name}`)
    onClose()
  }
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3 style={{ marginBottom: 12 }}>🔁 Yangi ko'chirma</h3>
      <div className="f">
        <div className="row" style={{ gap: 10 }}>
          <div style={{ flex: 1 }}><label>Qayerdan</label><select value={from} onChange={(e) => { setFrom(e.target.value); setPid(''); setA(0); setM(0); if (e.target.value === to) setTo(locs.find((l) => l.id !== e.target.value).id) }}>{fromOpts.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
          <div style={{ flex: 1 }}><label>Qayerga</label><select value={to} onChange={(e) => setTo(e.target.value)}>{locs.filter((l) => l.id !== from).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
        </div>
        <div><label>Mahsulot</label>
          <select value={pid} onChange={(e) => { setPid(e.target.value); setA(0); setM(0) }}>
            <option value="">— Tanlang —</option>
            {Object.keys(CATS).map((c) => <optgroup key={c} label={CATS[c]}>{avail.filter((x) => x.category === c).map((x) => <option key={x.id} value={x.id}>{x.name} · {stockLabel(x, from)}</option>)}</optgroup>)}
          </select></div>
        {p && <>
          <div className="card sm">{branchName(s, from)} omborida: <b>{stockLabel(p, from)}</b></div>
          {!isBulk(p.category) && <div><label>{p.category === 'idish' ? 'Dona' : 'Butun flakon (dona)'}</label><input type="number" min="0" value={a} onChange={(e) => setA(+e.target.value)} /></div>}
          {p.category !== 'idish' && <div><label>{isBulk(p.category) ? 'Miqdor (ml)' : 'Razliv (ml)'}</label><input type="number" min="0" value={m} onChange={(e) => setM(+e.target.value)} /></div>}
          {(a > nF(p, from) || m > nMl(p, from)) && <div className="red sm">Manba omborda yetarli emas</div>}
        </>}
        <div><label>Izoh (ixtiyoriy)</label><input value={note} onChange={(e) => setNote(e.target.value)} /></div>
        <div className="sm mut">Yuborilgach mahsulot manba ombordan chiqadi, qabul qiluvchi tasdiqlagach manzil omboriga qo'shiladi. Rad etilsa manbaga qaytadi.</div>
        <button className="btn gold" disabled={!ok} onClick={send}>Yuborish</button>
      </div>
    </div></div>
  )
}

/* ---------- Ko'chirmalar ro'yxati ---------- */
export function TransferList({ user, onNew }) {
  const s = useStore()
  const all = seesAll(user)
  const [st, setSt] = useState('')
  const [loc, setLoc] = useState('')
  const mine = s.transfers.filter((t) => all || t.from === user.branchId || t.to === user.branchId)
  const list = mine.filter((t) => (!st || t.status === st) && (!loc || t.from === loc || t.to === loc)).sort((a, b) => b.date - a.date)
  const wait = mine.filter((t) => t.status === 'yolda').length
  return (
    <div className="f" style={{ gap: 14 }}>
      <div className="row between wrap">
        <div className="row wrap">
          <div className="tabs">{[['', 'Hammasi'], ['yolda', `🚚 Kutilmoqda${wait ? ' (' + wait + ')' : ''}`], ['tasdiqlandi', '✅ Tasdiqlangan'], ['rad', '⛔ Rad'], ['bekor', '↩️ Bekor']].map(([k, l]) => <button key={k} className={'tab' + (st === k ? ' on' : '')} onClick={() => setSt(k)}>{l}</button>)}</div>
          {all && <select style={{ width: 190 }} value={loc} onChange={(e) => setLoc(e.target.value)}><option value="">Barcha joylar</option>{locations(s).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>}
        </div>
        {canCreate(user) && <button className="btn gold" onClick={onNew}>＋ Yangi ko'chirma</button>}
      </div>
      <div className="card" style={{ padding: 6, overflowX: 'auto' }}>
        <table><thead><tr><th>Sana</th><th>Qayerdan → Qayerga</th><th>Mahsulot</th><th>Miqdor</th><th>Holati</th><th>Kim</th><th /></tr></thead><tbody>
          {list.map((t) => {
            const p = s.products.find((x) => x.id === t.pid)
            return (
              <tr key={t.id}>
                <td className="sm">{fmtDate(t.date)}</td>
                <td className="sm"><b>{branchName(s, t.from)}</b> → <b>{branchName(s, t.to)}</b>{t.note && <div className="mut">{t.note}</div>}</td>
                <td><div className="row" style={{ gap: 8 }}>{p?.photo ? <img src={p.photo} style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'cover' }} /> : <span>{CAT_ICON[p?.category]}</span>}<span className="sm">{p?.name || '—'}</span></div></td>
                <td><b>{amountText(p, t)}</b></td>
                <td><span className={ST[t.status][1]}>{ST[t.status][0]}</span>{t.approvedAt && <div className="mut sm">{fmtDate(t.approvedAt)}</div>}</td>
                <td className="sm mut">Yubordi: {userName(s, t.by)}{t.approvedBy && <div>{t.status === 'tasdiqlandi' ? 'Tasdiqladi' : 'Hal qildi'}: {userName(s, t.approvedBy)}</div>}</td>
                <td>{t.status === 'yolda' && <div className="row wrap" style={{ gap: 6 }}>
                  {canApprove(user, t) && <button className="btn sm gold" onClick={() => approve(user, t)}>✔ Tasdiqlash</button>}
                  {canApprove(user, t) && <button className="btn sm red" onClick={() => confirm("Rad etilsinmi? Mahsulot manbaga qaytadi.") && reject(user, t, 'rad')}>Rad</button>}
                  {!canApprove(user, t) && (user.role === 'rahbar' || t.by === user.id) && <button className="btn sm" onClick={() => confirm('Ko\'chirma bekor qilinsinmi?') && reject(user, t, 'bekor')}>Bekor</button>}
                </div>}</td>
              </tr>
            )
          })}
          {!list.length && <tr><td colSpan="7" className="mut">Ko'chirma yo'q</td></tr>}
        </tbody></table>
      </div>
    </div>
  )
}

/* ---------- Oz qolgan mahsulotlar ---------- */
export function LowStock({ user }) {
  const s = useStore()
  const locs = seesAll(user) ? locations(s) : locations(s).filter((l) => l.id === user.branchId)
  const lowF = s.settings.lowFlakon || 1, lowMl = s.settings.lowMl || 100, lowI = s.settings.lowIdish || 10
  const groups = locs.map((l) => {
    const items = []
    s.products.forEach((p) => {
      const has = (o) => o && o[l.id] !== undefined
      const hasF = has(p.flakon) || has(p.recvF), hasM = has(p.razliv) || has(p.recvMl)
      const f = nF(p, l.id), m = nMl(p, l.id)
      if (p.category === 'idish') { if (hasF && f < lowI) items.push([p, `${r1(f)} dona`, f <= 0]) }
      else if (isBulk(p.category)) { if (hasM && m < lowMl) items.push([p, `${r1(m)} ml`, m <= 0]) }
      else {
        if (hasF && f < lowF) items.push([p, `flakon ${r1(f)}`, f <= 0])
        if (hasF && hasM && m > 0 && m < lowMl) items.push([p, `razliv ${r1(m)} ml`, false])
      }
    })
    return { l, items }
  }).filter((g) => g.items.length)
  return (
    <div className="card">
      <div className="row between wrap"><h3>⚠️ Oz qolgan mahsulotlar</h3><span className="mut sm">Chegara: flakon &lt; {lowF}, ml &lt; {lowMl}, idish &lt; {lowI}</span></div>
      {!groups.length && <div className="mut sm" style={{ marginTop: 8 }}>Hamma omborda yetarli 👍</div>}
      <div className="grid g3" style={{ marginTop: 10 }}>
        {groups.map(({ l, items }) => (
          <div key={l.id} className="card" style={{ padding: 12 }}>
            <b>{locLabel(s, l.id)}</b> <span className="tag r">{items.length}</span>
            {items.map(([p, txt, zero], k) => <div key={k} className="row between sm" style={{ padding: '4px 0', borderTop: '1px dashed var(--line)' }}><span>{CAT_ICON[p.category]} {p.name}</span><b className={zero ? 'red' : 'gold'}>{txt}</b></div>)}
          </div>
        ))}
      </div>
    </div>
  )
}
