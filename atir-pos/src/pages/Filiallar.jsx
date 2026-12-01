import { useState } from 'react'
import { hasGeo } from '../geo.js'
import { useStore, update, uid, money, valueOf } from '../store.js'

function Form({ init, onClose }) {
  const [f, setF] = useState(init)
  const set = (k, v) => setF({ ...f, [k]: v })
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3 style={{ marginBottom: 12 }}>{f.id ? 'Filialni tahrirlash' : "Yangi filial"}</h3>
      <div className="f">
        <div><label>Nomi</label><input value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
        <div><label>Manzil</label><input value={f.address} onChange={(e) => set('address', e.target.value)} /></div>
        <div><label>Telefon</label><input value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
        <div><label>Filial mudiri</label><input value={f.manager} onChange={(e) => set('manager', e.target.value)} /></div>
        <div className="card f" style={{ padding: 12, background: 'var(--track)' }}>
          <b>📍 Do'kon joylashuvi (davomatni tekshirish uchun)</b>
          <div className="mut sm">Do'konda turib tugmani bosing. Xodim "Ishga keldim" bosganda uning joylashuvi shu nuqta bilan solishtiriladi.</div>
          <div><button className="btn sm gold" type="button" onClick={() => { if (!navigator.geolocation) return alert('Brauzer joylashuvni qo\'llamaydi'); navigator.geolocation.getCurrentPosition((p) => setF((x) => ({ ...x, lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), radius: x.radius || 100 })), () => alert('Joylashuvga ruxsat bering'), { enableHighAccuracy: true, timeout: 10000 }) }}>📍 Hozirgi joylashuvni do'kon deb belgilash</button></div>
          <div className="row"><div style={{ flex: 1 }}><label>Kenglik (lat)</label><input type="number" step="any" value={f.lat ?? ''} onChange={(e) => set('lat', e.target.value === '' ? null : +e.target.value)} /></div>
            <div style={{ flex: 1 }}><label>Uzunlik (lng)</label><input type="number" step="any" value={f.lng ?? ''} onChange={(e) => set('lng', e.target.value === '' ? null : +e.target.value)} /></div>
            <div style={{ flex: 1 }}><label>Radius (m)</label><input type="number" value={f.radius ?? 100} onChange={(e) => set('radius', +e.target.value)} /></div></div>
        </div>
        <button className="btn gold" onClick={() => {
          if (!f.name.trim()) return alert('Nomini kiriting')
          update((d) => { if (f.id) Object.assign(d.branches.find((b) => b.id === f.id), f); else d.branches.push({ ...f, id: uid() }) })
          onClose()
        }}>Saqlash</button>
      </div>
    </div></div>
  )
}

export default function Filiallar() {
  const s = useStore()
  const [form, setForm] = useState(null)
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  return (
    <div className="f" style={{ gap: 18 }}>
      <div className="row between wrap">
        <p className="mut sm" style={{ margin: 0 }}>Kamida 5 ta filial saqlanadi. Qo'shimcha filial qo'shish mumkin.</p>
        <button className="btn gold" onClick={() => setForm({ name: '', address: '', phone: '', manager: '' })}>＋ Filial</button>
      </div>
      <div className="grid g2">
        {s.branches.map((b, i) => {
          const sales = s.sales.filter((x) => x.branchId === b.id && x.items?.length && x.date >= t0.getTime())
          const staff = s.users.filter((u) => u.branchId === b.id && u.role !== 'rahbar')
          const working = s.shifts.filter((x) => !x.end && x.branchId === b.id).length
          const stockVal = s.products.reduce((a, p) => a + valueOf(p, b.id), 0)
          return (
            <div className="card tilt" key={b.id}>
              <div className="row between"><h3>🏬 {b.name}</h3><span className="tag gold">#{i + 1}</span></div>
              <div className="mut sm" style={{ margin: '6px 0 12px' }}>{b.address || 'Manzil kiritilmagan'}{b.phone ? ' · ' + b.phone : ''}{b.manager ? ' · Mudir: ' + b.manager : ''}<br />{hasGeo(b) ? <span className="green">📍 Joylashuv belgilangan ({b.radius || 100} m)</span> : <span className="red">📍 Joylashuv kiritilmagan</span>}</div>
              <div className="row between sm"><span>Bugungi savdo</span><b className="gold">{money(sales.reduce((a, x) => a + x.total, 0))}</b></div>
              <div className="row between sm"><span>Xodimlar</span><b>{staff.length} ta ({working} ishda)</b></div>
              <div className="row between sm"><span>Ombor (tannarx)</span><b>{money(stockVal)}</b></div>
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn sm" onClick={() => setForm(b)}>✎ Tahrirlash</button>
                {s.branches.length > 5 && <button className="btn sm red" onClick={() => confirm("Filial o'chirilsinmi?") && update((d) => { d.branches = d.branches.filter((x) => x.id !== b.id) })}>🗑</button>}
              </div>
            </div>
          )
        })}
      </div>
      {form && <Form init={form} onClose={() => setForm(null)} />}
    </div>
  )
}
