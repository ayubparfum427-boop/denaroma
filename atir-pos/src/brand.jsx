import { useStore } from './store.js'

export function BrandLogo({ size = 40, radius = 13 }) {
  const s = useStore()
  const { logo, shop } = s.settings
  if (logo) return <div className="logo" style={{ width: size, height: size, borderRadius: radius, background: 'var(--card2)', border: '1px solid var(--line)', overflow: 'hidden', display: 'grid', placeItems: 'center' }}><img src={logo} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></div>
  return <div className="logo" style={{ width: size, height: size, borderRadius: radius, fontSize: size * 0.42 }}>{(shop || 'A').trim()[0]?.toUpperCase()}</div>
}
