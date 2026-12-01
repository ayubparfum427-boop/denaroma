import { useEffect, useRef, useState } from 'react'
import { useStore, getSyncStatus, branchName, can, getState } from './store.js'
import { autoTick } from './reports.js'
import { Ico } from './icons.jsx'
import { Bell } from './bell.jsx'
import { BrandLogo } from './brand.jsx'
import Menyu from './pages/Menyu.jsx'
import Nazorat from './pages/Nazorat.jsx'
import Filiallar from './pages/Filiallar.jsx'
import Xodimlar from './pages/Xodimlar.jsx'
import Ombor from './pages/Ombor.jsx'
import Hisobot from './pages/Hisobot.jsx'
import Vazifalar from './pages/Vazifalar.jsx'
import Qoidalar from './pages/Qoidalar.jsx'
import Smenalar from './pages/Smenalar.jsx'
import Telegram from './pages/Telegram.jsx'
import Sozlamalar from './pages/Sozlamalar.jsx'
import XodimBosh from './pages/XodimBosh.jsx'
import Kassa from './pages/Kassa.jsx'
import Mijozlar from './pages/Mijozlar.jsx'
import Huquqlar from './pages/Huquqlar.jsx'
import MeningSavdo from './pages/MeningSavdo.jsx'
import Hisobotlarim from './pages/Hisobotlarim.jsx'
import Xarajat from './pages/Xarajat.jsx'

export const BOSS_NAV = [
  ['menyu', '🏠', 'Bosh menyu', Menyu],
  ['nazorat', '🛡️', 'Savdo nazorati', Nazorat],
  ['filiallar', '🏬', 'Filiallar', Filiallar],
  ['xodimlar', '👥', 'Xodimlar', Xodimlar],
  ['huquqlar', '🔐', 'Huquqlar', Huquqlar],
  ['ombor', '📦', 'Ombor', Ombor],
  ['xarajat', '💸', 'Xarajat va qarzlar', Xarajat],
  ['hisobot', '📊', 'Hisobotlar', Hisobot],
  ['vazifalar', '✅', 'Vazifalar', Vazifalar],
  ['qoidalar', '📜', 'Qoidalar', Qoidalar],
  ['smenalar', '🗓️', 'Smenalar', Smenalar],
  ['telegram', '✈️', 'Telegram bot', Telegram],
  ['sozlamalar', '⚙️', 'Sozlamalar', Sozlamalar],
]
const STAFF_NAV = [
  ['bosh', '🏠', 'Bosh sahifa', XodimBosh, null],
  ['kassa', '🛒', 'Kassa', Kassa, 'kassa'],
  ['mijozlar', '👤', 'Mijozlar', Mijozlar, 'mijozlar'],
  ['ombor', '📦', 'Ombor', Ombor, 'ombor'],
  ['savdolarim', '📊', 'Savdolarim', MeningSavdo, 'savdolarim'],
  ['hisobotlarim', '📈', 'Hisobotlarim', Hisobotlarim, 'hisobotlarim'],
  ['xarajat', '💸', 'Xarajat va qarzlar', Xarajat, 'xarajat'],
  ['filialnazorat', '🛡️', 'Filial nazorati', Nazorat, 'filialNazorat'],
  ['vazifalar', '✅', 'Vazifalarim', Vazifalar, 'vazifalar'],
  ['qoidalar', '📜', 'Qoidalar', Qoidalar, 'qoidalar'],
  ['smenalar', '🗓️', 'Smenam', Smenalar, 'smenalar'],
]

function Login({ users, onLogin, theme, setTheme }) {
  const shop = useStore().settings.shop || 'ATIR POS'
  const [role, setRole] = useState('xodim')
  const list = users.filter((u) => (role === 'rahbar' ? u.role === 'rahbar' : u.role !== 'rahbar'))
  const [uid, setUid] = useState('')
  const [pin, setPin] = useState('')
  const [bad, setBad] = useState(false)
  const [fails, setFails] = useState(0)
  const [lockUntil, setLockUntil] = useState(0)
  const [, tick] = useState(0)
  useEffect(() => { if (!lockUntil) return; const t = setInterval(() => { tick((x) => x + 1); if (Date.now() >= lockUntil) { setLockUntil(0); setFails(0) } }, 500); return () => clearInterval(t) }, [lockUntil])
  const wait = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000))
  const cur = list.find((u) => u.id === uid) || list[0]
  const press = (d) => {
    if (wait > 0) return
    const p = (pin + d).slice(0, 4)
    setPin(p)
    if (p.length === 4) {
      if (cur && cur.pin === p) onLogin(cur)
      else {
        setBad(true); setTimeout(() => { setBad(false); setPin('') }, 450)
        const n = fails + 1; setFails(n)
        if (n >= 5) setLockUntil(Date.now() + 30000)
      }
    }
  }
  return (
    <div className="login">
      <button className="btn sm themebtn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀️ Kunduzgi' : '🌙 Tungi'}</button>
      <div className="lbox">
        <div style={{ display: 'grid', placeItems: 'center', marginBottom: 6 }}><BrandLogo size={72} radius={22} /></div>
        <h1 className="serif" style={{ fontSize: 30, letterSpacing: '.12em' }}>{shop}</h1>
        <div className="tabs" style={{ margin: '14px auto' }}>
          <button className={'tab' + (role === 'xodim' ? ' on' : '')} onClick={() => { setRole('xodim'); setPin(''); setUid('') }}>Xodim</button>
          <button className={'tab' + (role === 'rahbar' ? ' on' : '')} onClick={() => { setRole('rahbar'); setPin(''); setUid('') }}>Rahbar</button>
        </div>
        {list.length > 1 && (
          <select value={cur?.id} onChange={(e) => { setUid(e.target.value); setPin('') }}>
            {list.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}
        {list.length === 1 && <div className="mut sm">{list[0].name}</div>}
        <div className={'pins' + (bad ? ' shake' : '')}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
        <div className="sm red" style={{ minHeight: 20, marginBottom: 6 }}>{wait > 0 ? `Juda ko'p urinish. ${wait} soniyadan keyin urinib ko'ring` : bad ? "PIN noto'g'ri" : ''}</div>
        <div className="keys" style={wait > 0 ? { opacity: .45, pointerEvents: 'none' } : undefined}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} onClick={() => press(n)}>{n}</button>)}
          <button onClick={() => setPin('')}>C</button>
          <button onClick={() => press(0)}>0</button>
          <button onClick={() => setPin(pin.slice(0, -1))}>⌫</button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const s = useStore()
  const [userId, setUserId] = useState(() => { try { return sessionStorage.getItem('uid') } catch { return null } })
  const [tab, setTab] = useState(null)
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('atir-theme') || 'dark' } catch { return 'dark' } })
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('atir-theme', theme) } catch {} }, [theme])
  const last = useRef(Date.now())
  useEffect(() => {
    document.title = s.settings.shop || 'ATIR POS'
    try {
      let l = document.querySelector('link[rel="icon"]'); if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l) }
      if (s.settings.logo) l.href = s.settings.logo
    } catch {}
  }, [s.settings.shop, s.settings.logo])
  const user = s.users.find((u) => u.id === userId)

  useEffect(() => {
    const bump = () => (last.current = Date.now())
    const ev = ['pointerdown', 'keydown', 'touchstart']
    ev.forEach((e) => window.addEventListener(e, bump))
    const t = setInterval(() => {
      if (userId && Date.now() - last.current > (s.settings.lockMin || 5) * 60000) { try { sessionStorage.removeItem('uid') } catch {}; setUserId(null) }
    }, 5000)
    return () => { clearInterval(t); ev.forEach((e) => window.removeEventListener(e, bump)) }
  }, [userId, s.settings.lockMin])

  useEffect(() => { const t = setInterval(() => autoTick(getState()), 60000); const t0 = setTimeout(() => autoTick(getState()), 4000); return () => { clearInterval(t); clearTimeout(t0) } }, [])
  useEffect(() => { document.documentElement.classList.toggle('noanim', s.settings.animations === false) }, [s.settings.animations])
  const logout = () => { try { sessionStorage.removeItem('uid') } catch {}; setUserId(null); setTab(null) }
  if (!user) return <Login theme={theme} setTheme={setTheme} users={s.users} onLogin={(u) => { try { sessionStorage.setItem('uid', u.id) } catch {}; last.current = Date.now(); setTab(null); setUserId(u.id) }} />

  const modOn = (n) => s.settings.modules?.[n[0]] !== false
  const items = (user.role === 'rahbar' ? BOSS_NAV : STAFF_NAV.filter((n) => !n[4] || can(user, n[4]))).filter(modOn)
  const cur = items.find(([k]) => k === tab) || items[0]
  const Page = cur[3]
  const st = getSyncStatus()

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><BrandLogo /><b>{s.settings.shop}</b></div>
        <div className="chip" style={{ margin: '0 8px 10px' }}>{user.role === 'rahbar' ? '👑 Rahbar paneli' : '🧑‍💼 Xodim paneli'}</div>
        {items.map(([k, ic, label]) => (
          <button key={k} className={'nav' + (cur[0] === k ? ' on' : '')} onClick={() => setTab(k)}><Ico e={ic} /><span className="navlabel">{label}</span></button>
        ))}
        <div className="grow" />
        <button className="nav" onClick={logout}><Ico e="🔒" /><span className="navlabel">Chiqish</span></button>
      </aside>
      <div className="main">
        <div className="top">
          <h2 className="serif">{cur[2]}</h2>
          <div className="row">
            <span className="chip"><span className={'dot' + (st === 'xato' ? ' bad' : '')} />{st === 'lokal' ? 'Lokal' : 'Sinxron: ' + st}</span>
            {user.role !== 'rahbar' && <span className="chip">🏬 {branchName(s, user.branchId)}</span>}
            <Bell user={user} go={setTab} />
            <span className="chip">👤 {user.name}</span>
            <button className="btn sm" title="Mavzu" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀️' : '🌙'}</button>
            <button className="btn sm outbtn" onClick={logout}><Ico e="🚪" size={16} /> <span className="navlabel">Chiqish</span></button>
          </div>
        </div>
        <div className="page" key={cur[0]}><Page user={user} go={setTab} /></div>
      </div>
      <nav className="bottom">
        {items.map(([k, ic, label]) => <button key={k} className={cur[0] === k ? 'on' : ''} onClick={() => setTab(k)}><Ico e={ic} size={20} />{label.split(' ')[0]}</button>)}
        <button onClick={logout}><span>🔒</span>Chiqish</button>
      </nav>
    </div>
  )
}
