import { useState } from 'react'
import { useStore, update, uid, money, branchName, tgBoss, notifyUsers } from '../store.js'
import { Donut, CountUp } from '../charts.jsx'

const DAY = 864e5
const ECATS = ['Ijara', 'Kommunal (svet, suv, gaz)', 'Oylik / avans', 'Transport', 'Reklama', "Ta'mirlash", "Xo'jalik buyumlari", 'Soliq', 'Boshqa']
const toKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime() }

// Mijozlar qarzini filiallar bo'yicha ajratish: nasiya savdolar filialga yoziladi, to'lovlar eng eskisidan yopadi
export function branchDebts(s) {
  const rows = []
  s.customers.forEach((c) => {
    const ev = s.sales.filter((x) => x.customerId === c.id && (x.pay === 'nasiya' || x.debtPaid)).sort((a, b) => a.date - b.date)
    const q = []
    ev.forEach((x) => {
      if (x.pay === 'nasiya') q.push({ bid: x.branchId, amt: x.total })
      else { let p = x.debtPaid || 0; while (p > 0 && q.length) { const t = Math.min(p, q[0].amt); q[0].amt -= t; p -= t; if (q[0].amt <= 0) q.shift() } }
    })
    let tot = q.reduce((a, z) => a + z.amt, 0)
    while (tot > (c.debt || 0) && q.length) { const t = Math.min(tot - (c.debt || 0), q[0].amt); q[0].amt -= t; tot -= t; if (q[0].amt <= 0) q.shift() }
    const by = {}; q.forEach((z) => { by[z.bid] = (by[z.bid] || 0) + z.amt })
    Object.entries(by).forEach(([bid, amount]) => { if (amount > 0) rows.push({ cid: c.id, name: c.name, phone: c.phone, bid, amount }) })
    const rest = (c.debt || 0) - tot
    if (rest > 0) rows.push({ cid: c.id, name: c.name, phone: c.phone, bid: null, amount: rest })
  })
  return rows
}

function ExpenseForm({ init, user, bossMode, onClose }) {
  const s = useStore()
  const [f, setF] = useState({ ...init, dateKey: toKey(init.date || Date.now()) })
  const set = (k, v) => setF({ ...f, [k]: v })
  const save = () => {
    if (!(+f.amount > 0)) return alert('Summani kiriting')
    const rec = { cat: f.cat, amount: Math.round(+f.amount), note: (f.note || '').trim(), date: fromKey(f.dateKey), branchId: f.branchId }
    update((d) => {
      let head
      if (f.id) {
        const x = d.expenses.find((z) => z.id === f.id)
        x.hist = [...(x.hist || []), { at: Date.now(), by: user.name, cat: x.cat, amount: x.amount, note: x.note, date: x.date }]
        Object.assign(x, rec, { upd: Date.now(), updBy: user.name })
        head = "✏️ Xarajat tahrirlandi"
      } else { d.expenses.push({ id: uid(), ...rec, by: user.id, byName: user.name, created: Date.now() }); head = '💸 Yangi xarajat' }
      if (!bossMode) notifyUsers(d, d.users.filter((u) => u.role === 'rahbar').map((u) => u.id), `${head}: ${d.branches.find((b) => b.id === rec.branchId)?.name}\n${rec.cat}: ${money(rec.amount)}${rec.note ? '\n' + rec.note : ''}\n${user.name}`, 'expense')
    })
    if (!bossMode && s.settings.notifyExpense !== false) tgBoss(s, `${f.id ? '✏️ Xarajat tahrirlandi' : '💸 Yangi xarajat'}: ${branchName(s, rec.branchId)}\n${rec.cat}: ${money(rec.amount)}${rec.note ? '\n' + rec.note : ''}\n${user.name}`)
    onClose()
  }
  const hist = f.id ? (s.expenses.find((z) => z.id === f.id)?.hist || []) : []
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3 style={{ marginBottom: 12 }}>{f.id ? '✏️ Xarajatni tahrirlash' : '💸 Yangi xarajat'}</h3>
      <div className="f">
        {bossMode && <div><label>Filial</label><select value={f.branchId} onChange={(e) => set('branchId', e.target.value)}>{s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>}
        <div className="row"><div style={{ flex: 1 }}><label>Sana</label><input type="date" value={f.dateKey} onChange={(e) => set('dateKey', e.target.value)} /></div>
          <div style={{ flex: 1 }}><label>Summa (so'm)</label><input type="number" min="0" value={f.amount} onChange={(e) => set('amount', e.target.value)} /></div></div>
        <div><label>Turi</label><select value={f.cat} onChange={(e) => set('cat', e.target.value)}>{ECATS.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label>Izoh</label><input value={f.note || ''} placeholder="Masalan: noyabr oyi ijarasi" onChange={(e) => set('note', e.target.value)} /></div>
        {bossMode && hist.length > 0 && <div className="card sm"><b>Oldingi qiymatlar (tahrir tarixi)</b>{hist.map((h, i) => <div className="mut" key={i}>{new Date(h.at).toLocaleDateString('ru-RU')} · {h.by}: {h.cat} · {money(h.amount)}</div>)}</div>}
        <button className="btn gold" onClick={save}>Saqlash</button>
      </div>
    </div></div>
  )
}

function PayableForm({ init, user, bossMode, onClose }) {
  const s = useStore()
  const [f, setF] = useState(init)
  const set = (k, v) => setF({ ...f, [k]: v })
  const save = () => {
    if (!f.name?.trim() || !(+f.amount > 0)) return alert("Nomi va summani kiriting")
    update((d) => {
      if (f.id) Object.assign(d.payables.find((z) => z.id === f.id), { name: f.name.trim(), amount: Math.round(+f.amount), branchId: f.branchId, note: f.note || '', upd: Date.now(), updBy: user.name })
      else d.payables.push({ id: uid(), name: f.name.trim(), amount: Math.round(+f.amount), branchId: f.branchId, note: f.note || '', by: user.name, created: Date.now() })
      if (!bossMode) notifyUsers(d, d.users.filter((u) => u.role === 'rahbar').map((u) => u.id), `🧾 Yetkazib beruvchi qarzi ${f.id ? 'tahrirlandi' : "qo'shildi"}: ${d.branches.find((b) => b.id === f.branchId)?.name}\n${f.name}: ${money(+f.amount)}\n${user.name}`, 'expense')
    })
    onClose()
  }
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3 style={{ marginBottom: 12 }}>🧾 {f.id ? 'Qarzni tahrirlash' : "Qarz qo'shish (biz qarzdormiz)"}</h3>
      <div className="f">
        {bossMode && <div><label>Filial</label><select value={f.branchId || ''} onChange={(e) => set('branchId', e.target.value)}><option value="">Umumiy (filialsiz)</option>{s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>}
        <div><label>Kimga / nima uchun</label><input value={f.name || ''} onChange={(e) => set('name', e.target.value)} placeholder="Yetkazib beruvchi nomi" /></div>
        <div><label>Summa (so'm)</label><input type="number" min="0" value={f.amount} onChange={(e) => set('amount', e.target.value)} /></div>
        <div><label>Izoh</label><input value={f.note || ''} onChange={(e) => set('note', e.target.value)} /></div>
        <button className="btn gold" onClick={save}>Saqlash</button>
      </div>
    </div></div>
  )
}

export default function Xarajat({ user }) {
  const s = useStore()
  const boss = user.role === 'rahbar'
  const [tab, setTab] = useState('xarajat')
  const [per, setPer] = useState('oy')
  const [br0, setBr] = useState('')
  const br = boss ? br0 : user.branchId
  const [cat, setCat] = useState('')
  const [form, setForm] = useState(null)
  const [pform, setPform] = useState(null)
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const from = per === 'bugun' ? t0.getTime() : per === 'hafta' ? t0.getTime() - 6 * DAY : per === 'oy' ? new Date(t0.getFullYear(), t0.getMonth(), 1).getTime() : 0
  const exps = s.expenses.filter((x) => x.date >= from && (!br || x.branchId === br) && (!cat || x.cat === cat)).sort((a, b) => b.date - a.date)
  const total = exps.reduce((a, x) => a + x.amount, 0)
  const sales = s.sales.filter((x) => x.items?.length && x.date >= from && (!br || x.branchId === br))
  const revenue = sales.reduce((a, x) => a + x.total, 0)
  const cost = sales.reduce((a, x) => a + x.items.reduce((b, i) => b + (i.cost || 0), 0), 0)
  const spend = s.expenses.filter((x) => x.date >= from && (!br || x.branchId === br)).reduce((a, x) => a + x.amount, 0)
  const byCat = ECATS.map((c) => ({ label: c, value: s.expenses.filter((x) => x.date >= from && (!br || x.branchId === br) && x.cat === c).reduce((a, x) => a + x.amount, 0) })).filter((x) => x.value)
  const canRow = (x) => boss || x.branchId === user.branchId
  const del = (x) => { if (!confirm("Xarajat o'chirilsinmi?")) return; update((d) => { d.expenses = d.expenses.filter((z) => z.id !== x.id); if (!boss) notifyUsers(d, d.users.filter((u) => u.role === 'rahbar').map((u) => u.id), `🗑 Xarajat o'chirildi: ${d.branches.find((b) => b.id === x.branchId)?.name}\n${x.cat}: ${money(x.amount)}\n${user.name}`, 'expense') }) }
  const newExp = () => setForm({ branchId: br || user.branchId, cat: ECATS[0], amount: '', note: '', date: Date.now() })

  const debts = branchDebts(s).filter((r) => !br || r.bid === br)
  const debtSum = debts.reduce((a, r) => a + r.amount, 0)
  const pays = s.payables.filter((p) => !br || p.branchId === br)
  const paySum = pays.reduce((a, p) => a + (+p.amount || 0), 0)

  return (
    <div className="f" style={{ gap: 16 }}>
      <div className="row between wrap">
        <div className="tabs"><button className={'tab' + (tab === 'xarajat' ? ' on' : '')} onClick={() => setTab('xarajat')}>💸 Xarajatlar</button><button className={'tab' + (tab === 'qarz' ? ' on' : '')} onClick={() => setTab('qarz')}>🧾 Qarzlar</button></div>
        {boss ? <select style={{ width: 190 }} value={br0} onChange={(e) => setBr(e.target.value)}><option value="">Barcha filial</option>{s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select> : <span className="chip">🏬 {branchName(s, user.branchId)}</span>}
      </div>

      {tab === 'xarajat' && <>
        <div className="row between wrap">
          <div className="tabs">{[['bugun', 'Bugun'], ['hafta', '7 kun'], ['oy', 'Shu oy'], ['hammasi', 'Hammasi']].map(([k, l]) => <button key={k} className={'tab' + (per === k ? ' on' : '')} onClick={() => setPer(k)}>{l}</button>)}</div>
          <div className="row"><select style={{ width: 200 }} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Barcha turlar</option>{ECATS.map((c) => <option key={c}>{c}</option>)}</select><button className="btn gold" onClick={newExp}>＋ Xarajat</button></div>
        </div>
        <div className="grid g4">
          <div className="card tilt"><div className="mut sm">Xarajat jami</div><div className="big red"><CountUp value={spend} /> <span className="sm">so'm</span></div><div className="mut sm">{exps.length} ta yozuv</div></div>
          <div className="card tilt"><div className="mut sm">Savdo</div><div className="big gold"><CountUp value={revenue} /> <span className="sm">so'm</span></div></div>
          <div className="card tilt"><div className="mut sm">Foyda (tannarxdan keyin)</div><div className="big">{money(revenue - cost)}</div></div>
          <div className="card tilt"><div className="mut sm">Sof foyda (xarajatdan keyin)</div><div className={'big ' + (revenue - cost - spend >= 0 ? 'green' : 'red')}>{money(revenue - cost - spend)}</div></div>
        </div>
        <div className="grid g2">
          <div className="card"><h3 style={{ marginBottom: 10 }}>Xarajat turlari</h3>{byCat.length ? <Donut items={byCat} sub="xarajat" /> : <div className="mut sm">Bu davrda xarajat yo'q</div>}</div>
          <div className="card" style={{ overflowX: 'auto' }}><h3 style={{ marginBottom: 6 }}>Xarajatlar ro'yxati</h3>
            <table><thead><tr><th>Sana</th>{boss && !br && <th>Filial</th>}<th>Turi</th><th>Summa</th><th>Izoh</th><th /></tr></thead><tbody>
              {exps.map((x) => (
                <tr key={x.id}><td>{new Date(x.date).toLocaleDateString('ru-RU')}</td>{boss && !br && <td className="sm">{branchName(s, x.branchId)}</td>}<td>{x.cat}{x.upd && <span className="tag gold" style={{ marginLeft: 6 }} title={`${x.updBy}, ${new Date(x.upd).toLocaleString('ru-RU')}`}>tahrirlangan</span>}</td><td className="red"><b>{money(x.amount)}</b></td><td className="sm mut">{x.note}{x.byName ? ` · ${x.byName}` : ''}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{canRow(x) && <><button className="btn sm" onClick={() => setForm({ ...x })}>✎</button> <button className="btn sm red" onClick={() => del(x)}>🗑</button></>}</td></tr>
              ))}
              {!exps.length && <tr><td colSpan="6" className="mut">Xarajat kiritilmagan</td></tr>}
              {exps.length > 0 && <tr><td><b>Jami</b></td>{boss && !br && <td />}<td /><td className="red"><b>{money(total)}</b></td><td colSpan="2" /></tr>}
            </tbody></table>
          </div>
        </div>
      </>}

      {tab === 'qarz' && <>
        <div className="grid g2">
          <div className="card"><div className="mut sm">👥 Mijozlar qarzi (nasiya)</div><div className="big red"><CountUp value={debtSum} /> <span className="sm">so'm</span></div><div className="mut sm">bizga to'lashlari kerak</div></div>
          <div className="card"><div className="mut sm">🧾 Biz to'lashimiz kerak (yetkazib beruvchilar)</div><div className="big"><CountUp value={paySum} /> <span className="sm">so'm</span></div></div>
        </div>
        <div className="card" style={{ overflowX: 'auto' }}><h3 style={{ marginBottom: 6 }}>Mijozlar qarzi {boss && !br ? 'filiallar bo\'yicha' : ''}</h3>
          <table><thead><tr><th>Mijoz</th><th>Telefon</th><th>Filial</th><th>Qarz</th></tr></thead><tbody>
            {debts.map((r, i) => <tr key={i}><td><b>{r.name}</b></td><td className="sm mut">{r.phone}</td><td className="sm">{r.bid ? branchName(s, r.bid) : <span className="mut">Eski qarz (filial belgilanmagan)</span>}</td><td className="red"><b>{money(r.amount)}</b></td></tr>)}
            {!debts.length && <tr><td colSpan="4" className="mut">Qarz yo'q</td></tr>}
          </tbody></table>
          <div className="mut sm" style={{ marginTop: 8 }}>Qarzni qabul qilish: Mijozlar bo'limida "Qarz to'lov" tugmasi.</div>
        </div>
        <div className="card"><div className="row between"><h3>Yetkazib beruvchilarga qarz</h3><button className="btn gold" onClick={() => setPform({ name: '', amount: '', note: '', branchId: br || user.branchId })}>＋ Qarz</button></div>
          {pays.map((p) => <div className="item" key={p.id}><span><b>{p.name}</b> <span className="mut sm">{p.branchId ? branchName(s, p.branchId) : 'Umumiy'}{p.note ? ' · ' + p.note : ''}{p.upd ? ' · tahrirlangan' : ''}</span></span>
            <span className="row"><b>{money(p.amount)}</b>{(boss || p.branchId === user.branchId) && <><button className="btn sm" onClick={() => setPform({ ...p })}>✎</button><button className="btn sm gold" onClick={() => confirm(`${p.name}: to'landi deb belgilansinmi?`) && update((d) => { d.payables = d.payables.filter((z) => z.id !== p.id) })}>✔ To'landi</button></>}</span></div>)}
          {!pays.length && <div className="mut sm" style={{ marginTop: 8 }}>Qarz yo'q</div>}
        </div>
      </>}

      {form && <ExpenseForm init={form} user={user} bossMode={boss} onClose={() => setForm(null)} />}
      {pform && <PayableForm init={pform} user={user} bossMode={boss} onClose={() => setPform(null)} />}
    </div>
  )
}
