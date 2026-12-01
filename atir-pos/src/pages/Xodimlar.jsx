import { useState } from 'react'
import { commOf, commRate } from '../reports.js'
import { useStore, update, uid, money, fmtDate, hoursOf, fmtH, shiftPay, otRate, branchName, permsFrom, PERM_PRESETS } from '../store.js'

function StaffForm({ init, onClose }) {
  const s = useStore()
  const [f, setF] = useState(init)
  const set = (k, v) => setF({ ...f, [k]: v })
  return (
    <div className="modal" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h3 style={{ marginBottom: 12 }}>{f.id ? 'Xodim' : 'Yangi xodim'}</h3>
      <div className="f">
        <div><label>Ismi</label><input value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
        <div className="row"><div style={{ flex: 1 }}><label>PIN (4 raqam)</label><input maxLength="4" value={f.pin} onChange={(e) => set('pin', e.target.value.replace(/\D/g, ''))} /></div>
          <div style={{ flex: 1 }}><label>Soatiga (so'm)</label><input type="number" value={f.hourly} onChange={(e) => set('hourly', +e.target.value)} /></div>
          <div style={{ flex: 1 }}><label>Qo'shimcha soat (so'm)</label><input type="number" placeholder={`Umumiy: ${s.settings.overtimeRate ?? 10000}`} value={f.overtime ?? ''} onChange={(e) => set('overtime', e.target.value === '' ? null : +e.target.value)} /></div>
          <div style={{ flex: 1 }}><label>Savdodan haq (%)</label><input type="number" placeholder={`Umumiy: ${s.settings.commissionPct ?? 7}`} value={f.commission ?? ''} onChange={(e) => set('commission', e.target.value === '' ? null : +e.target.value)} /></div></div>
        <div className="row"><div style={{ flex: 1 }}><label>Filial</label><select value={f.branchId} onChange={(e) => set('branchId', e.target.value)}>{[{ id: 'wh', name: '🏭 Markaziy ombor' }, ...s.branches].map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
          <div style={{ flex: 1 }}><label>Panel</label><select value={f.role} onChange={(e) => set('role', e.target.value)}><option value="xodim">Xodim</option><option value="rahbar">Rahbar</option></select></div></div>
        {f.role !== 'rahbar' && <div><label>🎭 Lavozim (rol) — huquqlarni belgilaydi</label><select value={f.roleId ?? ''} onChange={(e) => set('roleId', e.target.value)}><option value="">— Maxsus —</option>{(s.settings.roles || []).map((r) => <option key={r.id} value={r.id}>{r.icon} {r.name}</option>)}</select><div className="mut sm" style={{ marginTop: 4 }}>Huquqlarni Huquqlar → Rollar bo'limida tahrirlaysiz.</div></div>}
        <div><label>Telegram ID (ixtiyoriy)</label><input value={f.tgId || ''} onChange={(e) => set('tgId', e.target.value)} /></div>
        <button className="btn gold" onClick={() => {
          if (!f.name.trim() || f.pin.length !== 4) return alert('Ism va 4 xonali PIN kiriting')
          update((d) => {
            const r = (d.settings.roles || []).find((x) => x.id === f.roleId)
            if (f.id) { const u = d.users.find((x) => x.id === f.id); const changed = (u.roleId ?? '') !== (f.roleId ?? ''); Object.assign(u, f); if (changed && r) { u.perms = { ...r.perms }; u.permsV = 4 } }
            else { const r0 = r || (d.settings.roles || []).find((x) => x.id === d.settings.defaultRoleId); d.users.push({ ...f, id: uid(), permsV: 4, roleId: r0?.id || '', perms: r0 ? { ...r0.perms } : permsFrom(PERM_PRESETS['Oddiy sotuvchi']) }) }
          })
          onClose()
        }}>Saqlash</button>
      </div>
    </div></div>
  )
}

export default function Xodimlar() {
  const s = useStore()
  const [form, setForm] = useState(null)
  const [br, setBr] = useState('')
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0)
  const stats = s.users.filter((u) => !br || u.branchId === br).map((u) => {
    const sh = s.shifts.filter((x) => x.userId === u.id && x.start >= month.getTime())
    const sales = s.sales.filter((x) => x.userId === u.id && x.date >= month.getTime() && x.items?.length)
    return { u, hrs: sh.reduce((a, x) => a + hoursOf(x), 0), pay: sh.reduce((a, x) => a + (x.end ? x.pay || 0 : shiftPay(s, u, x).pay), 0), otH: sh.reduce((a, x) => a + (x.end ? x.otH || 0 : shiftPay(s, u, x).ot), 0), otPay: sh.reduce((a, x) => a + (x.end ? x.otPay || 0 : shiftPay(s, u, x).otPay), 0), n: sales.length, sum: sales.reduce((a, x) => a + x.total, 0) }
  })
  const maxSum = Math.max(1, ...stats.map((x) => x.sum))
  const pending = s.corrections.filter((c) => c.status === 'kutilmoqda')

  return (
    <div className="f" style={{ gap: 18 }}>
      <div className="row between wrap">
        <select style={{ width: 200 }} value={br} onChange={(e) => setBr(e.target.value)}><option value="">Barcha filial</option>{s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <button className="btn gold" onClick={() => setForm({ name: '', pin: '', hourly: s.settings.defaultHourly ?? 6000, role: 'xodim', branchId: s.branches[0].id, roleId: s.settings.defaultRoleId })}>＋ Xodim</button>
      </div>

      {pending.length > 0 && (
        <div className="card"><h3 style={{ marginBottom: 8 }}>Vaqt tuzatish so'rovlari</h3>
          {pending.map((c) => {
            const u = s.users.find((x) => x.id === c.userId)
            return (
              <div className="item" key={c.id}>
                <div><b>{u?.name}</b><div className="mut sm">{fmtDate(c.newStart)} → {fmtDate(c.newEnd)}</div></div>
                <div className="row">
                  <button className="btn sm gold" onClick={() => update((d) => { const sh = d.shifts.find((x) => x.id === c.shiftId); sh.start = c.newStart; sh.end = c.newEnd; { const sp = shiftPay(s, u, { ...sh, start: c.newStart, end: c.newEnd }); sh.pay = sp.pay; sh.otH = Math.round(sp.ot * 100) / 100; sh.otPay = sp.otPay }; d.corrections.find((x) => x.id === c.id).status = 'tasdiqlandi' })}>Tasdiqlash</button>
                  <button className="btn sm red" onClick={() => update((d) => { d.corrections.find((x) => x.id === c.id).status = 'rad' })}>Rad</button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="grid g2">
        {stats.map(({ u, hrs, pay, n, sum, otH, otPay }) => (
          <div className="card tilt" key={u.id}>
            <div className="row between"><b>{u.name}</b><span className={'tag' + (u.role === 'rahbar' ? ' gold' : '')}>{u.role === 'rahbar' ? '👑 Rahbar' : ((s.settings.roles || []).find((r) => r.id === u.roleId)?.icon || '👤') + ' ' + ((s.settings.roles || []).find((r) => r.id === u.roleId)?.name || 'Maxsus')}</span></div>
            <div className="sm mut" style={{ margin: '6px 0' }}>🏬 {branchName(s, u.branchId)} · Soatiga {money(u.hourly)} · Haq {commRate(s, u)}% · PIN {u.pin}</div>
            <div className="row between sm"><span>Ish vaqti (oy)</span><b>{fmtH(hrs)}</b></div>
            <div className="row between sm"><span>Maosh</span><b className="gold">{money(pay)}</b></div>
            {otH > 0 && <div className="row between sm"><span>➕ Shundan qo'shimcha ({fmtH(otH)})</span><b className="green">{money(otPay)}</b></div>}
            <div className="row between sm"><span>Sotuv ({n} ta)</span><b>{money(sum)}</b></div>
            {commRate(s, u) > 0 && <div className="row between sm"><span>Savdodan haq ({commRate(s, u)}%)</span><b className="green">{money(commOf(s, u, sum))}</b></div>}
            {commRate(s, u) > 0 && <div className="row between sm"><span><b>Jami to'lanadi (oy)</b></span><b className="gold">{money(pay + commOf(s, u, sum))}</b></div>}
            <div style={{ height: 8, borderRadius: 9, background: 'var(--track)', margin: '10px 0' }}><div style={{ height: '100%', width: (sum / maxSum) * 100 + '%', borderRadius: 9, background: 'linear-gradient(90deg,var(--gold),var(--gold2))', transition: '.8s' }} /></div>
            <button className="btn sm" onClick={() => setForm(u)}>✎ Tahrirlash</button>
            {s.users.filter((x) => x.role === 'rahbar').length > 1 || u.role !== 'rahbar' ? <button className="btn sm red" style={{ marginLeft: 8 }} onClick={() => confirm("O'chirilsinmi?") && update((d) => { d.users = d.users.filter((x) => x.id !== u.id) })}>🗑</button> : null}
          </div>
        ))}
      </div>
      {form && <StaffForm init={form} onClose={() => setForm(null)} />}
    </div>
  )
}
