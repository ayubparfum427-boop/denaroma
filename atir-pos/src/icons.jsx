// Premium chiziqli (line) ikonkalar. Emoji kalitlari bo'yicha ishlaydi: <Ico e="🏠" />
const P = {
  home: ['M3 11l9-8 9 8', 'M5 10v10h14V10', 'M10 20v-6h4v6'],
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
  store: ['M4 9l1.5-5h13L20 9', 'M4 9a2.5 2.5 0 005 0 2.5 2.5 0 005 0 2.5 2.5 0 005 0', 'M5 11v9h14v-9', 'M10 20v-5h4v5'],
  users: ['M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1', 'M9.5 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7', 'M21 19v-1a4 4 0 00-3-3.9', 'M16 4.2a3.5 3.5 0 010 6.6'],
  user: ['M12 12a4 4 0 100-8 4 4 0 000 8', 'M4 21a8 8 0 0116 0'],
  key: ['M8 19a4 4 0 100-8 4 4 0 000 8', 'M10.8 12.2L20 3', 'M16 7l3 3', 'M14 9l2 2'],
  box: ['M21 8l-9-5-9 5v8l9 5 9-5z', 'M3 8l9 5 9-5', 'M12 13v8'],
  chart: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
  trend: ['M3 17l6-6 4 4 8-8', 'M15 7h6v6'],
  check: ['M12 21a9 9 0 100-18 9 9 0 000 18', 'M8 12l3 3 5-6'],
  doc: ['M7 3h8l4 4v14H7z', 'M15 3v4h4', 'M10 12h6', 'M10 16h6'],
  cal: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  send: ['M21 3L3 11l7 3 3 7z', 'M10 14L21 3'],
  sliders: ['M4 6h9', 'M17 6h3', 'M4 12h3', 'M11 12h9', 'M4 18h11', 'M19 18h1', 'M15 6a2 2 0 104 0 2 2 0 00-4 0', 'M7 12a2 2 0 104 0 2 2 0 00-4 0', 'M15 18a2 2 0 104 0 2 2 0 00-4 0'],
  lock: ['M6 11h12v9H6z', 'M8 11V8a4 4 0 018 0v3'],
  cart: ['M3 4h2l2.5 11h10L20 7H6', 'M9 20.2a.8.8 0 100-1.6.8.8 0 000 1.6', 'M17 20.2a.8.8 0 100-1.6.8.8 0 000 1.6'],
  drop: ['M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z'],
  flask: ['M9 3h6', 'M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3', 'M7.5 15h9'],
  spark: ['M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z'],
  db: ['M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3', 'M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6', 'M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6'],
  grid: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
  swap: ['M7 7h13', 'M16 3l4 4-4 4', 'M17 17H4', 'M8 13l-4 4 4 4'],
  jar: ['M8 3h8v3H8z', 'M6 8h12v11a2 2 0 01-2 2H8a2 2 0 01-2-2z'],
  beaker: ['M9 3h6', 'M10 3v6L5 19a2 2 0 002 2h10a2 2 0 002-2l-5-10V3'],
  gift: ['M4 11h16v9H4z', 'M3 8h18v3H3z', 'M12 8v12', 'M12 8c-2-4-6-3-5 0 M12 8c2-4 6-3 5 0'],
  wallet: ['M4 7h15a1 1 0 011 1v11H5a1 1 0 01-1-1z', 'M4 7l12-3v3', 'M16 13.5h.01'],
  clock: ['M12 21a9 9 0 100-18 9 9 0 000 18', 'M12 7v5l3 2'],
  pin: ['M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11', 'M12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5'],
}
const MAP = {
  '🏠': 'home', '🛡️': 'shield', '🛡': 'shield', '🏬': 'store', '🏪': 'store', '👥': 'users', '👤': 'user', '🔐': 'key', '📦': 'box', '📊': 'chart', '📈': 'trend',
  '✅': 'check', '📜': 'doc', '🗓️': 'cal', '🗓': 'cal', '✈️': 'send', '✈': 'send', '⚙️': 'sliders', '⚙': 'sliders', '🔒': 'lock', '🛒': 'cart', '💧': 'drop', '🧴': 'flask',
  '✨': 'spark', '💾': 'db', '🧩': 'grid', '🔁': 'swap', '🫙': 'jar', '🧪': 'beaker', '🎁': 'gift', '💳': 'wallet', '💸': 'wallet', '⏱': 'clock', '📍': 'pin', '🚪': 'lock',
}
export function Ico({ e, n, size = 20, className = '' }) {
  const k = n || MAP[e]
  if (!k || !P[k]) return <span className={className}>{e}</span>
  return (
    <span className={'ico ' + className}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{P[k].map((d, i) => <path key={i} d={d} />)}</svg>
    </span>
  )
}
