import { useState } from 'react'
import { useStore, update, replaceState, syncEnabled, getSyncStatus, PERM_PRESETS, money, recipeFor, compressLogo } from '../store.js'

import { Ico } from '../icons.jsx'
import { BrandLogo } from '../brand.jsx'
const TABS = [
  ['dokon', '🏪', "Do'kon va chek"],
  ['kassa', '🛒', "Kassa va to'lov"],
  ['ombor', '📦', 'Ombor'],
  ['xodim', '👥', 'Xodimlar'],
  ['bolim', '🧩', "Bo'limlar"],
  ['xavf', '🔐', 'Xavfsizlik'],
  ['royxat', '✨', "Ko'rinish"],
  ['data', '💾', "Ma'lumotlar"],
]

const Toggle = ({ on, onChange, label, hint }) => (
  <label className="prow">
    <span>{label}{hint && <div className="mut sm" style={{ marginTop: 2 }}>{hint}</div>}</span>
    <span className={'sw' + (on ? ' on' : '')}><input type="checkbox" checked={!!on} onChange={(e) => onChange(e.target.checked)} /><i /></span>
  </label>
)

export default function Sozlamalar({ user, go }) {
  const s = useStore()
  const st = s.settings
  const [tab, setTab] = useState('dokon')
  const [flash, setFlash] = useState(false)
  const [pin, setPin] = useState({ a: '', b: '' })
  const [name, setName] = useState(user.name)
  const [backup, setBackup] = useState('')
  const [msg, setMsg] = useState('')
  const ping = () => { setFlash(true); clearTimeout(ping.t); ping.t = setTimeout(() => setFlash(false), 1400) }
  const set = (k, v) => { update((d) => { d.settings[k] = v }); ping() }
  const setIn = (obj, k, v) => { update((d) => { d.settings[obj] = { ...d.settings[obj], [k]: v } }); ping() }
  const say = (t) => { setMsg(t); setTimeout(() => setMsg(''), 3500) }
  const fld = ({ k, label, type = 'text', hint, ph }) => (
    <div><label>{label}</label><input type={type} placeholder={ph} value={st[k] ?? ''} onChange={(e) => set(k, type === 'number' ? +e.target.value : e.target.value)} />{hint && <div className="mut sm" style={{ marginTop: 4 }}>{hint}</div>}</div>
  )
  const exportJson = () => JSON.stringify(s, null, 1)

  return (
    <div className="hq" style={{ gridTemplateColumns: '240px 1fr' }}>
      <div className="card" style={{ padding: 10, position: 'sticky', top: 0 }}>
        {TABS.map(([k, ic, l]) => <button key={k} className={'nav' + (tab === k ? ' on' : '')} style={{ width: '100%' }} onClick={() => setTab(k)}><Ico e={ic} size={18} /><span style={{ fontSize: 14 }}>{l}</span></button>)}
      </div>

      <div className="f" style={{ gap: 14 }}>
        {tab === 'dokon' && <>
          <div className="card f"><h3>🎨 Ilova nomi va logosi</h3>
            <div className="row" style={{ gap: 16, alignItems: 'center' }}>
              <BrandLogo size={84} radius={24} />
              <div className="f" style={{ flex: 1, gap: 8 }}>
                <label className="btn gold" style={{ margin: 0, cursor: 'pointer', textAlign: 'center' }}>🖼 Logo yuklash
                  <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files[0]; if (f) set('logo', await compressLogo(f)); e.target.value = '' }} />
                </label>
                {st.logo && <button className="btn sm red" onClick={() => set('logo', '')}>🗑 Logoni olib tashlash</button>}
              </div>
            </div>
            {fld({ k: "shop", label: "Ilova / do'kon nomi", hint: "Kirish oynasida, menyuda, cheklarda, brauzer sarlavhasida va Telegram hisobotlarida ko'rinadi. Logo: kvadrat, shaffof PNG yaxshi chiqadi" })}
          </div>
          <div className="card f"><h3>🏪 Do'kon ma'lumotlari</h3>
            <div className="row"><div style={{ flex: 1 }}>{fld({ k: "shopPhone", label: "Telefon", ph: "+998 ..." })}</div><div style={{ flex: 1 }}>{fld({ k: "shopAddress", label: "Manzil" })}</div></div>
            {fld({ k: "receiptFooter", label: "Chek oxiridagi yozuv" })}
          </div>
          <div className="card"><h3 style={{ marginBottom: 10 }}>🧾 Chek ko'rinishi</h3>
            <div className="receipt"><pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{`${st.shop}\n${st.shopAddress ? st.shopAddress + '\n' : ''}${st.shopPhone ? 'Tel: ' + st.shopPhone + '\n' : ''}${s.branches[0].name}\nChek #12\nOud Moyli 10 ml — 40 000 so'm\nJami: 40 000 so'm\n${st.receiptFooter}`}</pre></div>
          </div>
          <div className="card f"><h3>🏬 Filiallar</h3><p className="mut sm" style={{ margin: 0 }}>Hozir {s.branches.length} ta filial. Nom, manzil va mudirni tahrirlash yoki yangi filial qo'shish.</p><div><button className="btn" onClick={() => go('filiallar')}>Filiallarni tahrirlash →</button></div></div>
        </>}

        {tab === 'kassa' && <>
          <div className="card"><h3 style={{ marginBottom: 6 }}>💳 To'lov usullari</h3>
            {[['naqd', '💵 Naqd'], ['qr', '📱 Click / QR'], ['karta', '💳 Karta raqami'], ['nasiya', '🧾 Nasiya']].map(([k, l]) => <Toggle key={k} on={st.payMethods?.[k] !== false} onChange={(v) => setIn('payMethods', k, v)} label={l} hint={k === 'nasiya' ? 'Yana xodim huquqlarida ham ruxsat berilishi kerak' : undefined} />)}
          </div>
          <div className="card f"><h3>To'lov rekvizitlari</h3>
            {fld({ k: "qrLink", label: "QR to'lov havolasi", hint: "Kassada shu havoladan QR kod yasaladi" })}
            {fld({ k: "cardNumber", label: "Karta raqami (mijozga ko'rsatiladi)" })}
          </div>
          <div className="card f"><h3>🎁 Bonus va nasiya</h3>
            <Toggle on={st.bonusEnabled !== false} onChange={(v) => set('bonusEnabled', v)} label="Bonus tizimi yoqilgan" />
            {fld({ k: "bonusPercent", label: "Har xariddan bonus (%)", type: "number" })}
            {fld({ k: "maxDiscountPct", label: "Xodim bera oladigan eng katta chegirma (%)", type: "number", hint: "Kassada chegirma shu foizdan oshsa, sotuvni yakunlab bo'lmaydi" })}
            {fld({ k: "nasiyaLimit", label: "Bitta mijoz uchun nasiya limiti (so'm)", type: "number", hint: "0 = cheklanmagan" })}
          </div>
          <div className="card f"><h3>💧 Moyli atir retsepti</h3>
            <p className="mut sm" style={{ margin: 0 }}>Har hajm uchun standart tarkib: moy va ing (suyultiruvchi) miqdori. Sotuvchi kassada har sotuvda o'zgartira oladi (masalan 2,5 yoki 4,6).</p>
            <div className="f" style={{ gap: 8 }}>
              <div className="rrow" style={{ gridTemplateColumns: '70px 1fr 1fr' }}><span className="sm mut">Hajm</span><span className="sm mut">💧 Moy</span><span className="sm mut">🧪 Ing (ml)</span></div>
              {String(st.mlChips || '').split(',').map((x) => +x.trim()).filter((x) => x > 0).map((m) => { const r = recipeFor(st, m); return (
                <div className="rrow" style={{ gridTemplateColumns: '70px 1fr 1fr' }} key={m}><b>{m} ml</b>
                  <input type="number" step="0.1" min="0" value={r.moy} style={{ textAlign: 'left' }} onChange={(e) => { const v = +e.target.value; update((d) => { d.settings.recipes = { ...d.settings.recipes, [m]: { ...recipeFor(d.settings, m), moy: v } } }); ping() }} />
                  <input type="number" step="0.1" min="0" value={r.ing} style={{ textAlign: 'left' }} onChange={(e) => { const v = +e.target.value; update((d) => { d.settings.recipes = { ...d.settings.recipes, [m]: { ...recipeFor(d.settings, m), ing: v } } }); ping() }} /></div>) })}
            </div>
            <div className="row"><div style={{ flex: 1 }}>{fld({ k: 'recipeMoy', label: 'Boshqa hajmlar uchun moy nisbati', type: 'number', hint: 'masalan 0.56 = 56%' })}</div><div style={{ flex: 1 }}>{fld({ k: 'recipeIng', label: 'Ing nisbati', type: 'number', hint: 'masalan 0.6' })}</div></div>
          </div>
          <div className="card f"><h3>🧪 Razliv sozlamalari</h3>
            {fld({ k: "mlChips", label: "Tezkor ml tugmalari", hint: "Vergul bilan: 3,5,10,15,20,30,50,100" })}
            {fld({ k: "mlMax", label: "Bir marta eng ko'p ml", type: "number" })}
          </div>
        </>}

        {tab === 'ombor' && <>
          <div className="card f"><h3>⚠️ Kam qoldiq ogohlantirishi</h3>
            <p className="mut sm" style={{ margin: 0 }}>Qoldiq shu chegaradan pasaysa, kassada va omborda belgilanadi, Telegramga xabar boradi.</p>
            <div className="row"><div style={{ flex: 1 }}>{fld({ k: "lowFlakon", label: "Butun flakon (dona)", type: "number" })}</div><div style={{ flex: 1 }}>{fld({ k: "lowMl", label: "Razliv / moyli (ml)", type: "number" })}</div></div>
          </div>
          <div className="card f"><h3>📦 Ombor bo'limi</h3><p className="mut sm" style={{ margin: 0 }}>Kategoriyalar: moyli atirlar, dubai atirlar, razliv idishlar. Mahsulot qo'shish, tahrirlash, kirim va ko'chirish Ombor bo'limida.</p><div><button className="btn" onClick={() => go('ombor')}>Omborni ochish →</button></div></div>
        </>}

        {tab === 'xodim' && <>
          <div className="card f"><h3>👥 Yangi xodim uchun andozalar</h3>
            {fld({ k: "defaultHourly", label: "Soatbay maosh (so'm)", type: "number", hint: `Hozir: ${money(st.defaultHourly)} / soat` })}
            <Toggle on={st.commissionOn !== false} onChange={(v) => set('commissionOn', v)} label="Xodimga kunlik savdodan haq berish" />
            {fld({ k: "shiftNormalH", label: "Ish kuni normasi (soat)", type: "number", hint: "Shu soatdan keyin xodimga «Ketdim» deb eslatma chiqadi va rahbarga xabar boradi" })}
            {fld({ k: "overtimeRate", label: "Qo'shimcha ish soati haqi (so'm / soat)", type: "number", hint: "Xodim «Qo'shimcha ish soati»ni o'zi yoqsa, normadan keyingi har soat shu narxda to'lanadi. Xodimga alohida narx Xodimlar bo'limida" })}
            {fld({ k: "lunchPay", label: "Obed puli (har ish kuniga, so'm)", type: "number", hint: "Xodim ishga kelgan kuni uchun beriladi. 0 bo'lsa berilmaydi" })}
            {fld({ k: "commissionPct", label: "Xodim haqi (kunlik savdo jamidan, %)", type: "number", hint: "Har bir xodim o'z savdosi jamidan shu foizni oladi. Xodimning o'ziga alohida foiz Xodimlar bo'limida beriladi" })}
            <div><label>Yangi xodimga boshlang'ich rol</label><select value={st.defaultRoleId} onChange={(e) => set('defaultRoleId', e.target.value)}>{(st.roles || []).map((r) => <option key={r.id} value={r.id}>{r.icon} {r.name}</option>)}</select></div>
          </div>
          <div className="card"><h3 style={{ marginBottom: 6 }}>⏱ Ish vaqti</h3>
            <Toggle on={!!st.geoBlock} onChange={(v) => set('geoBlock', v)} label="Do'kondan uzoqda bo'lsa 'Ishga keldim'ni to'sish" hint="O'chiq bo'lsa ishga keladi, lekin rahbarga ⚠️ ogohlantirish boradi. Do'kon joylashuvi Filiallar bo'limida kiritiladi" />
            <Toggle on={st.sendLocation !== false} onChange={(v) => set('sendLocation', v)} label="'Ishga keldim' bosilganda joylashuvni rahbarga yuborish" />
          </div>
          <div className="card f"><h3>Tezkor o'tish</h3><div className="row wrap">
            <button className="btn" onClick={() => go('xodimlar')}>👥 Xodimlar</button><button className="btn" onClick={() => go('huquqlar')}>🔐 Huquqlar</button><button className="btn" onClick={() => go('smenalar')}>🗓️ Smenalar</button><button className="btn" onClick={() => go('vazifalar')}>✅ Vazifalar</button>
          </div></div>
        </>}

        {tab === 'bolim' && <>
          <div className="card"><h3 style={{ marginBottom: 6 }}>🧩 Bo'limlarni yoqish / o'chirish</h3><p className="mut sm" style={{ marginTop: 0 }}>O'chirilgan bo'lim rahbar va xodim panelidan yashiriladi. Ma'lumot saqlanib qoladi.</p>
            {[['vazifalar', '✅ Vazifalar'], ['qoidalar', '📜 Qoidalar'], ['smenalar', '🗓️ Smenalar'], ['telegram', '✈️ Telegram bot']].map(([k, l]) => <Toggle key={k} on={st.modules?.[k] !== false} onChange={(v) => setIn('modules', k, v)} label={l} />)}
          </div>
          <div className="card"><h3 style={{ marginBottom: 10 }}>Barcha bo'limlarni tahrirlash</h3>
            <div className="grid g4" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(180px,100%),1fr))' }}>
              {[['nazorat', '🛡️', 'Savdo nazorati'], ['filiallar', '🏬', 'Filiallar'], ['xodimlar', '👥', 'Xodimlar'], ['huquqlar', '🔐', 'Huquqlar'], ['ombor', '📦', 'Ombor'], ['hisobot', '📊', 'Hisobotlar'], ['vazifalar', '✅', 'Vazifalar'], ['qoidalar', '📜', 'Qoidalar'], ['smenalar', '🗓️', 'Smenalar'], ['telegram', '✈️', 'Telegram bot']].filter(([k]) => st.modules?.[k] !== false).map(([k, ic, l]) => <button key={k} className="tile" onClick={() => go(k)}><span className="ic">{ic}</span><b>{l}</b><span className="sm gold">Ochish →</span></button>)}
            </div>
          </div>
        </>}

        {tab === 'xavf' && <>
          <div className="card f"><h3>👑 Rahbar profili</h3>
            <div><label>Ism</label><input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="row"><div style={{ flex: 1 }}><label>Yangi PIN (4 raqam)</label><input type="password" inputMode="numeric" maxLength="4" value={pin.a} onChange={(e) => setPin({ ...pin, a: e.target.value.replace(/\D/g, '') })} /></div>
              <div style={{ flex: 1 }}><label>PIN takrori</label><input type="password" inputMode="numeric" maxLength="4" value={pin.b} onChange={(e) => setPin({ ...pin, b: e.target.value.replace(/\D/g, '') })} /></div></div>
            <div className="row"><button className="btn gold" onClick={() => {
              if (!name.trim()) return say('Ismni kiriting')
              if (pin.a || pin.b) { if (pin.a.length !== 4 || pin.a !== pin.b) return say('PIN 4 raqam va ikkalasi bir xil bo\'lishi kerak') }
              update((d) => { const u = d.users.find((x) => x.id === user.id); u.name = name.trim(); if (pin.a) u.pin = pin.a })
              setPin({ a: '', b: '' }); say('✓ Saqlandi')
            }}>💾 Saqlash</button><span className="sm">{msg}</span></div>
          </div>
          <div className="card f"><h3>🔒 Avto-qulf</h3>{fld({ k: "lockMin", label: "Harakatsizlikdan keyin PIN so'rash (daqiqa)", type: "number" })}</div>
        </>}

        {tab === 'royxat' && <div className="card"><h3 style={{ marginBottom: 6 }}>✨ Ko'rinish</h3>
          <Toggle on={st.animations !== false} onChange={(v) => set('animations', v)} label="Animatsiyalar" hint="Sekin telefon yoki planshetda o'chirib qo'yish mumkin" />
        </div>}

        {tab === 'data' && <>
          <div className="card f"><h3>☁️ Sinxronizatsiya</h3>
            <p className="mut sm" style={{ margin: 0 }}>{syncEnabled ? `Supabase ulangan (holat: ${getSyncStatus()}). Ma'lumotlar barcha qurilmada bir xil.` : "Hozir lokal rejim: ma'lumot shu brauzerda saqlanadi. Ko'p qurilma uchun Supabase ulang (README)."}</p>
          </div>
          <div className="card f"><h3>💾 Zaxira nusxa</h3>
            <div className="row wrap">
              <button className="btn gold" onClick={() => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' })); a.download = `atir-pos-zaxira-${new Date().toISOString().slice(0, 10)}.json`; a.click() } catch { say("Yuklab bo'lmadi, 'Nusxa olish' dan foydalaning") } }}>⬇️ Yuklab olish</button>
              <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(exportJson()); say('✓ Nusxa olindi') } catch { setBackup(exportJson()); say("Quyidagi matnni qo'lda nusxalang") } }}>📋 Nusxa olish</button>
            </div>
            <div><label>Zaxiradan tiklash (JSON matnini shu yerga qo'ying yoki fayl tanlang)</label>
              <textarea rows="4" value={backup} onChange={(e) => setBackup(e.target.value)} />
              <div className="row wrap" style={{ marginTop: 8 }}>
                <label className="btn" style={{ margin: 0, cursor: 'pointer' }}>📁 Fayl tanlash<input type="file" accept="application/json,.json" hidden onChange={async (e) => e.target.files[0] && setBackup(await e.target.files[0].text())} /></label>
                <button className="btn gold" disabled={!backup.trim()} onClick={() => { try { const o = JSON.parse(backup); if (!o.users || !o.settings) throw 0; if (!confirm("Joriy ma'lumot almashtiriladi. Davom etasizmi?")) return; replaceState(o); setBackup(''); say('✓ Tiklandi') } catch { say("Noto'g'ri fayl") } }}>♻️ Tiklash</button>
              </div>
            </div>
            <span className="sm">{msg}</span>
          </div>
          <div className="card f"><h3 className="red">⚠️ Xavfli zona</h3><p className="mut sm" style={{ margin: 0 }}>Barcha savdo, ombor, xodim va sozlamalar o'chadi.</p>
            <div><button className="btn red" onClick={() => { if (confirm("BARCHA ma'lumot o'chadi. Davom etasizmi?")) { try { localStorage.clear() } catch {} location.reload() } }}>Hamma ma'lumotni tozalash</button></div></div>
        </>}
      </div>
      {flash && <div className="toast">✓ Saqlandi</div>}
    </div>
  )
}
