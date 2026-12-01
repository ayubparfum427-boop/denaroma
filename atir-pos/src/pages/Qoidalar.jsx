import { useState } from 'react'
import { useStore, update, uid } from '../store.js'

function Form({ init, onClose }) {
  const [f, setF] = useState(init)
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3 style={{ marginBottom: 12 }}>{f.id ? 'Qoidani tahrirlash' : 'Yangi qoida'}</h3>
      <div className="f">
        <div><label>Sarlavha</label><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div><label>Matn</label><textarea rows="7" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></div>
        <button className="btn gold" onClick={() => {
          if (!f.title.trim()) return alert('Sarlavhani kiriting')
          update((d) => { if (f.id) Object.assign(d.rules.find((r) => r.id === f.id), { title: f.title, text: f.text, updatedAt: Date.now() }); else d.rules.push({ ...f, id: uid(), updatedAt: Date.now() }) })
          onClose()
        }}>Saqlash</button>
      </div>
    </div></div>
  )
}

export default function Qoidalar({ user }) {
  const s = useStore()
  const boss = user.role === 'rahbar'
  const [form, setForm] = useState(null)
  return (
    <div className="f" style={{ gap: 16 }}>
      {boss && <div className="row between"><p className="mut sm" style={{ margin: 0 }}>Kompaniyaning ichki qoidalari. Xodimlar faqat o'qiy oladi.</p><button className="btn gold" onClick={() => setForm({ title: '', text: '' })}>＋ Qoida</button></div>}
      {s.rules.map((r, i) => (
        <div className="card" key={r.id}>
          <div className="row between"><h3 className="serif"><span className="gold">{i + 1}.</span> {r.title}</h3>
            {boss && <span className="row"><button className="btn sm" onClick={() => setForm(r)}>✎</button><button className="btn sm red" onClick={() => confirm("O'chirilsinmi?") && update((d) => { d.rules = d.rules.filter((x) => x.id !== r.id) })}>🗑</button></span>}
          </div>
          <p style={{ whiteSpace: 'pre-wrap', margin: '10px 0 0', lineHeight: 1.6 }} className="mut">{r.text}</p>
        </div>
      ))}
      {!s.rules.length && <div className="card mut">Hali qoidalar yozilmagan{boss ? ". \"＋ Qoida\" tugmasi bilan qo'shing." : '.'}</div>}
      {form && <Form init={form} onClose={() => setForm(null)} />}
    </div>
  )
}
