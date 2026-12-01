import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { VisitCounter } from '../visits.jsx'
import { useStore, update, uid, money, fmtDate, costPerMl, nF, nMl, stockLabel, addTo, tg, tgBoss, branchName, CATS, CAT_ICON, can, r1, recipeFor, priceOf } from '../store.js'

const ALLPAYS = [['naqd', '💵 Naqd'], ['qr', '📱 Click / QR'], ['karta', '💳 Karta raqami'], ['nasiya', '🧾 Nasiya']]
const SALE_CATS = ['moyli', 'dubai']

function Thumb({ p, size = 44 }) {
  return p.photo ? <img src={p.photo} style={{ width: size, height: size, borderRadius: 10, objectFit: 'cover' }} /> : <div className="pimg" style={{ width: size, height: size, fontSize: size * .5 }}>{CAT_ICON[p.category]}</div>
}

function AddModal({ p, bid, inF, inMl, used, user, onAdd, onClose }) {
  const s = useStore()
  const moyli = p.category === 'moyli'
  const [kind, setKind] = useState(moyli ? 'razliv' : 'flakon')
  const [qty, setQty] = useState(1)
  const [ml, setMl] = useState(10)
  const [open, setOpen] = useState(1)
  const [moy, setMoy] = useState(recipeFor(s.settings, 10).moy)
  const [ingId, setIngId] = useState('')
  const [ingAmt, setIngAmt] = useState(recipeFor(s.settings, 10).ing)
  const [cont, setCont] = useState(null) // idish id | 'none' | null (tanlanmagan)
  const [custom, setCustom] = useState('') // sotuvchi yozgan sotuv narxi

  const razliv = kind === 'razliv'
  const max = s.settings.mlMax || 100
  const chips = String(s.settings.mlChips || '').split(',').map((x) => +x.trim()).filter((x) => x > 0 && x <= max)
  const ings = s.products.filter((x) => x.category === 'ing' && nMl(x, bid) > 0)
  const allCont = s.products.filter((x) => x.category === 'idish')
  const exact = allCont.filter((x) => x.sizeMl === ml)
  const exactOk = exact.some((c) => nF(c, bid) - (used.cont[c.id] || 0) >= 1)
  const biggerSizes = [...new Set(allCont.filter((x) => x.sizeMl > ml && nF(x, bid) - (used.cont[x.id] || 0) >= 1).map((x) => x.sizeMl))].sort((a, b) => a - b)
  const [showMore, setShowMore] = useState(false)
  const bigger = allCont.filter((x) => (showMore ? biggerSizes.includes(x.sizeMl) : x.sizeMl === biggerSizes[0]))
  const fallback = !exactOk && biggerSizes.length > 0
  const containers = [...exact, ...(fallback || showMore ? bigger.filter((b) => !exact.includes(b)) : [])]
  const ing = s.products.find((x) => x.id === (ingId || ings[0]?.id))
  const cObj = allCont.find((x) => x.id === cont)

  const pickMl = (m) => { setMl(m); const r = recipeFor(s.settings, m); setMoy(r.moy); setIngAmt(r.ing); setCont(null); setShowMore(false) }
  const availF = nF(p, bid) - inF
  const availMl = nMl(p, bid) - inMl
  const use = razliv ? (moyli ? moy : ml) : qty                      // ombordan ayriladigan miqdor
  const avail = razliv ? availMl : availF
  const ingLeft = ing ? nMl(ing, bid) - (used.ing[ing.id] || 0) : 0
  const contLeft = (c) => nF(c, bid) - (used.cont[c.id] || 0)
  const pr = priceOf(p, bid)
  const listPrice = razliv ? pr.priceMl * ml : pr.priceFlakon * qty
  const canEdit = can(user, 'narxTahrir')
  const price = canEdit && custom !== '' && +custom >= 0 ? Math.round(+custom) : listPrice
  const dif = price - listPrice
  const floor = razliv ? (pr.minPriceMl || 0) * ml : (pr.minPriceFlakon || 0) * qty
  const ingUse = moyli && ing ? ingAmt : 0
  const cost = razliv ? costPerMl(p) * use + (ing && moyli ? costPerMl(ing) * ingUse : 0) + (cObj ? cObj.costFlakon : 0) : p.costFlakon * qty
  const needCont = razliv && containers.some((c) => nF(c, bid) - (used.cont[c.id] || 0) >= 1) && cont === null
  const bad = use > avail + 1e-9 || use <= 0 || (razliv && (ml < 1 || ml > max)) || (moyli && ing && ingUse > ingLeft + 1e-9) || needCont || (cObj && contLeft(cObj) < 1)

  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ gap: 14 }}>
          {p.photo ? <img src={p.photo} className="pimg" style={{ width: 84 }} /> : <div className="pimg" style={{ width: 84 }}>{CAT_ICON[p.category]}</div>}
          <div><h3>{p.name}</h3><div className="mut sm">{CATS[p.category]}</div><div className="mut sm">Qoldiq: {stockLabel(p, bid)}</div></div>
        </div>

        {!moyli && (
          <div className="tabs" style={{ margin: '16px 0' }}>
            <button className={'tab' + (kind === 'flakon' ? ' on' : '')} onClick={() => setKind('flakon')}>Butun flakon ({p.flakonMl} ml)</button>
            <button className={'tab' + (kind === 'razliv' ? ' on' : '')} onClick={() => setKind('razliv')}>Razliv</button>
          </div>
        )}
        {moyli && <div className="chip" style={{ margin: '14px 0' }}>Moyli atir faqat razliv sotiladi</div>}

        {!razliv ? (
          <div><label>Soni · narxi {money(pr.priceFlakon)}</label><input type="number" min="1" value={qty} onChange={(e) => setQty(Math.max(1, +e.target.value))} /></div>
        ) : (
          <div className="f" style={{ gap: 14 }}>
            <div>
              <label>Necha ml sotiladi? (1 ml = {money(pr.priceMl)}) · 1–{max} ml</label>
              <div className="row wrap" style={{ marginBottom: 8 }}>{chips.map((m) => <button key={m} className={'btn sm' + (ml === m ? ' gold' : '')} onClick={() => pickMl(m)}>{m} ml</button>)}</div>
              <input type="number" min="1" max={max} value={ml} onChange={(e) => pickMl(Math.min(max, Math.max(1, +e.target.value)))} />
            </div>

            {moyli && (
              <div className="recipe">
                <div className="row between"><b>🧪 Tarkib · {ml} ml</b><button className="btn sm" onClick={() => { const r = recipeFor(s.settings, ml); setMoy(r.moy); setIngAmt(r.ing) }}>↺ Standart</button></div>
                <div className="rrow"><span className="ico">💧</span><div><div>Moy: {p.name}</div><div className="sm mut">qoldi {r1(availMl)} ml</div></div><input type="number" step="0.1" min="0" value={moy} onChange={(e) => setMoy(+e.target.value)} /></div>
                <div className="rrow"><span className="ico">🧪</span>
                  <div>{ings.length > 1 ? <select value={ing?.id} onChange={(e) => setIngId(e.target.value)} style={{ padding: '7px 10px' }}>{ings.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select> : <div>{ing ? ing.name : 'Ing mahsuloti yo\'q'}</div>}
                    {ing && <div className="sm mut">qoldi {r1(ingLeft)} ml</div>}</div>
                  <input type="number" step="0.1" min="0" value={ingAmt} disabled={!ing} onChange={(e) => setIngAmt(+e.target.value)} /></div>
                <div className="rrow"><span className="ico">🫙</span><div><div>Idish</div><div className="sm mut">{cObj ? cObj.sizeMl + ' ml' : ml + ' ml'}{cObj && cObj.sizeMl !== ml ? ' (kattaroq)' : ''}</div></div><b style={{ textAlign: 'right' }}>1 dona</b></div>
                {ing && ingUse > ingLeft && <div className="red sm">Ing yetarli emas ({r1(ingLeft)} ml bor)</div>}
              </div>
            )}

            <div>
              <label>🫙 {ml} ml uchun idish tanlang</label>
              {!exact.length && containers.length > 0 && <div className="diff down" style={{ marginBottom: 8 }}>Omborda aniq {ml} ml li idish yo'q. Eng yaqin kattaroq idish ({biggerSizes[0]} ml) taklif qilindi.</div>}
              {exact.length > 0 && !exactOk && containers.length > exact.length && <div className="diff down" style={{ marginBottom: 8 }}>{ml} ml li idishlar tugagan. Kattaroq idish ({biggerSizes[0]} ml) taklif qilindi.</div>}
              {containers.length ? (
                <div className="optgrid">
                  {containers.map((c) => (
                    <button key={c.id} className={'opt' + (cont === c.id ? ' on' : '')} disabled={contLeft(c) < 1} onClick={() => setCont(c.id)}>
                      <Thumb p={c} size={64} /><span className="sm" style={{ lineHeight: 1.2 }}>{c.sizeMl !== ml ? c.sizeMl + ' ml · ' : ''}{c.name.split('·')[1]?.trim() || c.name}</span><span className="sm mut">{contLeft(c)} dona</span>
                    </button>
                  ))}
                  <button className={'opt' + (cont === 'none' ? ' on' : '')} onClick={() => setCont('none')}><div className="pimg" style={{ width: 64, fontSize: 26 }}>∅</div><span className="sm">Idishsiz</span><span className="sm mut">mijoz idishida</span></button>
                </div>
              ) : <div className="card sm mut">Omborda {ml} ml ga yetadigan idish yo'q. Idishsiz davom etiladi.</div>}
              {biggerSizes.length > (fallback ? 1 : 0) && !showMore && <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setShowMore(true)}>Boshqa kattaroq idishlar ({biggerSizes.map((z) => z + ' ml').join(', ')})</button>}
            </div>
          </div>
        )}

        <div className="row between" style={{ margin: '18px 0 6px' }}><span className="mut">Tizimdagi narx</span><span className="big gold">{money(listPrice)}</span></div>
        {canEdit && (
          <div style={{ marginBottom: 12 }}>
            <label>✏️ Sotilgan narx (o'zingiz yozing)</label>
            <input type="number" min="0" placeholder={String(listPrice)} value={custom} onChange={(e) => setCustom(e.target.value)} />
            {floor > 0 && <div className="sm mut" style={{ marginTop: 6 }}>🔻 Eng arzon narx (chegara): <b>{money(floor)}</b></div>}
            {floor > 0 && price < floor && <div className="diff down" style={{ marginTop: 8 }}>⚠️ Chegaradan arzon: {money(floor - price)} kam. Hisobotda "arzon sotilgan" deb chiqadi.</div>}
            {dif !== 0 && <div className={'diff ' + (dif > 0 ? 'up' : 'down')} style={{ marginTop: 8 }}>Narxi {money(listPrice)} edi, siz {money(price)}ga sotdingiz · {dif > 0 ? 'qimmat' : 'arzon'}: <b>{dif > 0 ? '+' : '−'}{money(Math.abs(dif))}</b></div>}
          </div>
        )}
        {use > avail + 1e-9 && <p className="red sm">Omborda yetarli emas: {razliv ? r1(avail) + ' ml' : avail + ' dona'} bor</p>}
        {needCont && <p className="sm gold">Davom etish uchun idishni tanlang</p>}

        {!moyli && razliv && can(user, 'razlivOchish') && availMl < ml && nF(p, bid) - inF > 0 && (
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="sm mut" style={{ marginBottom: 8 }}>Razliv qoldig'i yetmasa, butun flakonni razlivga oching ({p.flakonMl} ml). Bu alohida hisobga yoziladi.</div>
            <div className="row"><input type="number" min="1" max={availF} value={open} onChange={(e) => setOpen(Math.max(1, +e.target.value))} style={{ maxWidth: 90 }} /><button className="btn sm" disabled={open > availF} onClick={() => update((d) => { const x = d.products.find((z) => z.id === p.id); x.flakon ||= {}; x.recvF ||= {}; x.razliv ||= {}; x.recvMl ||= {}; addTo(x.flakon, bid, -open); addTo(x.recvF, bid, -open); addTo(x.razliv, bid, open * p.flakonMl); addTo(x.recvMl, bid, open * p.flakonMl); d.opens.push({ id: uid(), date: Date.now(), userId: user.id, branchId: bid, pid: p.id, flakons: open }) })}>🔓 {open} flakonni razlivga ochish</button></div>
          </div>
        )}

        <button className="btn gold" style={{ width: '100%' }} disabled={bad}
          onClick={() => onAdd({ pid: p.id, name: p.name, cat: p.category, kind, qty: razliv ? 1 : qty, ml: razliv ? ml : 0, need: use, price, listPrice, minPrice: floor, cost, ...(moyli ? { moy, ...(ing && ingUse > 0 ? { ing: { id: ing.id, amt: ingUse } } : {}) } : {}), ...(cObj ? { cont: cObj.id } : {}) })}>
          Savatga qo'shish
        </button>
      </div>
    </div>
  )
}

function QuickCust({ onDone, onClose }) {
  const [f, setF] = useState({ name: '', phone: '+998 ', tgId: '' })
  const set = (k, v) => setF({ ...f, [k]: v })
  const save = () => {
    if (!f.name.trim()) return alert('Mijoz ismini kiriting')
    const id = uid()
    update((d) => { d.customers.push({ id, name: f.name.trim(), phone: f.phone.trim() === '+998' ? '' : f.phone.trim(), tgId: f.tgId.trim(), debt: 0, bonus: 0 }) })
    onDone(id)
  }
  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginBottom: 14 }}>👤 Yangi mijoz</h3>
        <div className="f">
          <div><label>Ismi</label><input autoFocus value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
          <div><label>Telefon</label><input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
          <div><label>Telegram ID (chek yuborish uchun, ixtiyoriy)</label><input value={f.tgId} onChange={(e) => set('tgId', e.target.value)} /></div>
          <button className="btn gold" onClick={save}>Saqlash va tanlash</button>
        </div>
      </div>
    </div>
  )
}

function Confirm({ below, cart, sub, discount, bonusUsed, total, extra, cheap, pay, cust, payLabel, onOk, onClose }) {
  const base = cart.reduce((a, i) => a + (i.listPrice ?? i.price), 0)
  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginBottom: 12 }}>✅ To'lovni tasdiqlang</h3>
        <div className="f" style={{ gap: 8 }}>
          {cart.map((i, k) => {
            const d = i.price - (i.listPrice ?? i.price)
            return (
              <div key={k} className="row between sm" style={{ borderBottom: '1px dashed var(--line)', paddingBottom: 6, alignItems: 'flex-start' }}>
                <div><b>{i.name}</b><div className="mut">{i.kind === 'flakon' ? i.qty + ' flakon' : i.ml + ' ml'}</div>
                  {d !== 0 && <div className={d > 0 ? 'green' : 'red'}>Tizimda {money(i.listPrice)} → {d > 0 ? '+' : '−'}{money(Math.abs(d))}</div>}</div>
                <b>{money(i.price)}</b>
              </div>
            )
          })}
          <div className="card sm" style={{ display: 'grid', gap: 5 }}>
            <div className="row between"><span className="mut">Tizimdagi narx bo'yicha</span><span>{money(base)}</span></div>
            {extra > 0 && <div className="row between"><span className="green">📈 Qimmat sotildi</span><b className="green">+{money(extra)}</b></div>}
            {cheap < 0 && <div className="row between"><span className="red">📉 Arzon sotildi</span><b className="red">−{money(-cheap)}</b></div>}
            {discount > 0 && <div className="row between"><span className="red">🏷️ Chegirma</span><b className="red">−{money(discount)}</b></div>}
            {below > 0 && <div className="row between"><span className="red">⚠️ Chegaradan arzon sotilmoqda</span><b className="red">−{money(below)}</b></div>}
            {bonusUsed > 0 && <div className="row between"><span className="red">🎁 Bonus</span><b className="red">−{money(bonusUsed)}</b></div>}
            <div className="row between"><span className="mut">Mijoz</span><span>{cust ? cust.name : 'Mijozsiz'}</span></div>
            <div className="row between"><span className="mut">To'lov turi</span><b>{payLabel}</b></div>
          </div>
          <div className="row between"><span className="mut">To'lanadigan summa</span><span className="big gold">{money(total)}</span></div>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn" style={{ flex: 1 }} onClick={onClose}>← Orqaga</button>
            <button className="btn gold" style={{ flex: 2 }} onClick={onOk}>✓ Tasdiqlash va yakunlash</button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Receipt({ sale, s, onClose }) {
  const cust = s.customers.find((c) => c.id === sale.customerId)
  const text = `${s.settings.shop}\n${s.settings.shopAddress ? s.settings.shopAddress + '\n' : ''}${s.settings.shopPhone ? 'Tel: ' + s.settings.shopPhone + '\n' : ''}${branchName(s, sale.branchId)}\nChek #${sale.no}\n${fmtDate(sale.date)}\n` + sale.items.map((i) => `${i.name} ${i.kind === 'flakon' ? i.qty + ' flakon' : i.ml + ' ml'} — ${money(i.price)}`).join('\n') + `${sale.discount ? '\nChegirma: −' + money(sale.discount) : ''}\nJami: ${money(sale.total)}\nTo'lov: ${sale.pay}${sale.bonusEarned ? `\nBonus: +${money(sale.bonusEarned)}` : ''}\n${s.settings.receiptFooter || 'Rahmat!'}`
  const send = async () => {
    if (!cust?.tgId) return alert("Mijozda Telegram ID yo'q (Mijozlar bo'limida kiriting)")
    await tg(s.settings.custBotToken, cust.tgId, text); alert('Yuborildi')
  }
  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="receipt"><pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{text}</pre></div>
        <div className="row wrap" style={{ marginTop: 14 }}>
          <button className="btn gold" onClick={() => window.print()}>🖨 Chop etish</button>
          <button className="btn" onClick={send}>✈️ Mijozga Telegram</button>
          <button className="btn" onClick={onClose}>Yopish</button>
        </div>
      </div>
    </div>
  )
}

export default function Kassa({ user }) {
  const s = useStore()
  const bid = user.branchId
  const PAYS = ALLPAYS.filter(([k]) => s.settings.payMethods?.[k] !== false && (k !== 'nasiya' || can(user, 'nasiya')))
  const [cat, setCat] = useState('moyli')
  const [q, setQ] = useState('')
  const [pick, setPick] = useState(null)
  const [cart, setCart] = useState([])
  const [pay, setPay] = useState('naqd')
  const [custId, setCustId] = useState('')
  const [useBonus, setUseBonus] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const [qr, setQr] = useState('')
  const [newCust, setNewCust] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [dMode, setDMode] = useState('%')
  const [dVal, setDVal] = useState(0)

  const list = useMemo(() => s.products.filter((p) => p.category === cat && p.name.toLowerCase().includes(q.toLowerCase())), [s.products, q, cat])
  const cust = s.customers.find((c) => c.id === custId)
  const sub = cart.reduce((a, i) => a + i.price, 0)
  const maxPct = s.settings.maxDiscountPct || 0
  const canDisc = can(user, 'chegirma')
  const discount = canDisc ? Math.min(sub, Math.max(0, Math.round(dMode === '%' ? (sub * (+dVal || 0)) / 100 : +dVal || 0))) : 0
  const discPct = sub ? (discount / sub) * 100 : 0
  const discBad = maxPct > 0 && discPct > maxPct + 1e-9
  const bonusUsed = useBonus && cust ? Math.min(cust.bonus, sub - discount) : 0
  const total = sub - discount - bonusUsed
  const diffOf = (i) => i.price - (i.listPrice ?? i.price)
  const extra = cart.reduce((a, i) => a + Math.max(0, diffOf(i)), 0)     // qimmat sotilgan
  const cheap = cart.reduce((a, i) => a + Math.min(0, diffOf(i)), 0)     // arzon sotilgan
  const ratio = sub ? (sub - discount) / sub : 1
  const belowOf = (i) => Math.max(0, Math.round((i.minPrice || 0) - i.price * ratio))   // chegaradan qancha arzon (chegirmadan keyin)
  const below = cart.reduce((a, i) => a + belowOf(i), 0)
  const setPrice = (k, v) => setCart(cart.map((x, n) => (n === k ? { ...x, price: Math.max(0, Math.round(+v || 0)) } : x)))
  const used = { cont: {}, ing: {} }
  cart.forEach((i) => { if (i.cont) used.cont[i.cont] = (used.cont[i.cont] || 0) + 1; if (i.ing) used.ing[i.ing.id] = (used.ing[i.ing.id] || 0) + i.ing.amt })
  const inCart = (pid, kind) => cart.filter((i) => i.pid === pid && i.kind === kind).reduce((a, i) => a + i.need, 0)

  useEffect(() => { if (pay === 'qr' && s.settings.qrLink) QRCode.toDataURL(s.settings.qrLink, { margin: 1, width: 220 }).then(setQr); else setQr('') }, [pay, s.settings.qrLink])

  const openConfirm = () => {
    if (!cart.length) return
    if (pay === 'nasiya' && !cust) return alert('Nasiya uchun mijozni tanlang')
    const lim = s.settings.nasiyaLimit || 0
    if (pay === 'nasiya' && lim > 0 && cust.debt + total > lim) return alert(`Nasiya limiti ${money(lim)}. Mijoz qarzi: ${money(cust.debt)}`)
    setConfirm(true)
  }
  const checkout = () => {
    setConfirm(false)
    if (!cart.length) return
    if (discBad) return alert(`Chegirma ${maxPct}% dan oshmasligi kerak`)
    if (pay === 'nasiya' && !cust) return alert('Nasiya uchun mijozni tanlang')
    const lim = s.settings.nasiyaLimit || 0
    if (pay === 'nasiya' && lim > 0 && cust.debt + total > lim) return alert(`Nasiya limiti ${money(lim)}. Mijoz qarzi: ${money(cust.debt)}`)
    const no = s.sales.length + 1
    const bonusEarned = !custId || pay === 'nasiya' || s.settings.bonusEnabled === false ? 0 : Math.round((total * (s.settings.bonusPercent || 0)) / 100)
    const items = cart.map((i) => ({ ...i, below: belowOf(i) }))
    const sale = { id: uid(), no, date: Date.now(), userId: user.id, branchId: bid, customerId: custId || null, items, subtotal: sub, discount, bonusUsed, total, pay, bonusEarned, extra, cheap, below }
    update((d) => {
      d.sales.push(sale)
      items.forEach((i) => {
        const p = d.products.find((x) => x.id === i.pid); if (!p) return
        p.flakon ||= {}; p.razliv ||= {}
        if (i.kind === 'flakon') addTo(p.flakon, bid, -i.qty); else addTo(p.razliv, bid, -i.need)
        if (i.cont) { const c = d.products.find((x) => x.id === i.cont); if (c) { c.flakon ||= {}; addTo(c.flakon, bid, -1) } }
        if (i.ing) { const g = d.products.find((x) => x.id === i.ing.id); if (g) { g.razliv ||= {}; addTo(g.razliv, bid, -i.ing.amt) } }
      })
      if (custId) {
        const c = d.customers.find((x) => x.id === custId)
        c.bonus = c.bonus - bonusUsed + bonusEarned
        if (pay === 'nasiya') c.debt += total
      }
    })
    const low = [...new Set(items.map((i) => i.pid))].map((id) => s.products.find((p) => p.id === id)).filter((p) => p && (p.category === 'moyli' ? nMl(p, bid) - items.filter((i) => i.pid === p.id).reduce((a, i) => a + i.need, 0) < (s.settings.lowMl || 100) : nF(p, bid) - items.filter((i) => i.pid === p.id && i.kind === 'flakon').reduce((a, i) => a + i.qty, 0) < (s.settings.lowFlakon || 1) && nMl(p, bid) < (s.settings.lowMl || 100)))
    if (s.settings.notifySale) tgBoss(s, `🛒 ${branchName(s, bid)} · ${user.name}\nChek #${no}: ${money(total)} (${pay})${discount ? `\n🏷️ Chegirma: −${money(discount)}` : ''}${extra ? `\n📈 Belgilangan narxdan qimmat: +${money(extra)}` : ''}${cheap ? `\n📉 Belgilangan narxdan arzon: ${money(cheap)}` : ''}${below ? `\n⚠️ Chegaradan arzon sotildi: −${money(below)}` : ''}`)
    if (s.settings.notifyLowStock && low.length) tgBoss(s, `⚠️ ${branchName(s, bid)} omborida kam qoldi:\n` + low.map((p) => p.name).join(', '))
    setCart([]); setUseBonus(false); setDVal(0); setReceipt(sale)
  }

  return (
    <div className="pos">
      <div>
        <div style={{ marginBottom: 12 }}><VisitCounter user={user} /></div>
        <div className="tabs" style={{ marginBottom: 12 }}>
          {SALE_CATS.map((c) => <button key={c} className={'tab' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{CAT_ICON[c]} {CATS[c]}</button>)}
        </div>
        <input placeholder="🔍 Qidirish..." value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 16 }} />
        {!list.length && <div className="card mut">Bu kategoriyada mahsulot yo'q.</div>}
        <div className="grid g4">
          {list.map((p) => {
            const empty = nF(p, bid) <= 0 && nMl(p, bid) <= 0
            return (
              <div key={p.id} className="card pcard tilt" onClick={() => !empty && setPick(p)} style={{ opacity: empty ? .45 : 1 }}>
                {p.photo ? <img src={p.photo} className="pimg" /> : <div className="pimg">{CAT_ICON[p.category]}</div>}
                <b>{p.name}</b>
                {p.category === 'moyli'
                  ? <div className="row between sm"><span className="gold">{money(priceOf(p, bid).priceMl)}/ml</span><span className={'badge' + (nMl(p, bid) < (s.settings.lowMl || 100) ? ' warn' : '')}>{r1(nMl(p, bid))} ml</span></div>
                  : <>
                    <div className="row between sm"><span className="gold">{money(priceOf(p, bid).priceFlakon)}</span><span className={'badge' + (nF(p, bid) < (s.settings.lowFlakon || 1) ? ' warn' : '')}>{nF(p, bid)} flakon</span></div>
                    <div className="row between sm mut"><span>Razliv {money(priceOf(p, bid).priceMl)}/ml</span><span>{Math.round(nMl(p, bid))} ml</span></div>
                  </>}
              </div>
            )
          })}
        </div>
      </div>

      <div className="card cart" id="cart">
        <h3>Savat</h3>
        {!cart.length && <div className="mut sm">Atirni tanlang…</div>}
        {cart.map((i, k) => (
          <div className="item" key={k}>
            <div><b>{i.name}</b><div className="mut sm">{i.kind === 'flakon' ? `${i.qty} butun flakon` : `${i.ml} ml razliv`}</div>
              {i.moy != null && <div className="sm mut">💧 moy {r1(i.moy)}{i.ing ? ` · 🧪 ing ${r1(i.ing.amt)} ml` : ''}</div>}
              {i.cont && <div className="sm mut">🫙 {s.products.find((x) => x.id === i.cont)?.name}</div>}</div>
            <div className="row">{can(user, 'narxTahrir') ? <input type="number" className="pinp" value={i.price} onChange={(e) => setPrice(k, e.target.value)} /> : <span className="gold">{money(i.price)}</span>}<button className="btn sm red" onClick={() => setCart(cart.filter((_, x) => x !== k))}>✕</button></div>
            {belowOf(i) > 0 && <div className="diff down">⚠️ Chegara {money(i.minPrice)} dan arzon: −{money(belowOf(i))}</div>}
            {diffOf(i) !== 0 && <div className={'diff ' + (diffOf(i) > 0 ? 'up' : 'down')}>Narxi {money(i.listPrice)} edi, siz {money(i.price)}ga sotdingiz · {diffOf(i) > 0 ? 'qimmat' : 'arzon'}: <b>{diffOf(i) > 0 ? '+' : '−'}{money(Math.abs(diffOf(i)))}</b></div>}
          </div>
        ))}
        <div><label>Mijoz</label>
          <div className="row" style={{ gap: 8 }}>
            <select style={{ flex: 1, minWidth: 0, width: 'auto' }} value={custId} onChange={(e) => { setCustId(e.target.value); setUseBonus(false) }}>
              <option value="">— Mijozsiz —</option>
              {s.customers.map((c) => <option key={c.id} value={c.id}>{c.name} {c.phone}</option>)}
            </select>
            {can(user, 'mijozQoshish') && <button className="btn sm gold" style={{ whiteSpace: 'nowrap', flex: 'none' }} onClick={() => setNewCust(true)}>＋ Yangi</button>}
          </div>
          {cust && cust.bonus > 0 && can(user, 'bonus') && s.settings.bonusEnabled !== false && <label style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 18 }} checked={useBonus} onChange={(e) => setUseBonus(e.target.checked)} />Bonusdan foydalanish ({money(cust.bonus)})</label>}
        </div>
        {canDisc && cart.length > 0 && (
          <div className="disc">
            <div className="row between"><label style={{ margin: 0 }}>🏷️ Chegirma</label>
              <div className="tabs" style={{ padding: 3 }}>{['%', "so'm"].map((m) => <button key={m} className={'tab' + (dMode === m ? ' on' : '')} style={{ padding: '4px 12px' }} onClick={() => { setDMode(m); setDVal(0) }}>{m}</button>)}</div></div>
            <div className="row wrap" style={{ gap: 6, margin: '8px 0' }}>
              {dMode === '%' && [5, 10, 15, 20].filter((x) => !maxPct || x <= maxPct).map((x) => <button key={x} className={'btn sm' + (+dVal === x ? ' gold' : '')} onClick={() => setDVal(x)}>{x}%</button>)}
              <button className="btn sm" onClick={() => setDVal(0)}>Yo'q</button>
            </div>
            <input type="number" min="0" placeholder={dMode === '%' ? 'Foiz' : "Summa (so'm)"} value={dVal || ''} onChange={(e) => setDVal(Math.max(0, +e.target.value))} />
            {discount > 0 && <div className="sm mut" style={{ marginTop: 6 }}>−{money(discount)} ({r1(discPct)}%)</div>}
            {discBad && <div className="red sm">Ruxsat etilgan eng katta chegirma: {maxPct}%</div>}
          </div>
        )}
        <div className="pay">{PAYS.map(([k, l]) => <button key={k} className={pay === k ? 'on' : ''} onClick={() => setPay(k)}>{l}</button>)}</div>
        {pay === 'qr' && (s.settings.qrLink
          ? <div style={{ textAlign: 'center' }}>{qr && <img src={qr} style={{ borderRadius: 12, background: '#fff', padding: 6 }} />}<div className="mut sm" style={{ wordBreak: 'break-all' }}>{s.settings.qrLink}</div></div>
          : <div className="red sm">Sozlamalarda QR to'lov havolasini kiriting</div>)}
        {pay === 'karta' && <div className="card sm">💳 Karta: <b>{s.settings.cardNumber || 'Sozlamalarda kiriting'}</b></div>}
        {pay === 'nasiya' && !cust && <div className="red sm">Nasiya uchun mijozni tanlang</div>}
        {(extra > 0 || cheap < 0 || discount > 0 || below > 0) && (
          <div className="card sm" style={{ display: 'grid', gap: 4 }}>
            <div className="row between"><span className="mut">Belgilangan narx bo'yicha</span><b>{money(cart.reduce((a, i) => a + (i.listPrice ?? i.price), 0))}</b></div>
            {extra > 0 && <div className="row between"><span className="green">📈 Qimmat sotildi</span><b className="green">+{money(extra)}</b></div>}
            {cheap < 0 && <div className="row between"><span className="red">📉 Arzon sotildi</span><b className="red">−{money(-cheap)}</b></div>}
            {discount > 0 && <div className="row between"><span className="red">🏷️ Chegirma</span><b className="red">−{money(discount)}</b></div>}
            {below > 0 && <div className="row between"><span className="red">⚠️ Chegaradan arzon</span><b className="red">−{money(below)}</b></div>}
          </div>
        )}
        <div className="row between"><span className="mut">Jami</span><span className="big gold">{money(total)}</span></div>
        {bonusUsed > 0 && <div className="mut sm">Bonus ishlatildi: −{money(bonusUsed)}</div>}
        <button className="btn gold" disabled={!cart.length || discBad} onClick={openConfirm}>✓ Sotuvni yakunlash</button>
      </div>

      {cart.length > 0 && <button className="fab" onClick={() => document.getElementById('cart')?.scrollIntoView({ behavior: 'smooth' })}>🛒 {cart.length} · {money(total)}</button>}
      {pick && <AddModal p={pick} bid={bid} inF={inCart(pick.id, 'flakon')} inMl={inCart(pick.id, 'razliv')} used={used} user={user} onClose={() => setPick(null)} onAdd={(i) => { setCart([...cart, i]); setPick(null) }} />}
      {newCust && <QuickCust onClose={() => setNewCust(false)} onDone={(id) => { setCustId(id); setUseBonus(false); setNewCust(false) }} />}
      {confirm && <Confirm below={below} cart={cart} sub={sub} discount={discount} bonusUsed={bonusUsed} total={total} extra={extra} cheap={cheap} pay={pay} cust={cust} payLabel={(ALLPAYS.find(([k]) => k === pay) || [])[1]} onOk={checkout} onClose={() => setConfirm(false)} />}
      {receipt && <Receipt sale={receipt} s={s} onClose={() => setReceipt(null)} />}
    </div>
  )
}
