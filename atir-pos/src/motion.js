// Animatsiya yordamchilari: tugma to'lqini, raqamlar sanalishi, qo'ng'iroq silkinishi
let on = false
const animOK = () => !document.documentElement.classList.contains('noanim') && !matchMedia('(prefers-reduced-motion: reduce)').matches

function ripple(e) {
  if (!animOK()) return
  const b = e.target.closest?.('.btn:not(.bell),.keys button,.tab')
  if (!b || b.disabled) return
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height)
  const s = document.createElement('span')
  s.className = 'rp'
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative'
  b.style.overflow = 'hidden'
  b.appendChild(s)
  setTimeout(() => s.remove(), 650)
}

const seen = new WeakMap()
function countUp(el) {
  const txt = el.textContent
  if (seen.has(el) || el.children.length || el.closest('.modal,.pos,.receipt,.sheet')) return
  seen.set(el, txt)
  const m = txt.match(/\d(?:[\d\s ]*\d)?(?:[.,]\d+)?/)
  if (!m) return
  const raw = m[0], sepM = raw.match(/[\s ]/), sep = sepM ? sepM[0] : ''
  const dec = raw.match(/[.,](\d+)$/)
  const num = parseFloat(raw.replace(/[\s ]/g, '').replace(',', '.'))
  if (!isFinite(num) || Math.abs(num) < 10) return
  const dp = dec ? dec[1].length : 0, ds = dec ? raw.match(/[.,]/)[0] : ''
  const fmt = (v) => {
    const [i, f] = Math.abs(v).toFixed(dp).split('.')
    return i.replace(/\B(?=(\d{3})+(?!\d))/g, sep || '') + (f ? ds + f : '')
  }
  const node = el.firstChild
  if (!node || node.nodeType !== 3 || el.childNodes.length !== 1) return
  let last = txt
  const t0 = performance.now(), D = 800
  const step = (t) => {
    if (node.nodeValue !== last) return // React yangilagan: aralashmaymiz
    const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3)
    last = k >= 1 ? txt : txt.replace(raw, fmt(num * e))
    node.nodeValue = last
    if (k < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
function scan(root = document) {
  if (!animOK()) return
  root.querySelectorAll?.('.kpi .big,.card .big,.big.gold,.big.green').forEach(countUp)
}

export function initMotion() {
  if (on) return
  on = true
  document.addEventListener('pointerdown', ripple, true)
  let q = 0
  new MutationObserver(() => { clearTimeout(q); q = setTimeout(scan, 60) }).observe(document.getElementById('root') || document.body, { childList: true, subtree: true })
  setTimeout(scan, 120)
}
