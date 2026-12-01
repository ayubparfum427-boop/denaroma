import { useStore, money, fmtDate, branchName } from '../store.js'
import { AreaChart, Donut, CountUp, Spark } from '../charts.jsx'

const DAY = 864e5
export default function MeningSavdo({ user }) {
  const s = useStore()
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const mine = s.sales.filter((x) => x.userId === user.id && x.items?.length)
  const days = Array.from({ length: 14 }, (_, i) => { const d = t0.getTime() - (13 - i) * DAY; return { d, label: new Date(d).toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit' }), v: mine.filter((x) => x.date >= d && x.date < d + DAY).reduce((a, x) => a + x.total, 0) } })
  const today = days[13].v
  const week = days.slice(7).reduce((a, d) => a + d.v, 0)
  const month = mine.filter((x) => x.date >= new Date(t0.getFullYear(), t0.getMonth(), 1).getTime()).reduce((a, x) => a + x.total, 0)
  const PAY = { naqd: 'Naqd', qr: 'QR', karta: 'Karta', nasiya: 'Nasiya' }
  const pays = Object.entries(PAY).map(([k, l]) => ({ label: l, value: mine.filter((x) => x.pay === k).reduce((a, x) => a + x.total, 0) })).filter((x) => x.value)
  return (
    <div className="f" style={{ gap: 16 }}>
      <div className="grid g4">
        <div className="card tilt"><div className="mut sm">Bugun</div><div className="big gold"><CountUp value={today} /> <span className="sm">so'm</span></div><Spark data={days.map((d) => d.v)} /></div>
        <div className="card tilt"><div className="mut sm">7 kun</div><div className="big"><CountUp value={week} /> <span className="sm">so'm</span></div></div>
        <div className="card tilt"><div className="mut sm">Shu oy</div><div className="big green"><CountUp value={month} /> <span className="sm">so'm</span></div></div>
      </div>
      <div className="grid g2">
        <div className="card"><h3 style={{ marginBottom: 8 }}>Oxirgi 14 kun</h3><AreaChart data={days} /></div>
        <div className="card"><h3 style={{ marginBottom: 12 }}>To'lov turlari</h3>{pays.length ? <Donut items={pays} /> : <div className="mut sm">Hali sotuv yo'q</div>}</div>
      </div>
      <div className="card" style={{ overflowX: 'auto' }}><h3 style={{ marginBottom: 6 }}>Oxirgi sotuvlarim</h3>
        <table><thead><tr><th>#</th><th>Vaqt</th><th>Nima sotildi</th><th>To'lov</th><th>Summa</th></tr></thead><tbody>
          {[...mine].sort((a, b) => b.date - a.date).slice(0, 15).map((x) => <tr key={x.id}><td>{x.no}</td><td>{fmtDate(x.date)}</td><td className="mut sm">{x.items.map((i) => `${i.name} ${i.kind === 'flakon' ? i.qty + ' flakon' : i.ml + ' ml'}`).join(', ')}</td><td>{PAY[x.pay]}</td><td className="gold"><b>{money(x.total)}</b></td></tr>)}
          {!mine.length && <tr><td colSpan="5" className="mut">Hali sotuv yo'q</td></tr>}
        </tbody></table>
      </div>
    </div>
  )
}
