import { useEffect, useRef, useState } from 'react'
import { useStore, update, uid, money, hoursOf, fmtH, tgBoss, branchName, getState, shiftPay, otRate } from '../store.js'
import { Ico } from '../icons.jsx'
import { sendSeller, reportReady } from '../reports.js'
import { commOf, commRate } from '../reports.js'
import { geoCheck, geoText, hasGeo } from '../geo.js'
import { VisitCounter } from '../visits.jsx'

export default function XodimBosh({ user, go }) {
  const s = useStore()
  const [, tick] = useState(0)
  const [done, setDone] = useState(null)
  const [warn, setWarn] = useState(null)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t) }, [])
  const me = s.users.find((u) => u.id === user.id)
  const open = s.shifts.find((x) => x.userId === user.id && !x.end)
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const mySales = s.sales.filter((x) => x.userId === user.id && x.date >= t0.getTime() && x.items?.length)
  const myTasks = s.tasks.filter((t) => t.userId === user.id && t.status !== 'bajarildi')
  const nextPlan = s.plan.filter((p) => p.userId === user.id && p.date >= new Date().toISOString().slice(0, 10)).sort((a, b) => (a.date + a.from).localeCompare(b.date + b.from))[0]

  const start = () => {
    setWarn(null)
    const b = s.branches.find((x) => x.id === me.branchId)
    const fin = (loc) => {
      const g = geoCheck(b, loc)
      const t = new Date().toLocaleTimeString('uz-UZ')
      if (s.settings.geoBlock && (g.status === 'far' || g.status === 'noloc')) {
        setWarn(g)
        tgBoss(s, `🚫 ${user.name} ishga kelmoqchi bo'ldi, lekin kiritilmadi\n🏬 ${branchName(s, me.branchId)}\n🕐 ${t}\n${geoText(g)}`, loc)
        return
      }
      update((d) => { d.shifts.push({ id: uid(), userId: user.id, branchId: me.branchId, start: Date.now(), end: null, loc: loc || null, geo: g }) })
      if (s.settings.notifyShift !== false) tgBoss(s, `✅ ${user.name} ishga keldi\n🏬 ${branchName(s, me.branchId)}\n🕐 ${t}\n${geoText(g)}`, loc)
    }
    if ((hasGeo(b) || s.settings.sendLocation !== false) && navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => fin({ lat: p.coords.latitude, lng: p.coords.longitude }), () => fin(null), { enableHighAccuracy: true, timeout: 8000 })
    else fin(null)
  }
  const end = () => {
    const h = hoursOf({ ...open, end: Date.now() })
    const sp = shiftPay(s, me, open, Date.now())
    const pay = sp.pay
    update((d) => { const x = d.shifts.find((z) => z.id === open.id); x.end = Date.now(); x.pay = pay; x.otH = Math.round(sp.ot * 100) / 100; x.otPay = sp.otPay })
    const wage = pay + (todayShifts.filter((x) => x.id !== open.id).reduce((a, x) => a + (x.pay || 0), 0))
    const tot = wage + comm + lunch
    setDone({ h, pay: wage, comm, lunch, tot, sum: salesSum, ot: sp.ot, otPay: sp.otPay })
    if (s.settings.notifyShift !== false) tgBoss(s, `🏁 ${user.name} ishni tugatdi\n⏱ ${fmtH(h)}${sp.ot > 0 ? `\n➕ Qo'shimcha: ${fmtH(sp.ot)} = ${money(sp.otPay)}` : (h > (+s.settings.shiftNormalH || 10) ? `\n⚠️ ${fmtH(h - (+s.settings.shiftNormalH || 10))} qo'shimcha tasdiqlanmagan (haqsiz)` : '')}\n💰 Soatbay: ${money(wage)}\n🎁 Savdodan haq: ${money(comm)}\n🍽 Obed puli: ${money(lunch)}\n✅ Jami bugun: ${money(tot)}`)
    if (s.settings.reportSeller !== false && reportReady(s)) setTimeout(() => sendSeller(getState(), me), 400)
  }
  const live = open ? hoursOf(open) : 0
  const N = +s.settings.shiftNormalH || 10
  const over = !!open && live >= N
  const sp0 = open ? shiftPay(s, me, open) : null
  const lastK = useRef(-1)
  const [remind, setRemind] = useState(false)
  useEffect(() => {
    if (!open || !over || open.ot) return
    const k = Math.floor((live - N) / 0.5)          // har 30 daqiqada qayta eslatadi
    if (k > lastK.current) {
      lastK.current = k; setRemind(true)
      try { navigator.vibrate?.([200, 100, 200]); if (window.Notification && Notification.permission === 'granted') new Notification('Ish vaqti ' + N + ' soatdan oshdi', { body: 'Ishni tugatish tugmasini bosing' }) } catch {}
      if (k === 0 && !open.remind) { update((d) => { const x = d.shifts.find((z) => z.id === open.id); if (x) x.remind = Date.now() }); if (s.settings.notifyShift !== false) tgBoss(s, `⏰ ${user.name} ${N} soatdan ko'proq ishlamoqda\n🏬 ${branchName(s, me.branchId)}\nEslatma yuborildi.`) }
    }
  }, [Math.floor(live * 2)])
  const goOt = () => {
    update((d) => { const x = d.shifts.find((z) => z.id === open.id); if (x) x.ot = Date.now() })
    setRemind(false)
    if (s.settings.notifyShift !== false) tgBoss(s, `➕ ${user.name} qo'shimcha ish soatini yoqdi (o'z xohishi bilan)\n🏬 ${branchName(s, me.branchId)}\n💵 Qo'shimcha soat haqi: ${money(otRate(s, me))}/soat`)
  }
  const todayShifts = s.shifts.filter((x) => x.userId === user.id && x.start >= t0.getTime())
  const hoursToday = todayShifts.reduce((a, x) => a + hoursOf(x), 0)
  const wageNow = todayShifts.reduce((a, x) => a + (x.end ? x.pay || 0 : shiftPay(s, me, x).pay), 0)
  const salesSum = mySales.reduce((a, x) => a + x.total, 0)
  const comm = commOf(s, me, salesSum)
  const lunch = todayShifts.length ? +(s.settings.lunchPay ?? 0) : 0
  const totalNow = wageNow + comm + lunch

  return (
    <div className="f" style={{ gap: 18 }}>
      <div className="card tilt" style={{ textAlign: 'center', padding: 28 }}>
        <div className="mut sm">Soatiga: {money(me.hourly)}</div>
        {open ? (
          <>
            <div className="big gold" style={{ fontSize: 46, margin: '10px 0' }}>{fmtH(live)}</div>
            <div className="mut">Hozircha topgan: {money(sp0.pay)}</div>
            {open.ot ? <div className="card" style={{ marginTop: 12, textAlign: 'left' }}><b className="green">➕ Qo'shimcha ish soati yoqilgan</b><div className="sm mut">Qo'shimcha: {fmtH(sp0.ot)} · {money(otRate(s, me))}/soat = <b className="gold">{money(sp0.otPay)}</b></div></div>
              : over && <div className="card" style={{ marginTop: 12, textAlign: 'left', border: '1px solid var(--acc)' }}>
                <b>⏰ Siz {N} soatdan ortiq ishladingiz</b>
                <div className="sm mut" style={{ margin: '4px 0 10px' }}>Ishni tugatgan bo'lsangiz «Ketdim» tugmasini bosing. O'z xohishingiz bilan davom etsangiz, qo'shimcha ish soatini yoqing: u {money(otRate(s, me))}/soat bilan hisoblanadi. Yoqmasangiz, {N} soatdan keyingi vaqt haqsiz bo'ladi.</div>
                <div className="row wrap"><button className="btn red" onClick={end}>⏹ Ketdim</button><button className="btn gold" onClick={goOt}>➕ Qo'shimcha ish soati</button></div>
              </div>}
            <button className="btn red" style={{ marginTop: 16, padding: '14px 28px' }} onClick={end}>⏹ Ishni tugatish</button>
          </>
        ) : (
          <button className="btn gold" style={{ marginTop: 12, padding: '16px 34px', fontSize: 17 }} onClick={start}>▶ Ishga keldim</button>
        )}
      </div>
      <VisitCounter user={user} />
      <div className="grid g4">
        <div className="card"><div className="mut sm">Bugungi sotuvim</div><div className="big gold">{money(mySales.reduce((a, x) => a + x.total, 0))}</div><div className="mut sm">{mySales.length} ta chek</div></div>
        {commRate(s, me) > 0 && <div className="card"><div className="mut sm">🎁 Bugungi haqim ({commRate(s, me)}%)</div><div className="big green">{money(commOf(s, me, mySales.reduce((a, x) => a + x.total, 0)))}</div><div className="mut sm">savdo jamidan</div></div>}
        <div className="card" style={{ cursor: 'pointer' }} onClick={() => go('vazifalar')}><div className="mut sm">Vazifalarim</div><div className="big">{myTasks.length}</div><div className="mut sm">bajarilmagan</div></div>
        <div className="card" style={{ cursor: 'pointer' }} onClick={() => go('smenalar')}><div className="mut sm">Keyingi smena</div>{nextPlan ? <><div className="big" style={{ fontSize: 20 }}>{nextPlan.date}</div><div className="mut sm">{nextPlan.from} – {nextPlan.to}</div></> : <div className="mut sm">Belgilanmagan</div>}</div>
      </div>
      <div className="card">
        <h3 style={{ marginBottom: 8 }}>🧮 Bugungi hisobim</h3>
        <div className="row between sm" style={{ padding: '5px 0' }}><span>⏱ Ishlagan soat</span><b>{fmtH(hoursToday)}</b></div>
        <div className="row between sm" style={{ padding: '5px 0' }}><span>💰 Soatbay maosh</span><b>{money(wageNow)}</b></div>
        <div className="row between sm" style={{ padding: '5px 0' }}><span>🛒 Qilgan savdom ({mySales.length} ta)</span><b>{money(salesSum)}</b></div>
        {commRate(s, me) > 0 && <div className="row between sm" style={{ padding: '5px 0' }}><span>🎁 Savdodan haq ({commRate(s, me)}%)</span><b className="green">{money(comm)}</b></div>}
        {+s.settings.lunchPay > 0 && <div className="row between sm" style={{ padding: '5px 0' }}><span>🍽 Obed puli</span><b className={lunch ? 'green' : 'mut'}>{lunch ? money(lunch) : "ishga kelgach"}</b></div>}
        <div className="row between" style={{ padding: '10px 0 0', marginTop: 6, borderTop: '1px dashed var(--line)' }}><b>Bugun jami</b><b className="gold" style={{ fontSize: 22 }}>{money(totalNow)}</b></div>
      </div>
      {warn && <div className="card" style={{ border: '1px solid var(--red, #e5484d)' }}><b className="red">🚫 Ishga kirish rad etildi</b><div className="sm" style={{ marginTop: 4 }}>{geoText(warn)}. Do'konga kelib qayta urinib ko'ring yoki joylashuvga ruxsat bering. Rahbarga xabar yuborildi.</div></div>}
      <button className="btn gold" style={{ padding: 18, fontSize: 17 }} onClick={() => go('kassa')}>🛒 Kassaga o'tish</button>
      {remind && open && !open.ot && <div className="modal" onClick={() => setRemind(false)}><div className="sheet" style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'grid', placeItems: 'center', margin: '0 auto 10px' }}><Ico n="clock" size={34} className="big" /></div>
        <h3>⏰ {fmtH(live)} ishladingiz</h3>
        <p className="mut sm">Ish kuni {N} soat. Ketishingiz kerak bo'lsa «Ketdim»ni bosing. Davom etmoqchi bo'lsangiz «Qo'shimcha ish soati»ni yoqing ({money(otRate(s, me))}/soat).</p>
        <div className="row wrap" style={{ justifyContent: 'center', marginTop: 12 }}><button className="btn red" onClick={() => { setRemind(false); end() }}>⏹ Ketdim</button><button className="btn gold" onClick={goOt}>➕ Qo'shimcha ish soati</button></div>
        <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setRemind(false)}>Keyinroq eslat</button>
      </div></div>}
      {done && <div className="modal" onClick={() => setDone(null)}><div className="sheet" style={{ textAlign: 'center' }}><h3>Ish tugadi 🎉</h3><p className="mut">Ishlangan vaqt: {fmtH(done.h)}</p>
        <div className="f sm" style={{ textAlign: 'left', gap: 4, margin: '8px 0' }}>
          <div className="row between"><span>💰 Soatbay{done.ot > 0 ? ` (shundan qo'shimcha ${fmtH(done.ot)}: ${money(done.otPay)})` : ''}</span><b>{money(done.pay)}</b></div>
          <div className="row between"><span>🛒 Savdo</span><b>{money(done.sum)}</b></div>
          <div className="row between"><span>🎁 Savdodan haq</span><b>{money(done.comm)}</b></div>
          <div className="row between"><span>🍽 Obed puli</span><b>{money(done.lunch)}</b></div></div>
        <div className="mut sm">Bugun jami</div><div className="big gold">{money(done.tot)}</div><button className="btn gold" style={{ marginTop: 16 }} onClick={() => setDone(null)}>OK</button></div></div>}
    </div>
  )
}
