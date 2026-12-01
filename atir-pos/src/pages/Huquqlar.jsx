import { useState } from 'react'
import { useStore, update, uid, branchName, PERM_GROUPS, ALL_PERMS, permsFrom } from '../store.js'

const same = (a = {}, b = {}) => ALL_PERMS.every((k) => !!a[k] === !!b[k])

function Xodimlar() {
  const s = useStore()
  const roles = s.settings.roles || []
  const staff = s.users.filter((u) => u.role !== 'rahbar')
  const [sel, setSel] = useState(staff[0]?.id)
  const [drafts, setDrafts] = useState({})
  const [saved, setSaved] = useState(false)
  const user = staff.find((u) => u.id === sel) || staff[0]
  if (!user) return <div className="card mut">Avval "Xodimlar" bo'limida xodim qo'shing.</div>
  const cur = drafts[user.id] || user.perms || {}
  const dirty = (u) => drafts[u.id] && (!same(drafts[u.id], u.perms) || (drafts[u.id].__role ?? u.roleId ?? '') !== (u.roleId ?? ''))
  const roleId = cur.__role ?? user.roleId ?? ''
  const role = roles.find((r) => r.id === roleId)
  const custom = role && !same(cur, role.perms)
  const pickRole = (id) => { const r = roles.find((x) => x.id === id); setDrafts({ ...drafts, [user.id]: r ? { ...r.perms, __role: id } : { ...cur, __role: '' } }) }
  const set = (k, v) => setDrafts({ ...drafts, [user.id]: { ...cur, [k]: v } })
  const setAll = (obj) => setDrafts({ ...drafts, [user.id]: { ...obj, __role: cur.__role ?? user.roleId ?? '' } })
  const count = ALL_PERMS.filter((k) => cur[k]).length

  const save = () => {
    update((d) => { { const { __role, ...pp } = cur; const x = d.users.find((u) => u.id === user.id); x.perms = pp; x.permsV = 4; if (__role !== undefined) x.roleId = __role } })
    const n = { ...drafts }; delete n[user.id]; setDrafts(n)
    setSaved(true); setTimeout(() => setSaved(false), 2200)
  }

  return (
    <div className="hq">
      <div className="card" style={{ padding: 10 }}>
        <div className="mut sm" style={{ padding: '6px 10px' }}>Xodimlar</div>
        {staff.map((u) => (
          <button key={u.id} className={'nav' + (u.id === user.id ? ' on' : '')} style={{ width: '100%', justifyContent: 'space-between' }} onClick={() => setSel(u.id)}>
            <span className="row" style={{ gap: 10 }}><span className="av">{u.name[0]}</span><span><div style={{ color: 'var(--txt)' }}>{u.name}</div><div className="sm mut">{roles.find((r) => r.id === u.roleId)?.name || 'Maxsus'} · {branchName(s, u.branchId)}</div></span></span>
            {dirty(u) && <span className="tag r">saqlanmagan</span>}
          </button>
        ))}
      </div>

      <div className="f" style={{ gap: 14 }}>
        <div className="card">
          <div className="row between wrap">
            <div><h3 className="serif">🔐 {user.name} huquqlari</h3><div className="mut sm">{count} / {ALL_PERMS.length} ta ruxsat yoqilgan</div></div>
            <div className="row wrap">
              <button className="btn sm" onClick={() => setAll(permsFrom(ALL_PERMS))}>Hammasini yoqish</button>
              <button className="btn sm" onClick={() => setAll(permsFrom([]))}>Hammasini o'chirish</button>
            </div>
          </div>
          <div className="row wrap" style={{ margin: '14px 0 8px', gap: 10 }}>
            <label style={{ margin: 0 }}>🎭 Lavozim (rol):</label>
            <select style={{ width: 230 }} value={roleId} onChange={(e) => pickRole(e.target.value)}><option value="">— Maxsus (rolsiz) —</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.icon} {r.name}</option>)}</select>
            {custom && <span className="tag gold">roldan farq qiladi</span>}
          </div>
          <div className="mut sm">Rol tanlansa, uning huquqlari yuklanadi. Keyin alohida yoqib-o'chirib, shu xodimga moslab saqlash mumkin.</div>
        </div>

        {PERM_GROUPS.map(([title, list]) => (
          <div className="card" key={title}>
            <h3 style={{ marginBottom: 6 }}>{title}</h3>
            {list.map(([k, label]) => (
              <label key={k} className="prow">
                <span>{label}</span>
                <span className={'sw' + (cur[k] ? ' on' : '')}><input type="checkbox" checked={!!cur[k]} onChange={(e) => set(k, e.target.checked)} /><i /></span>
              </label>
            ))}
          </div>
        ))}

        <div className="savebar">
          <span className="mut sm">{dirty(user) ? "O'zgarishlar hali saqlanmagan" : 'Hamma o\'zgarish saqlangan'}</span>
          <div className="row">
            <button className="btn" disabled={!dirty(user)} onClick={() => { const n = { ...drafts }; delete n[user.id]; setDrafts(n) }}>Bekor qilish</button>
            <button className="btn gold" disabled={!dirty(user)} onClick={save}>💾 Saqlash</button>
          </div>
        </div>
      </div>
      {saved && <div className="toast">✓ {user.name} huquqlari saqlandi</div>}
    </div>
  )
}


/* ---------- Rollar ---------- */
function Rollar() {
  const s = useStore()
  const roles = s.settings.roles || []
  const [sel, setSel] = useState(roles[0]?.id)
  const [draft, setDraft] = useState(null) // { name, icon, perms }
  const [apply, setApply] = useState(true)
  const [saved, setSaved] = useState(false)
  const role = roles.find((r) => r.id === sel) || roles[0]
  const cur = draft || (role && { name: role.name, icon: role.icon, perms: role.perms })
  const users = role ? s.users.filter((u) => u.role !== 'rahbar' && u.roleId === role.id) : []
  const dirty = !!draft && (draft.name !== role.name || draft.icon !== role.icon || !same(draft.perms, role.perms))
  const pick = (id) => { setSel(id); setDraft(null) }
  const add = () => { const id = uid(); update((d) => { d.settings.roles.push({ id, name: 'Yangi rol', icon: '🧑‍💼', perms: permsFrom(['kassa', 'qoidalar', 'smenalar']) }) }); pick(id) }
  const del = () => { if (!confirm(`"${role.name}" roli o'chirilsinmi? Xodimlar huquqlari o'zgarmaydi, ular "Maxsus" bo'lib qoladi.`)) return; update((d) => { d.settings.roles = d.settings.roles.filter((r) => r.id !== role.id); d.users.forEach((u) => { if (u.roleId === role.id) u.roleId = '' }) }); setSel(roles.find((r) => r.id !== role.id)?.id); setDraft(null) }
  const save = () => {
    update((d) => {
      const r = d.settings.roles.find((x) => x.id === role.id); r.name = cur.name.trim() || r.name; r.icon = cur.icon || r.icon; r.perms = { ...cur.perms }
      if (apply) d.users.forEach((u) => { if (u.role !== 'rahbar' && u.roleId === r.id) { u.perms = { ...cur.perms }; u.permsV = 4 } })
    })
    setDraft(null); setSaved(true); setTimeout(() => setSaved(false), 2200)
  }
  if (!role) return <div className="card"><button className="btn gold" onClick={add}>＋ Birinchi rolni yarating</button></div>
  const setP = (k, v) => setDraft({ ...cur, perms: { ...cur.perms, [k]: v } })
  const count = ALL_PERMS.filter((k) => cur.perms[k]).length
  return (
    <div className="hq">
      <div className="card" style={{ padding: 10 }}>
        <div className="row between" style={{ padding: '6px 10px' }}><span className="mut sm">Rollar</span><button className="btn sm gold" onClick={add}>＋ Yangi</button></div>
        {roles.map((r) => (
          <button key={r.id} className={'nav' + (r.id === role.id ? ' on' : '')} style={{ width: '100%' }} onClick={() => pick(r.id)}>
            <span className="row" style={{ gap: 10 }}><span className="av">{r.icon}</span><span><div style={{ color: 'var(--txt)', textAlign: 'left' }}>{r.name}</div><div className="sm mut" style={{ textAlign: 'left' }}>{s.users.filter((u) => u.roleId === r.id).length} ta xodim</div></span></span>
          </button>
        ))}
      </div>
      <div className="f" style={{ gap: 14 }}>
        <div className="card f">
          <div className="row" style={{ gap: 10 }}>
            <div style={{ width: 80 }}><label>Belgi</label><input value={cur.icon} maxLength="2" onChange={(e) => setDraft({ ...cur, icon: e.target.value })} /></div>
            <div style={{ flex: 1 }}><label>Rol nomi</label><input value={cur.name} onChange={(e) => setDraft({ ...cur, name: e.target.value })} /></div>
          </div>
          <div className="row between wrap"><span className="mut sm">{count} / {ALL_PERMS.length} ta ruxsat · bu rolda {users.length} ta xodim{users.length ? ': ' + users.map((u) => u.name).join(', ') : ''}</span>
            <div className="row wrap"><button className="btn sm" onClick={() => setDraft({ ...cur, perms: permsFrom(ALL_PERMS) })}>Hammasini yoqish</button><button className="btn sm" onClick={() => setDraft({ ...cur, perms: permsFrom([]) })}>Hammasini o'chirish</button></div></div>
        </div>
        {PERM_GROUPS.map(([title, list]) => (
          <div className="card" key={title}>
            <h3 style={{ marginBottom: 6 }}>{title}</h3>
            {list.map(([k, label]) => (
              <label key={k} className="prow"><span>{label}</span><span className={'sw' + (cur.perms[k] ? ' on' : '')}><input type="checkbox" checked={!!cur.perms[k]} onChange={(e) => setP(k, e.target.checked)} /><i /></span></label>
            ))}
          </div>
        ))}
        <div className="savebar">
          <label className="row" style={{ gap: 8, margin: 0 }}><input type="checkbox" style={{ width: 18 }} checked={apply} onChange={(e) => setApply(e.target.checked)} /><span className="sm">Shu roldagi {users.length} ta xodimga ham qo'llash</span></label>
          <div className="row"><button className="btn red" onClick={del}>🗑 O'chirish</button><button className="btn" disabled={!dirty} onClick={() => setDraft(null)}>Bekor</button><button className="btn gold" disabled={!dirty} onClick={save}>💾 Saqlash</button></div>
        </div>
      </div>
      {saved && <div className="toast">✓ Rol saqlandi</div>}
    </div>
  )
}

export default function Huquqlar() {
  const [tab, setTab] = useState('xodim')
  return (
    <div className="f" style={{ gap: 14 }}>
      <div className="tabs"><button className={'tab' + (tab === 'xodim' ? ' on' : '')} onClick={() => setTab('xodim')}>👤 Xodimlar huquqlari</button><button className={'tab' + (tab === 'rol' ? ' on' : '')} onClick={() => setTab('rol')}>🎭 Rollar</button></div>
      {tab === 'xodim' ? <Xodimlar /> : <Rollar />}
    </div>
  )
}
