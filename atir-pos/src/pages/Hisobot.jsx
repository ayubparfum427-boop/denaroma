import { useState } from 'react'
import { useStore, update, uid, money, UZ_DAYS } from '../store.js'
import { AreaChart, Donut, Bars, Columns, CountUp, PALETTE } from '../charts.jsx'

const DAY = 864e5
const PAY_L = { naqd: 'Naqd', qr: 'QR', karta: 'Karta', nasiya: 'Nasiya' }

export default function Hisobot() {
  const s = useStore()
  const [per, setPer] = useState('hafta')
  const [br, setBr] = useState('')
  const [np, setNp] = useState({ name: '', amount: '' })
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const from = per === 'bugun' ? t0.getTime() : per === 'hafta' ? t0.getTime() - 6 * DAY : new Date(t0.getFullYear(), t0.getMonth(), 1).getTime()
  const inBr = (x) => !br || x.branchId === br
  const sales = s.sales.filter((x) => x.date >= from && x.items?.length && inBr(x))
  const revenue = sales.reduce((a, x) => a + x.total, 0)
  const cost = sales.reduce((a, x) => a + x.items.reduce((b, i) => b + i.cost, 0), 0)
  const debtIn = s.sales.filter((x) => x.date >= from && x.debtPaid).reduce((a, x) => a + x.debtPaid, 0)
  const wages = s.shifts.filter((x) => x.end && x.start >= from && inBr(x)).reduce((a, x) => a + (x.pay || 0), 0)

  // vaqt qatori
  let series
  if (per === 'bugun') {
    series = Array.from({ length: 15 }, (_, i) => { const h = 8 + i, a = t0.getTime() + h * 36e5; return { label: h + ':00', v: sales.filter((x) => x.date >= a && x.date < a + 36e5).reduce((q, x) => q + x.total, 0) } })
  } else {
    const n = Math.round((t0.getTime() - from) / DAY) + 1
    series = Array.from({ length: n }, (_, i) => { const d = from + i * DAY; return { label: new Date(d).toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit' }), v: sales.filter((x) => x.date >= d && x.date < d + DAY).reduce((q, x) => q + x.total, 0) } })
  }
  const weekCols = Array.from({ length: 7 }, (_, i) => { const d = t0.getTime() - (6 - i) * DAY; return { label: UZ_DAYS[new Date(d).getDay()], v: s.sales.filter((x) => x.items?.length && inBr(x) && x.date >= d && x.date < d + DAY).reduce((a, x) => a + x.total, 0) } })

  const pays = Object.entries(PAY_L).map(([k, l]) => ({ label: l, value: sales.filter((x) => x.pay === k).reduce((a, x) => a + x.total, 0) })).filter((x) => x.value)
  const kindsDef = [['Moyli razliv', (i) => i.cat === 'moyli'], ['Dubai butun flakon', (i) => i.cat === 'dubai' && i.kind === 'flakon'], ['Dubai razliv', (i) => i.cat === 'dubai' && i.kind === 'razliv'], ['Eski yozuvlar', (i) => !i.cat]]
  const kinds = kindsDef.map(([l, f], k) => { const it = sales.flatMap((x) => x.items).filter(f); return { label: l, value: it.reduce((a, i) => a + i.price, 0), profit: it.reduce((a, i) => a + i.price - i.cost, 0), color: PALETTE[k] } }).filter((x) => x.value)
  const branchBars = s.branches.map((b, i) => ({ label: b.name, value: s.sales.filter((x) => x.items?.length && x.date >= from && x.branchId === b.id).reduce((a, x) => a + x.total, 0), color: PALETTE[i % PALETTE.length] })).filter((x) => x.value)
  const top = {}
  sales.forEach((x) => x.items.forEach((i) => { top[i.name] = (top[i.name] || 0) + i.price }))
  const topBars = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, value]) => ({ label, value }))
  const sellerBars = s.users.map((u) => ({ label: u.name, value: sales.filter((x) => x.userId === u.id).reduce((a, x) => a + x.total, 0), sub: sales.filter((x) => x.userId === u.id).length + ' ta' })).filter((x) => x.value).sort((a, b) => b.value - a.value)

  const owedToUs = s.customers.filter((c) => c.debt > 0)
  const weOwe = s.payables
  const sumIn = owedToUs.reduce((a, c) => a + c.debt, 0)
  const sumOut = weOwe.reduce((a, p) => a + p.amount, 0)

  return (
    <div className="f" style={{ gap: 18 }}>
      <div className="row wrap">
        <div className="tabs">{['bugun', 'hafta', 'oy'].map((p) => <button key={p} className={'tab' + (per === p ? ' on' : '')} onClick={() => setPer(p)}>{p[0].toUpperCase() + p.slice(1)}</button>)}</div>
        <select style={{ width: 190 }} value={br} onChange={(e) => setBr(e.target.value)}><option value="">Barcha filial</option>{s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
      </div>

      <div className="grid g4">
        <div className="card tilt"><div className="mut sm">Savdo</div><div className="big gold"><CountUp value={revenue} /> <span className="sm">so'm</span></div><div className="mut sm">{sales.length} ta chek</div></div>
        <div className="card tilt"><div className="mut sm">Sof foyda (tannarxdan)</div><div className="big green"><CountUp value={revenue - cost} /> <span className="sm">so'm</span></div><div className="mut sm">marja {revenue ? Math.round(((revenue - cost) / revenue) * 100) : 0}%</div></div>
        <div className="card tilt"><div className="mut sm">Xodim maoshlari</div><div className="big"><CountUp value={wages} /> <span className="sm">so'm</span></div></div>
        <div className="card tilt"><div className="mut sm">Qarz to'lovlari</div><div className="big"><CountUp value={debtIn} /> <span className="sm">so'm</span></div></div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(440px,100%),1fr))' }}>
        <div className="card"><div className="row between"><h3>Savdo dinamikasi</h3><span className="tag gold">{per}</span></div><AreaChart data={series} /></div>
        <div className="card"><h3 style={{ marginBottom: 6 }}>Haftalik kunlar</h3><Columns data={weekCols} /></div>
        <div className="card"><h3 style={{ marginBottom: 12 }}>To'lov turlari</h3>{pays.length ? <Donut items={pays} sub="savdo" /> : <div className="mut sm">Hali sotuv yo'q</div>}</div>
        <div className="card"><h3 style={{ marginBottom: 12 }}>Kategoriya (alohida hisob)</h3>
          {kinds.length ? <><Donut items={kinds} sub="savdo" />
            <div style={{ marginTop: 12 }}>{kinds.map((k) => <div className="row between sm" key={k.label} style={{ padding: '4px 0', borderTop: '1px dashed var(--line)' }}><span>{k.label}</span><span className="green">foyda {money(k.profit)}</span></div>)}</div></> : <div className="mut sm">Hali sotuv yo'q</div>}
        </div>
        <div className="card"><h3 style={{ marginBottom: 12 }}>Filiallar solishtiruvi</h3><Bars items={branchBars} format={(v) => money(v)} /></div>
        <div className="card"><h3 style={{ marginBottom: 12 }}>Sotuvchilar</h3><Bars items={sellerBars} format={(v) => money(v)} /></div>
        <div className="card"><h3 style={{ marginBottom: 12 }}>Top atirlar</h3><Bars items={topBars} format={(v) => money(v)} /></div>
      </div>

      <div className="grid g2">
        <div className="card"><div className="row between"><h3>Bizga qarzdorlar</h3><b className="green">{money(sumIn)}</b></div>
          {owedToUs.map((c) => <div className="item" key={c.id}><span>{c.name} <span className="mut sm">{c.phone}</span></span><b className="red">{money(c.debt)}</b></div>)}
          {!owedToUs.length && <div className="mut sm" style={{ marginTop: 8 }}>Qarzdor yo'q</div>}
        </div>
        <div className="card"><div className="row between"><h3>Biz qarzdormiz</h3><b className="red">{money(sumOut)}</b></div>
          {weOwe.map((p) => <div className="item" key={p.id}><span>{p.name}</span><span className="row"><b>{money(p.amount)}</b><button className="btn sm red" onClick={() => update((d) => { d.payables = d.payables.filter((x) => x.id !== p.id) })}>✓ To'landi</button></span></div>)}
          <div className="row" style={{ marginTop: 12 }}>
            <input placeholder="Kimga (yetkazuvchi)" value={np.name} onChange={(e) => setNp({ ...np, name: e.target.value })} />
            <input type="number" placeholder="Summa" value={np.amount} onChange={(e) => setNp({ ...np, amount: e.target.value })} style={{ maxWidth: 120 }} />
            <button className="btn gold" onClick={() => { if (!np.name || !+np.amount) return; update((d) => d.payables.push({ id: uid(), name: np.name, amount: +np.amount })); setNp({ name: '', amount: '' }) }}>＋</button>
          </div>
        </div>
      </div>
    </div>
  )
}
