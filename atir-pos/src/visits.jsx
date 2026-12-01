import { useStore, update } from './store.js'
import { visitKey } from './reports.js'

export function VisitCounter({ user }) {
  const s = useStore()
  const k = visitKey(user.id)
  const v = s.visits?.[k] || 0
  const n = s.sales.filter((x) => x.userId === user.id && x.items?.length && x.date >= new Date().setHours(0, 0, 0, 0)).length
  const bump = (dl) => update((d) => { d.visits ||= {}; d.visits[k] = Math.max(0, (d.visits[k] || 0) + dl) })
  return (
    <div className="card" style={{ padding: '12px 16px' }}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <div><b>👥 Do'konga kelgan mijozlar (bugun)</b><div className="mut sm">Xarid qildi: {n} ta{v > 0 ? ` · ${Math.min(100, Math.round((n / v) * 100))}%` : ''}</div></div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm" onClick={() => bump(-1)} disabled={!v}>−</button>
          <b style={{ minWidth: 34, textAlign: 'center', fontSize: 20 }}>{v}</b>
          <button className="btn gold sm" onClick={() => bump(1)}>＋ Keldi</button>
        </div>
      </div>
    </div>
  )
}
