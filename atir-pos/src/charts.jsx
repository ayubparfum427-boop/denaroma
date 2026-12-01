import { useEffect, useRef, useState } from 'react'

export const PALETTE = ['#34c77b', '#5ec6d9', '#a3d977', '#1f9d6a', '#8aa89a', '#2f7fa8']
const fmtK = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' mln' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n)))
export { fmtK }

/* Raqam silliq sanaladi */
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString('ru-RU').replace(/ /g, ' '), dur = 900 }) {
  const [v, setV] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const a = from.current, b = value || 0, t0 = performance.now()
    let raf
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3)
      setV(a + (b - a) * e)
      if (k < 1) raf = requestAnimationFrame(step); else from.current = b
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{format(v)}</>
}

/* Mount bo'lgach true (CSS transition uchun) */
const useMounted = () => { const [m, setM] = useState(false); useEffect(() => { const t = requestAnimationFrame(() => setM(true)); return () => cancelAnimationFrame(t) }, []); return m }

function smooth(pts) {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], cx = (x0 + x1) / 2
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`
  }
  return d
}

/* Silliq chiziqli grafik (hover bilan) */
export function AreaChart({ data, height = 220, color = '#34c77b', format = (v) => fmtK(v) + " so'm" }) {
  const W = 640, H = height, pad = { l: 44, r: 12, t: 16, b: 26 }
  const [hi, setHi] = useState(null)
  const max = Math.max(1, ...data.map((d) => d.v)) * 1.15
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, data.length - 1)
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b)
  const pts = data.map((d, i) => [x(i), y(d.v)])
  const line = smooth(pts)
  const area = `${line} L${x(data.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`
  const id = useRef('g' + Math.random().toString(36).slice(2, 7)).current
  const key = data.map((d) => d.v).join(',')
  const ticks = [0, .5, 1].map((k) => k * max)
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    let best = 0, bd = 1e9
    pts.forEach((p, i) => { const dd = Math.abs(p[0] - px); if (dd < bd) { bd = dd; best = i } })
    setHi(best)
  }
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }} onMouseMove={onMove} onMouseLeave={() => setHi(null)} onTouchMove={(e) => onMove(e.touches[0] && { currentTarget: e.currentTarget, clientX: e.touches[0].clientX })}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".38" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
          <filter id={id + 'b'}><feGaussianBlur stdDeviation="4" /></filter>
        </defs>
        {ticks.map((t, i) => <g key={i}><line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray="4 6" /><text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--mut)">{fmtK(t)}</text></g>)}
        <g key={key}>
          <path d={area} fill={`url(#${id})`} style={{ animation: 'fadeIn 1s .3s both' }} />
          <path d={line} fill="none" stroke={color} strokeWidth="6" opacity=".35" filter={`url(#${id}b)`} pathLength="1" strokeDasharray="1" style={{ animation: 'draw 1.2s ease-out both' }} />
          <path d={line} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" pathLength="1" strokeDasharray="1" style={{ animation: 'draw 1.2s ease-out both' }} />
        </g>
        {data.map((d, i) => (i % Math.ceil(data.length / 7) === 0 || i === data.length - 1) && <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--mut)">{d.label}</text>)}
        {hi != null && <g><line x1={pts[hi][0]} x2={pts[hi][0]} y1={pad.t} y2={H - pad.b} stroke={color} strokeOpacity=".4" /><circle cx={pts[hi][0]} cy={pts[hi][1]} r="5.5" fill="var(--sheet)" stroke={color} strokeWidth="2.5" /></g>}
        {hi == null && pts.length > 0 && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="4" fill={color} style={{ animation: 'pulse 2s infinite' }} />}
      </svg>
      {hi != null && <div className="tip" style={{ left: `${(pts[hi][0] / W) * 100}%`, top: 0 }}><b>{format(data[hi].v)}</b><span>{data[hi].label}</span></div>}
    </div>
  )
}

/* Donut */
export function Donut({ items, size = 168, center, sub = 'jami' }) {
  const total = items.reduce((a, i) => a + i.value, 0)
  const r = 62, C = 2 * Math.PI * r
  let off = 0
  const [hi, setHi] = useState(null)
  const m = useMounted()
  return (
    <div className="row wrap" style={{ gap: 18, justifyContent: 'center' }}>
      <svg viewBox="0 0 160 160" width={size} height={size} style={{ flex: 'none' }}>
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--track)" strokeWidth="16" />
        <g transform="rotate(-90 80 80)">
          {total > 0 && items.map((it, i) => {
            const len = (it.value / total) * C, gap = items.length > 1 ? 3 : 0
            const el = (
              <circle key={i} cx="80" cy="80" r={r} fill="none" stroke={it.color || PALETTE[i % PALETTE.length]} strokeWidth={hi === i ? 20 : 16} strokeLinecap="butt"
                strokeDasharray={`${m ? Math.max(0, len - gap) : 0} ${C}`} strokeDashoffset={-off}
                style={{ transition: `stroke-dasharray 1s cubic-bezier(.2,.8,.2,1) ${i * 0.12}s, stroke-width .2s`, cursor: 'pointer' }}
                onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)} />
            )
            off += len
            return el
          })}
        </g>
        <text x="80" y="78" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--txt)">{hi != null ? fmtK(items[hi].value) : center ?? fmtK(total)}</text>
        <text x="80" y="95" textAnchor="middle" fontSize="10" fill="var(--mut)">{hi != null ? items[hi].label : sub}</text>
      </svg>
      <div className="f" style={{ gap: 7, minWidth: 130 }}>
        {items.map((it, i) => (
          <div key={i} className="row sm" style={{ gap: 8, opacity: hi == null || hi === i ? 1 : .45, transition: '.2s' }} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)}>
            <i style={{ width: 10, height: 10, borderRadius: 3, background: it.color || PALETTE[i % PALETTE.length], flex: 'none' }} />
            <span style={{ flex: 1 }}>{it.label}</span><b>{total ? Math.round((it.value / total) * 100) : 0}%</b>
          </div>
        ))}
      </div>
    </div>
  )
}

/* Gorizontal ustunlar */
export function Bars({ items, format = (v) => fmtK(v) }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  const m = useMounted()
  return (
    <div className="f" style={{ gap: 12 }}>
      {items.map((it, i) => (
        <div key={i}>
          <div className="row between sm" style={{ marginBottom: 5 }}><span>{it.label}</span><b>{format(it.value)}{it.sub && <span className="mut" style={{ fontWeight: 400 }}> · {it.sub}</span>}</b></div>
          <div style={{ height: 10, borderRadius: 9, background: 'var(--track)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: m ? (it.value / max) * 100 + '%' : 0, borderRadius: 9, background: `linear-gradient(90deg,${it.color || PALETTE[i % PALETTE.length]},${it.color || PALETTE[i % PALETTE.length]}aa)`, transition: `width 1s cubic-bezier(.2,.8,.2,1) ${i * 0.08}s`, boxShadow: `0 0 14px ${(it.color || PALETTE[i % PALETTE.length])}66` }} />
          </div>
        </div>
      ))}
      {!items.length && <div className="mut sm">Ma'lumot yo'q</div>}
    </div>
  )
}

/* Kichik chiziq (KPI kartalar uchun) */
export function Spark({ data, color = '#34c77b', w = 110, h = 34 }) {
  const max = Math.max(1, ...data), min = Math.min(...data, 0)
  const pts = data.map((v, i) => [(i * w) / Math.max(1, data.length - 1), h - 3 - ((v - min) / (max - min || 1)) * (h - 8)])
  const key = data.join(',')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{ display: 'block' }}>
      <path key={key} d={smooth(pts)} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" pathLength="1" strokeDasharray="1" style={{ animation: 'draw 1.1s ease-out both' }} />
    </svg>
  )
}

/* Ustunli grafik (vertikal) */
export function Columns({ data, height = 190, color = '#34c77b' }) {
  const max = Math.max(1, ...data.map((d) => d.v))
  const m = useMounted()
  return (
    <div className="row" style={{ alignItems: 'flex-end', gap: 10, height, paddingTop: 22 }}>
      {data.map((d, i) => (
        <div key={i} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
          <span className="sm mut" style={{ opacity: m ? 1 : 0, transition: `.6s ${i * .08 + .5}s` }}>{d.v ? fmtK(d.v) : ''}</span>
          <div style={{ width: '100%', height: m ? Math.max(4, (d.v / max) * (height - 56)) : 4, borderRadius: '10px 10px 4px 4px', background: `linear-gradient(180deg,${color},${color}33)`, transition: `height 1s cubic-bezier(.2,.8,.2,1) ${i * 0.07}s`, boxShadow: `0 0 18px ${color}33` }} />
          <span className="sm mut">{d.label}</span>
        </div>
      ))}
    </div>
  )
}
