import { useState } from 'react'
import { useStore, update, uid, fmtDate, userName, branchName, tgBoss } from '../store.js'

const ST = ['yangi', 'jarayonda', 'bajarildi']
const COL = { yangi: 'gold', jarayonda: '', bajarildi: 'g' }

function Form({ onClose, user }) {
  const s = useStore()
  const staff = s.users.filter((u) => u.role !== 'rahbar')
  const [f, setF] = useState({ title: '', desc: '', userId: staff[0]?.id || '', due: '' })
  const set = (k, v) => setF({ ...f, [k]: v })
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3 style={{ marginBottom: 12 }}>Yangi vazifa</h3>
      <div className="f">
        <div><label>Vazifa</label><input value={f.title} onChange={(e) => set('title', e.target.value)} /></div>
        <div><label>Izoh</label><textarea rows="3" value={f.desc} onChange={(e) => set('desc', e.target.value)} /></div>
        <div className="row"><div style={{ flex: 1 }}><label>Kimga</label><select value={f.userId} onChange={(e) => set('userId', e.target.value)}>{staff.map((u) => <option key={u.id} value={u.id}>{u.name} ({branchName(s, u.branchId)})</option>)}</select></div>
          <div style={{ flex: 1 }}><label>Muddat</label><input type="date" value={f.due} onChange={(e) => set('due', e.target.value)} /></div></div>
        <button className="btn gold" onClick={() => {
          if (!f.title.trim() || !f.userId) return alert('Vazifa va xodimni tanlang')
          update((d) => d.tasks.push({ id: uid(), ...f, status: 'yangi', createdAt: Date.now() }))
          onClose()
        }}>Yuborish</button>
      </div>
    </div></div>
  )
}

export default function Vazifalar({ user }) {
  const s = useStore()
  const boss = user.role === 'rahbar'
  const [form, setForm] = useState(false)
  const [filter, setFilter] = useState('')
  const list = s.tasks.filter((t) => (boss ? !filter || t.userId === filter : t.userId === user.id)).sort((a, b) => ST.indexOf(a.status) - ST.indexOf(b.status) || b.createdAt - a.createdAt)

  const setStatus = (t, st) => {
    update((d) => { const x = d.tasks.find((z) => z.id === t.id); x.status = st; if (st === 'bajarildi') x.doneAt = Date.now() })
    if (st === 'bajarildi' && s.settings.notifyTask) tgBoss(s, `✅ ${user.name} vazifani bajardi:\n${t.title}`)
  }
  return (
    <div className="f" style={{ gap: 16 }}>
      {boss && (
        <div className="row between wrap">
          <select style={{ width: 210 }} value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">Barcha xodimlar</option>{s.users.filter((u) => u.role !== 'rahbar').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <button className="btn gold" onClick={() => setForm(true)}>＋ Vazifa berish</button>
        </div>
      )}
      <div className="grid g2">
        {list.map((t) => {
          const late = t.due && t.status !== 'bajarildi' && new Date(t.due).getTime() + 864e5 < Date.now()
          return (
            <div className="card tilt" key={t.id} style={{ opacity: t.status === 'bajarildi' ? .65 : 1 }}>
              <div className="row between"><b>{t.title}</b><span className={'tag ' + COL[t.status]}>{t.status}</span></div>
              {t.desc && <div className="mut sm" style={{ margin: '6px 0' }}>{t.desc}</div>}
              <div className="sm mut">{boss && <>👤 {userName(s, t.userId)} · </>}{t.due ? '📅 ' + t.due : 'Muddatsiz'} {late && <span className="red">· muddati o'tgan</span>}</div>
              <div className="row wrap" style={{ marginTop: 10 }}>
                {ST.map((x) => <button key={x} className={'btn sm' + (t.status === x ? ' gold' : '')} onClick={() => setStatus(t, x)}>{x}</button>)}
                {boss && <button className="btn sm red" onClick={() => update((d) => { d.tasks = d.tasks.filter((z) => z.id !== t.id) })}>🗑</button>}
              </div>
            </div>
          )
        })}
        {!list.length && <div className="card mut">Vazifa yo'q</div>}
      </div>
      {form && <Form user={user} onClose={() => setForm(false)} />}
    </div>
  )
}
