import { useState } from 'react'
import { useStore, update, uid, money, fmtDate, can } from '../store.js'

function CustForm({ init, onClose }) {
  const [f, setF] = useState(init)
  const set = (k, v) => setF({ ...f, [k]: v })
  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginBottom: 14 }}>{f.id ? 'Mijozni tahrirlash' : "Yangi mijoz"}</h3>
        <div className="f">
          <div><label>Ismi</label><input value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
          <div><label>Telefon</label><input value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
          <div><label>Telegram ID (chek yuborish uchun, ixtiyoriy)</label><input value={f.tgId || ''} onChange={(e) => set('tgId', e.target.value)} /></div>
          <button className="btn gold" onClick={() => {
            if (!f.name.trim()) return alert('Ismni kiriting')
            update((d) => { if (f.id) Object.assign(d.customers.find((c) => c.id === f.id), { name: f.name, phone: f.phone, tgId: f.tgId }); else d.customers.push({ ...f, id: uid() }) })
            onClose()
          }}>Saqlash</button>
        </div>
      </div>
    </div>
  )
}

function DebtPay({ c, user, onClose }) {
  const [v, setV] = useState(c.debt)
  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3>{c.name}: qarz to'lovi</h3>
        <p className="mut sm">Qarz: {money(c.debt)}</p>
        <input type="number" value={v} onChange={(e) => setV(+e.target.value)} />
        <button className="btn gold" style={{ width: '100%', marginTop: 14 }} onClick={() => {
          const x = Math.min(Math.max(v, 0), c.debt)
          update((d) => { const k = d.customers.find((z) => z.id === c.id); k.debt -= x; d.sales.push({ id: uid(), no: d.sales.length + 1, date: Date.now(), customerId: c.id, userId: user.id, branchId: user.branchId, items: [], total: 0, debtPaid: x, pay: 'qarz-to\'lov' }) })
          onClose()
        }}>Qabul qilish</button>
      </div>
    </div>
  )
}

export default function Mijozlar({ user }) {
  const s = useStore()
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const [pay, setPay] = useState(null)
  const list = s.customers.filter((c) => (c.name + c.phone).toLowerCase().includes(q.toLowerCase()))
  const totalDebt = s.customers.reduce((a, c) => a + c.debt, 0)
  return (
    <div className="f" style={{ gap: 18 }}>
      <div className="row between wrap">
        <div className="card"><div className="mut sm">Jami nasiya (bizga qarz)</div><div className="big red">{money(totalDebt)}</div></div>
        {can(user, 'mijozQoshish') && <button className="btn gold" onClick={() => setForm({ name: '', phone: '', tgId: '', debt: 0, bonus: 0 })}>＋ Yangi mijoz</button>}
      </div>
      <input placeholder="🔍 Qidirish..." value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card" style={{ padding: 6, overflowX: 'auto' }}>
        <table>
          <thead><tr><th>Mijoz</th><th>Telefon</th><th>Qarz</th><th>Bonus</th><th>Xaridlar</th><th /></tr></thead>
          <tbody>
            {list.map((c) => {
              const n = s.sales.filter((x) => x.customerId === c.id && x.items?.length).length
              return (
                <tr key={c.id}>
                  <td><b>{c.name}</b></td><td className="mut">{c.phone}</td>
                  <td className={c.debt > 0 ? 'red' : 'mut'}>{money(c.debt)}</td>
                  <td className="gold">{money(c.bonus)}</td><td>{n}</td>
                  <td><span className="row">
                    {c.debt > 0 && can(user, 'qarzQabul') && <button className="btn sm gold" onClick={() => setPay(c)}>Qarz to'lov</button>}
                    {can(user, 'mijozQoshish') && <button className="btn sm" onClick={() => setForm(c)}>✎</button>}
                    {user.role === 'rahbar' && <button className="btn sm red" onClick={() => confirm("O'chirilsinmi?") && update((d) => { d.customers = d.customers.filter((x) => x.id !== c.id) })}>🗑</button>}
                  </span></td>
                </tr>
              )
            })}
            {!list.length && <tr><td colSpan="6" className="mut">Mijoz topilmadi</td></tr>}
          </tbody>
        </table>
      </div>
      {form && <CustForm init={form} onClose={() => setForm(null)} />}
      {pay && <DebtPay c={pay} user={user} onClose={() => setPay(null)} />}
    </div>
  )
}
