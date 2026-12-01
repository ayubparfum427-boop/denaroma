import { useStore, money, branchName, userName, valueOf, uzLong } from '../store.js'
import { AreaChart, Donut, Bars, Spark, CountUp, PALETTE } from '../charts.jsx'

import { Ico } from '../icons.jsx'
const TILES = [
  ['nazorat', '🛡️', 'Savdo nazorati', 'Barcha filial savdolari'],
  ['filiallar', '🏬', 'Filiallar', 'Kamida 5 ta filial'],
  ['xodimlar', '👥', 'Xodimlar', 'Maosh, PIN, filial'],
  ['huquqlar', '🔐', 'Huquqlar', 'Xodim ruxsatlari'],
  ['ombor', '📦', 'Ombor', 'Umumiy va filiallar'],
  ['xarajat', '💸', 'Xarajat va qarzlar', 'Filial xarajatlari, qarzlar'],
  ['hisobot', '📊', 'Hisobotlar', 'Savdo, foyda, qarzlar'],
  ['vazifalar', '✅', 'Vazifalar', 'Xodimlarga topshiriq'],
  ['qoidalar', '📜', 'Qoidalar', 'Ichki qoidalar'],
  ['smenalar', '🗓️', 'Smenalar', 'Ish jadvali'],
  ['telegram', '✈️', 'Telegram bot', 'Xabarnomalar'],
]
const DAY = 864e5

export default function Menyu({ go }) {
  const s = useStore()
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const real = s.sales.filter((x) => x.items?.length)
  const days = Array.from({ length: 14 }, (_, i) => { const d = t0.getTime() - (13 - i) * DAY; return { d, label: new Date(d).toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit' }), v: real.filter((x) => x.date >= d && x.date < d + DAY).reduce((a, x) => a + x.total, 0) } })
  const today = real.filter((x) => x.date >= t0.getTime())
  const sum = today.reduce((a, x) => a + x.total, 0)
  const profit = today.reduce((a, x) => a + x.total - x.items.reduce((b, i) => b + i.cost, 0), 0)
  const working = s.shifts.filter((x) => !x.end)
  const openTasks = s.tasks.filter((t) => t.status !== 'bajarildi').length
  const debt = s.customers.reduce((a, c) => a + c.debt, 0)
  const stock = s.products.reduce((a, p) => a + valueOf(p), 0)
  const week = real.filter((x) => x.date >= t0.getTime() - 6 * DAY)
  const branchDon = s.branches.map((b, i) => ({ label: b.name, value: week.filter((x) => x.branchId === b.id).reduce((a, x) => a + x.total, 0), color: PALETTE[i % PALETTE.length] })).filter((x) => x.value)
  const sellers = s.users.map((u) => ({ label: u.name, value: week.filter((x) => x.userId === u.id).reduce((a, x) => a + x.total, 0), sub: branchName(s, u.branchId) })).filter((x) => x.value).sort((a, b) => b.value - a.value).slice(0, 5)
  const spark = days.map((d) => d.v)

  return (
    <div className="f" style={{ gap: 18 }}>
      <div className="hero">
        <div>
          <div className="mut sm">Xush kelibsiz 👋</div>
          <h2 className="serif" style={{ fontSize: 26, margin: '2px 0 4px' }}>{s.settings.shop} boshqaruv paneli</h2>
          <div className="mut sm">{uzLong(Date.now())}</div>
        </div>
        <div className="orb" />
      </div>

      <div className="grid g4 stagger">
        <div className="card tilt kpi"><div className="mut sm">Bugungi savdo</div><div className="big gold"><CountUp value={sum} /> <span className="sm">so'm</span></div><div className="row between"><span className="mut sm">{today.length} ta chek</span><Spark data={spark} /></div></div>
        <div className="card tilt kpi"><div className="mut sm">Bugungi foyda</div><div className="big green"><CountUp value={profit} /> <span className="sm">so'm</span></div><div className="mut sm">tannarxdan keyin</div></div>
        <div className="card tilt kpi"><div className="mut sm">Hozir ishda</div><div className="big"><CountUp value={working.length} /></div><div className="mut sm">{working.map((w) => userName(s, w.userId)).join(', ') || '—'}</div></div>
        <div className="card tilt kpi"><div className="mut sm">Ochiq vazifalar</div><div className="big"><CountUp value={openTasks} /></div><div className="mut sm">Nasiya: {money(debt)}</div></div>
      </div>

      <div className="grid g2 stagger" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(420px,100%),1fr))' }}>
        <div className="card"><div className="row between"><h3>Savdo dinamikasi</h3><span className="tag gold">14 kun</span></div><AreaChart data={days} /></div>
        <div className="card"><div className="row between" style={{ marginBottom: 12 }}><h3>Filiallar ulushi</h3><span className="tag gold">7 kun</span></div>{branchDon.length ? <Donut items={branchDon} sub="jami savdo" /> : <div className="mut sm">Hali sotuv yo'q</div>}</div>
        <div className="card"><div className="row between" style={{ marginBottom: 12 }}><h3>Eng yaxshi sotuvchilar</h3><span className="tag gold">7 kun</span></div><Bars items={sellers} format={(v) => money(v)} /></div>
        <div className="card"><h3 style={{ marginBottom: 12 }}>Ombor qiymati</h3><div className="big gold"><CountUp value={stock} /> <span className="sm">so'm</span></div><div className="mut sm" style={{ marginBottom: 10 }}>tannarx bo'yicha, barcha filiallar</div>
          <Bars items={s.branches.map((b, i) => ({ label: b.name, value: s.products.reduce((a, p) => a + valueOf(p, b.id), 0), color: PALETTE[i % PALETTE.length] })).filter((x) => x.value)} format={(v) => money(v)} /></div>
      </div>

      <div className="grid g4 stagger">
        {TILES.map(([k, ic, t, d]) => (
          <button key={k} className="tile" onClick={() => go(k)}><Ico e={ic} size={26} /><b>{t}</b><span className="mut sm">{d}</span></button>
        ))}
      </div>
    </div>
  )
}
