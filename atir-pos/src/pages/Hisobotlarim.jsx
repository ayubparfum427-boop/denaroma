import { useState } from 'react'
import { useStore, money, fmtDate, uzLong } from '../store.js'
import { commOf, commRate } from '../reports.js'
import { Columns, Donut, CountUp } from '../charts.jsx'

const DAY = 864e5
const PAY = { naqd: 'Naqd', qr: 'QR', karta: 'Karta', nasiya: 'Nasiya' }
const small = (i) => `${i.name} ${i.kind === 'flakon' ? i.qty + ' flakon' : i.ml + ' ml'}`

export default function Hisobotlarim({ user }) {
  const s = useStore()
  const [per, setPer] = useState('hafta')
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const from = per === 'bugun' ? t0.getTime() : per === 'hafta' ? t0.getTime() - 6 * DAY : per === 'oy' ? new Date(t0.getFullYear(), t0.getMonth(), 1).getTime() : 0
  const mine = s.sales.filter((x) => x.userId === user.id && x.items?.length && x.date >= from).sort((a, b) => b.date - a.date)

  const total = mine.reduce((a, x) => a + x.total, 0)
  const disc = mine.reduce((a, x) => a + (x.discount || 0), 0)
  const rows = [] // narx farqi qatorlari
  mine.forEach((x) => x.items.forEach((i) => { const d = i.price - (i.listPrice ?? i.price); if (d !== 0) rows.push({ x, i, d }) }))
  const extra = rows.filter((r) => r.d > 0).reduce((a, r) => a + r.d, 0)
  const belowTotal = mine.reduce((a, x) => a + (x.below || 0), 0)
  const belowRows = []
  mine.forEach((x) => x.items.forEach((i) => { if (i.below > 0) belowRows.push({ x, i }) }))
  const cheap = rows.filter((r) => r.d < 0).reduce((a, r) => a + r.d, 0)
  const discSales = mine.filter((x) => x.discount > 0)
  const profit = mine.reduce((a, x) => a + x.total - x.items.reduce((b, i) => b + (i.cost || 0), 0), 0)

  const days = Array.from({ length: 7 }, (_, k) => {
    const d = t0.getTime() - (6 - k) * DAY
    return { d, label: new Date(d).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }), v: mine.filter((x) => x.date >= d && x.date < d + DAY).reduce((a, x) => a + (x.extra || 0), 0) }
  })
  const pays = Object.entries(PAY).map(([k, l]) => ({ label: l, value: mine.filter((x) => x.pay === k).reduce((a, x) => a + x.total, 0) })).filter((x) => x.value)

  return (
    <div className="f" style={{ gap: 16 }}>
      <div className="tabs">{[['bugun', 'Bugun'], ['hafta', '7 kun'], ['oy', 'Shu oy'], ['hammasi', 'Hammasi']].map(([k, l]) => <button key={k} className={'tab' + (per === k ? ' on' : '')} onClick={() => setPer(k)}>{l}</button>)}</div>

      <div className="grid g4">
        {commRate(s, user) > 0 && <div className="card tilt"><div className="mut sm">🎁 Mening haqim ({commRate(s, user)}%)</div><div className="big green"><CountUp value={commOf(s, user, total)} /> <span className="sm">so'm</span></div><div className="mut sm">savdo jamidan</div></div>}
        <div className="card tilt"><div className="mut sm">Savdo summasi</div><div className="big gold"><CountUp value={total} /> <span className="sm">so'm</span></div><div className="mut sm">{mine.length} ta chek</div></div>
        <div className="card tilt"><div className="mut sm">📈 Qimmat sotilgan (ortiqcha)</div><div className="big green">+<CountUp value={extra} /> <span className="sm">so'm</span></div></div>
        <div className="card tilt"><div className="mut sm">⚠️ Chegaradan arzon sotilgan</div><div className="big red">{belowTotal > 0 ? '−' : ''}<CountUp value={belowTotal} /> <span className="sm">so'm</span></div><div className="mut sm">{belowRows.length} ta atirda · tizim narxidan arzon: −{money(-cheap)}</div></div>
        <div className="card tilt"><div className="mut sm">🏷️ Berilgan chegirma</div><div className="big red">{disc > 0 ? '−' : ''}<CountUp value={disc} /> <span className="sm">so'm</span></div><div className="mut sm">{discSales.length} ta chekda</div></div>
      </div>

      <div className="grid g2">
        <div className="card"><h3 style={{ marginBottom: 8 }}>Qimmat sotilgan summa (7 kun)</h3><Columns data={days} /></div>
        <div className="card"><h3 style={{ marginBottom: 12 }}>To'lov turlari</h3>{pays.length ? <Donut items={pays} /> : <div className="mut sm">Hali sotuv yo'q</div>}</div>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <h3 style={{ marginBottom: 4 }}>⚠️ Arzon sotilgan atirlar</h3>
        <p className="mut sm" style={{ margin: '0 0 8px' }}>Rahbar belgilagan eng arzon narxdan (chegaradan) past narxda sotilganlar. Chegirma ham hisobga olinadi.</p>
        <table><thead><tr><th>#</th><th>Vaqt</th><th>Atir</th><th>Chegara (eng arzon)</th><th>Sotilgan narx</th><th>Farq</th></tr></thead><tbody>
          {belowRows.map((r, k) => <tr key={k}><td>{r.x.no}</td><td>{fmtDate(r.x.date)}</td><td className="sm">{small(r.i)}</td><td>{money(r.i.minPrice)}</td><td><b>{money(Math.round(r.i.price - (r.x.discount && r.x.subtotal ? r.i.price * r.x.discount / r.x.subtotal : 0)))}</b></td><td><span className="tag r">−{money(r.i.below)}</span></td></tr>)}
          {!belowRows.length && <tr><td colSpan="6" className="mut">Chegaradan arzon sotuv yo'q 👍</td></tr>}
        </tbody></table>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <h3 style={{ marginBottom: 4 }}>💹 Narx farqlari</h3>
        <p className="mut sm" style={{ margin: '0 0 8px' }}>Belgilangan narxdan boshqacha narxda sotilgan atirlar: atir narxi muncha edi, siz munchaga sotdingiz, farq muncha.</p>
        <table><thead><tr><th>#</th><th>Vaqt</th><th>Atir</th><th>Belgilangan narx</th><th>Sotilgan narx</th><th>Farq</th></tr></thead><tbody>
          {rows.map((r, k) => (
            <tr key={k}><td>{r.x.no}</td><td>{fmtDate(r.x.date)}</td><td className="sm">{small(r.i)}</td><td>{money(r.i.listPrice)}</td><td><b>{money(r.i.price)}</b></td>
              <td><span className={'tag ' + (r.d > 0 ? 'g' : 'r')}>{r.d > 0 ? '+' : '−'}{money(Math.abs(r.d))}</span></td></tr>
          ))}
          {!rows.length && <tr><td colSpan="6" className="mut">Bu davrda narx farqi bilan sotuv yo'q</td></tr>}
        </tbody></table>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <h3 style={{ marginBottom: 8 }}>🏷️ Chegirmali cheklar</h3>
        <table><thead><tr><th>#</th><th>Vaqt</th><th>Nima sotildi</th><th>Chek summasi</th><th>Chegirma</th><th>Jami</th></tr></thead><tbody>
          {discSales.map((x) => <tr key={x.id}><td>{x.no}</td><td>{fmtDate(x.date)}</td><td className="mut sm">{x.items.map(small).join(', ')}</td><td>{money(x.subtotal)}</td><td className="red">−{money(x.discount)}</td><td><b>{money(x.total)}</b></td></tr>)}
          {!discSales.length && <tr><td colSpan="6" className="mut">Chegirmali chek yo'q</td></tr>}
        </tbody></table>
      </div>

      <div className="card sm mut">Taxminiy foyda (tannarxdan keyin): <b className="gold">{money(profit)}</b> · {uzLong(Date.now())}</div>
    </div>
  )
}
