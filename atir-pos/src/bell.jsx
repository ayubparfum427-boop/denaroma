import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore, update } from './store.js'

export function Bell({ user, go }) {
  const s = useStore()
  const mine = (s.notifs || []).filter((n) => n.to === user.id).sort((a, b) => b.date - a.date)
  const unread = mine.filter((n) => !n.read)
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [ring, setRing] = useState(false)
  const seen = useRef(null)
  useEffect(() => {
    const ids = new Set(unread.map((n) => n.id))
    if (seen.current) {
      const fresh = unread.filter((n) => !seen.current.has(n.id))
      if (fresh.length) {
        setToast(fresh[0]); setTimeout(() => setToast(null), 7000); setRing(true); setTimeout(() => setRing(false), 1000)
        try { navigator.vibrate?.(150); if (window.Notification && Notification.permission === 'granted') new Notification(s.settings.shop || 'Atir POS', { body: fresh[0].text }) } catch {}
      }
    }
    seen.current = ids
  }, [unread.length])
  const readAll = () => update((d) => { (d.notifs || []).forEach((n) => { if (n.to === user.id) n.read = true }) })
  const ask = () => { try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission() } catch {} }
  return (
    <>
      <button className={'btn sm bell' + (ring ? ' ring' : '')} title="Bildirishnomalar" onClick={() => { setOpen(true); ask() }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9a6 6 0 1112 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z" /><path d="M10 20a2 2 0 004 0" /></svg>
        {unread.length > 0 && <b className="bdg">{unread.length > 9 ? '9+' : unread.length}</b>}
      </button>
      {toast && createPortal(<div className="toast" onClick={() => { setToast(null); setOpen(true) }}><b>🔔 Yangi xabar</b><div className="sm" style={{ whiteSpace: 'pre-line' }}>{toast.text}</div></div>, document.body)}
      {open && createPortal(<div className="modal" onClick={() => setOpen(false)}><div className="sheet" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>🔔 Bildirishnomalar</h3>{unread.length > 0 && <button className="btn sm" onClick={readAll}>Hammasini o'qilgan qilish</button>}</div>
        <div className="f" style={{ marginTop: 12, maxHeight: '60vh', overflow: 'auto', gap: 8 }}>
          {mine.slice(0, 40).map((n) => (
            <div key={n.id} className="item" style={{ cursor: 'pointer', opacity: n.read ? .6 : 1, borderLeft: n.read ? undefined : '3px solid var(--acc)' }} onClick={() => { update((d) => { const x = d.notifs.find((z) => z.id === n.id); if (x) x.read = true }); if (n.kind === 'transfer') { setOpen(false); go('ombor') } else if (n.kind === 'expense') { setOpen(false); go('xarajat') } }}>
              <div><div className="sm" style={{ whiteSpace: 'pre-line' }}>{n.text}</div><div className="mut sm">{new Date(n.date).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div></div>
            </div>
          ))}
          {!mine.length && <div className="mut sm">Hozircha bildirishnoma yo'q</div>}
        </div>
      </div></div>, document.body)}
    </>
  )
}
