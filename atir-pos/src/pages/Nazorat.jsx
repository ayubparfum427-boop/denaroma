import { useState } from 'react'
import { useStore, update, money, fmtDate, branchName, userName, addTo } from '../store.js'

const PAY = { naqd: 'Naqd', qr: 'QR', karta: 'Karta', nasiya: 'Nasiya' }
const itemText = (i) => `${i.name} — ${i.kind === 'flakon' ? i.qty + ' butun flakon' : i.ml + ' ml razliv'}`

const sgn = (n, sign) => (n > 0 ? sign : '') + money(Math.abs(n))
export default function Nazorat({ user }) {
  const s = useStore()
  const own = user && user.role !== 'rahbar'
  const [br0, setBr] = useState('')
  const br = own ? user.branchId : br0
  const [emp, setEmp] = useState('')
  const [pay, setPay] = useState('')
  const [open, setOpen] = useState(null)
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const [day, setDay] = useState('bugun')
  const from = day === 'bugun' ? t0.getTime() : day === 'hafta' ? t0.getTime() - 6 * 864e5 : 0

  const list = s.sales.filter((x) => x.items?.length && x.date >= from && (!br || x.branchId === br) && (!emp || x.userId === emp) && (!pay || x.pay === pay)).sort((a, b) => b.date - a.date)
  const sum = list.reduce((a, x) => a + x.total, 0)
  const profit = list.reduce((a, x) => a + x.total - x.items.reduce((b, i) => b + i.cost, 0), 0)

  // filial -> sotuvchi bo'yicha jamlama
  const groups = s.branches.map((b) => {
    const bs = list.filter((x) => x.branchId === b.id)
    const bySeller = {}
    bs.forEach((x) => { const r = (bySeller[x.userId] ||= { n: 0, sum: 0 }); r.n++; r.sum += x.total })
    return { b, n: bs.length, sum: bs.reduce((a, x) => a + x.total, 0), sellers: Object.entries(bySeller) }
  }).filter((g) => g.n)

  const cancel = (x) => {
    if (!confirm(`Chek #${x.no} bekor qilinsinmi? Omborga qaytariladi.`)) return
    update((d) => {
      x.items.forEach((i) => {
        const p = d.products.find((z) => z.id === i.pid); if (!p) return
        p.flakon ||= {}; p.razliv ||= {}
        if (i.kind === 'flakon') addTo(p.flakon, x.branchId, i.qty); else addTo(p.razliv, x.branchId, i.need)
        if (i.cont) { const c = d.products.find((z) => z.id === i.cont); if (c) { c.flakon ||= {}; addTo(c.flakon, x.branchId, 1) } }
        if (i.ing) { const g = d.products.find((z) => z.id === i.ing.id); if (g) { g.razliv ||= {}; addTo(g.razliv, x.branchId, i.ing.amt) } }
      })
      if (x.customerId) {
        const c = d.customers.find((z) => z.id === x.customerId)
        if (c) { c.bonus = c.bonus + (x.bonusUsed || 0) - (x.bonusEarned || 0); if (x.pay === 'nasiya') c.debt = Math.max(0, c.debt - x.total) }
      }
      d.sales = d.sales.filter((z) => z.id !== x.id)
    })
  }

  return (
    <div className="f" style={{ gap: 16 }}>
      <div className="grid g4">
        <div className="card"><div className="mut sm">Savdo</div><div className="big gold">{money(sum)}</div></div>
        <div className="card"><div className="mut sm">Foyda</div><div className="big green">{money(profit)}</div></div>
        <div className="card"><div className="mut sm">Cheklar</div><div className="big">{list.length}</div></div>
        <div className="card"><div className="mut sm">Narx farqi · chegirma</div><div className="row between"><b className="green">{sgn(list.reduce((a, x) => a + (x.extra || 0), 0), '+')}</b><b className="red">{sgn(list.reduce((a, x) => a - (x.cheap || 0) + (x.discount || 0), 0), '−')}</b></div><div className="mut sm">qimmat · arzon+chegirma</div><div className="red sm">⚠️ chegaradan arzon: {sgn(list.reduce((a, x) => a + (x.below || 0), 0), '−')}</div></div>
      </div>
      <div className="row wrap">
        <div className="tabs">{['bugun', 'hafta', 'hammasi'].map((p) => <button key={p} className={'tab' + (day === p ? ' on' : '')} onClick={() => setDay(p)}>{p}</button>)}</div>
        {!own && <select style={{ width: 170 }} value={br} onChange={(e) => setBr(e.target.value)}><option value="">Barcha filial</option>{s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
        <select style={{ width: 170 }} value={emp} onChange={(e) => setEmp(e.target.value)}><option value="">Barcha sotuvchi</option>{s.users.filter((u) => !own || u.branchId === user.branchId).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
        <select style={{ width: 150 }} value={pay} onChange={(e) => setPay(e.target.value)}><option value="">Barcha to'lov</option>{Object.entries(PAY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>

      {groups.length > 0 && (
        <div className="grid g2">
          {groups.map(({ b, n, sum: bs, sellers }) => (
            <div className="card" key={b.id}>
              <div className="row between"><b>🏬 {b.name}</b><b className="gold">{money(bs)}</b></div>
              <div className="mut sm" style={{ marginBottom: 6 }}>{n} ta sotuv</div>
              {sellers.map(([uid, r]) => <div className="row between sm" key={uid} style={{ padding: '4px 0', borderTop: '1px dashed var(--line)' }}><span>👤 {userName(s, uid)} <span className="mut">· {r.n} ta</span></span><b>{money(r.sum)}</b></div>)}
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ padding: 6, overflowX: 'auto' }}>
        <table>
          <thead><tr><th>#</th><th>Vaqt</th><th>Filial</th><th>Sotuvchi</th><th>Nima sotildi</th><th>To'lov</th><th>Summa</th><th>Narx farqi</th><th /></tr></thead>
          <tbody>
            {list.map((x) => (
              <>
                <tr key={x.id} onClick={() => setOpen(open === x.id ? null : x.id)} style={{ cursor: 'pointer' }}>
                  <td>{x.no}</td><td>{fmtDate(x.date)}</td>
                  <td><span className="tag gold">{branchName(s, x.branchId)}</span></td>
                  <td><b>{userName(s, x.userId)}</b></td>
                  <td className="mut sm">{x.items.map(itemText).join(', ')}</td>
                  <td><span className={'tag' + (x.pay === 'nasiya' ? ' r' : ' g')}>{PAY[x.pay]}</span></td>
                  <td className="gold"><b>{money(x.total)}</b></td>
                  <td className="sm">{x.extra > 0 && <span className="tag g">+{money(x.extra)}</span>} {x.cheap < 0 && <span className="tag r">−{money(-x.cheap)}</span>} {x.discount > 0 && <span className="tag r">🏷️ −{money(x.discount)}</span>} {x.below > 0 && <span className="tag r">⚠️ arzon −{money(x.below)}</span>}{!x.extra && !x.cheap && !x.discount && !x.below && <span className="mut">—</span>}</td>
                  <td>{!own && <button className="btn sm red" onClick={(e) => { e.stopPropagation(); cancel(x) }}>Bekor</button>}</td>
                </tr>
                {open === x.id && <tr key={x.id + 'd'}><td colSpan="9" className="mut sm">Mijoz: {s.customers.find((c) => c.id === x.customerId)?.name || '—'} · {x.items.map((i) => `${itemText(i)} (${i.listPrice != null && i.listPrice !== i.price ? `${money(i.listPrice)} edi → ${money(i.price)}` : money(i.price)})`).join(' · ')}</td></tr>}
              </>
            ))}
            {!list.length && <tr><td colSpan="9" className="mut">Savdo topilmadi</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
