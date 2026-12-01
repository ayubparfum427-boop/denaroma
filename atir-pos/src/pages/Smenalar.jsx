import { useState } from 'react'
import { useStore, update, uid, money, fmtDate, hoursOf, fmtH, branchName, userName } from '../store.js'

const toLocal = (t) => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16) }
const today = () => new Date().toISOString().slice(0, 10)

function PlanForm({ onClose }) {
  const s = useStore()
  const staff = s.users.filter((u) => u.role !== 'rahbar')
  const [f, setF] = useState({ userId: staff[0]?.id || '', date: today(), from: '09:00', to: '18:00' })
  const set = (k, v) => setF({ ...f, [k]: v })
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3 style={{ marginBottom: 12 }}>Smena belgilash</h3>
      <div className="f">
        <div><label>Xodim</label><select value={f.userId} onChange={(e) => set('userId', e.target.value)}>{staff.map((u) => <option key={u.id} value={u.id}>{u.name} ({branchName(s, u.branchId)})</option>)}</select></div>
        <div><label>Sana</label><input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></div>
        <div className="row"><div style={{ flex: 1 }}><label>Dan</label><input type="time" value={f.from} onChange={(e) => set('from', e.target.value)} /></div><div style={{ flex: 1 }}><label>Gacha</label><input type="time" value={f.to} onChange={(e) => set('to', e.target.value)} /></div></div>
        <button className="btn gold" onClick={() => { if (!f.userId) return; update((d) => d.plan.push({ id: uid(), ...f, branchId: d.users.find((u) => u.id === f.userId)?.branchId })); onClose() }}>Saqlash</button>
      </div>
    </div></div>
  )
}

function Correction({ shift, onClose, user }) {
  const [a, setA] = useState(toLocal(shift.start)); const [b, setB] = useState(toLocal(shift.end))
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3>Vaqtni tuzatish so'rovi</h3>
      <div className="f" style={{ marginTop: 12 }}>
        <div><label>Boshlanish</label><input type="datetime-local" value={a} onChange={(e) => setA(e.target.value)} /></div>
        <div><label>Tugash</label><input type="datetime-local" value={b} onChange={(e) => setB(e.target.value)} /></div>
        <button className="btn gold" onClick={() => { update((d) => d.corrections.push({ id: uid(), shiftId: shift.id, userId: user.id, newStart: new Date(a).getTime(), newEnd: new Date(b).getTime(), status: 'kutilmoqda' })); onClose() }}>Rahbarga yuborish</button>
      </div>
    </div></div>
  )
}

export default function Smenalar({ user }) {
  const s = useStore()
  const boss = user.role === 'rahbar'
  const [form, setForm] = useState(false)
  const [corr, setCorr] = useState(null)
  const [br, setBr] = useState('')
  const plan = s.plan.filter((p) => p.date >= today() && (boss ? !br || p.branchId === br : p.userId === user.id)).sort((a, b) => (a.date + a.from).localeCompare(b.date + b.from))
  const worked = s.shifts.filter((x) => x.end && (boss ? !br || x.branchId === br : x.userId === user.id)).sort((a, b) => b.start - a.start).slice(0, 30)
  return (
    <div className="f" style={{ gap: 18 }}>
      <div className="row between wrap">
        {boss ? <select style={{ width: 200 }} value={br} onChange={(e) => setBr(e.target.value)}><option value="">Barcha filial</option>{s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select> : <span />}
        {boss && <button className="btn gold" onClick={() => setForm(true)}>＋ Smena belgilash</button>}
      </div>
      <div className="card"><h3 style={{ marginBottom: 8 }}>Rejalashtirilgan smenalar</h3>
        {plan.map((p) => (
          <div className="item" key={p.id}>
            <div><b>{p.date}</b> · {p.from} – {p.to}<div className="mut sm">{boss && <>👤 {userName(s, p.userId)} · </>}🏬 {branchName(s, p.branchId)}</div></div>
            {boss && <button className="btn sm red" onClick={() => update((d) => { d.plan = d.plan.filter((x) => x.id !== p.id) })}>🗑</button>}
          </div>
        ))}
        {!plan.length && <div className="mut sm">Rejalashtirilgan smena yo'q</div>}
      </div>
      <div className="card" style={{ overflowX: 'auto' }}><h3 style={{ marginBottom: 6 }}>Ishlangan smenalar</h3>
        <table><thead><tr>{boss && <th>Xodim</th>}<th>Boshlandi</th><th>Tugadi</th><th>Soat</th><th>Qo'shimcha</th><th>Maosh</th>{boss && <th>Joylashuv</th>}{!boss && <th />}</tr></thead><tbody>
          {worked.map((x) => {
            const pend = s.corrections.find((c) => c.shiftId === x.id && c.status === 'kutilmoqda')
            return <tr key={x.id}>{boss && <td>{userName(s, x.userId)}</td>}<td>{fmtDate(x.start)}</td><td>{fmtDate(x.end)}</td><td>{fmtH(hoursOf(x))}</td><td className="sm">{x.otH > 0 ? <span className="tag g">+{fmtH(x.otH)} · {money(x.otPay)}</span> : hoursOf(x) > (+s.settings.shiftNormalH || 10) ? <span className="tag r">tasdiqlanmagan</span> : '—'}</td><td className="gold">{money(x.pay)}</td>{boss && <td className="sm">{x.geo ? <span className={'tag ' + (x.geo.status === 'ok' ? 'g' : x.geo.status === 'nostore' ? '' : 'r')}>{x.geo.status === 'ok' ? '✅ do\'konda ' + x.geo.dist + ' m' : x.geo.status === 'far' ? '⚠️ ' + x.geo.dist + ' m uzoqda' : x.geo.status === 'noloc' ? '⚠️ joy yo\'q' : '—'}</span> : '—'}</td>}
              {!boss && <td>{pend ? <span className="tag r">kutilmoqda</span> : <button className="btn sm" onClick={() => setCorr(x)}>Xato?</button>}</td>}</tr>
          })}
          {!worked.length && <tr><td colSpan="8" className="mut">Hali smena yo'q</td></tr>}
        </tbody></table>
      </div>
      {form && <PlanForm onClose={() => setForm(false)} />}
      {corr && <Correction shift={corr} user={user} onClose={() => setCorr(null)} />}
    </div>
  )
}
