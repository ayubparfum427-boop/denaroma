import { useState } from 'react'
import { useStore, update, tg, money, fmtDate, branchName } from '../store.js'
import { totalRows, totalText, sellerText, sendSeller, sendTotal, reportReady, dayStart } from '../reports.js'

export default function Telegram() {
  const s = useStore()
  const st = s.settings
  const [msg, setMsg] = useState('')
  const set = (k, v) => update((d) => { d.settings[k] = v })
  const test = async () => { const ok = await tg(st.bossBotToken, st.bossChatId, `✅ ${st.shop || 'Atir POS'}: test xabar`); setMsg(ok ? 'Yuborildi ✓' : 'Xato: token yoki chat ID noto\'g\'ri') ; setTimeout(() => setMsg(''), 4000) }
  const [day, setDay] = useState(0)
  const [rmsg, setRmsg] = useState('')
  const from = dayStart() - day * 864e5
  const rows = totalRows(s, from, from + 864e5)
  const tot = (k) => rows.reduce((a, r) => a + r[k], 0)
  const flash = (m) => { setRmsg(m); setTimeout(() => setRmsg(''), 4000) }
  const testR = async () => { const ok = await tg(st.reportBotToken, st.reportChatId, `✅ ${st.shop || 'Atir POS'} hisobot boti: test xabar`); flash(ok ? 'Yuborildi ✓' : "Xato: token yoki chat ID noto'g'ri") }
  const T = ({ k, label }) => <label className="row" style={{ cursor: 'pointer', margin: 0, color: 'var(--txt)', fontSize: 14 }}><input type="checkbox" style={{ width: 18 }} checked={!!st[k]} onChange={(e) => set(k, e.target.checked)} />{label}</label>
  return (
    <div className="grid g2">
      <div className="card f"><h3>👑 Rahbar boti</h3>
        <div><label>Bot tokeni (@BotFather)</label><input value={st.bossBotToken} onChange={(e) => set('bossBotToken', e.target.value)} /></div>
        <div><label>Rahbar chat ID</label><input value={st.bossChatId} onChange={(e) => set('bossChatId', e.target.value)} /></div>
        <div className="row"><button className="btn gold" onClick={test}>Test xabar yuborish</button><span className="sm">{msg}</span></div>
      </div>
      <div className="card f"><h3>🔔 Rahbarga nima haqida xabar kelsin</h3>
        <T k="notifyShift" label="Xodim ishga keldi / ketdi (joylashuv bilan)" />
        <T k="notifySale" label="Har bir sotuv" />
        <T k="notifyTask" label="Vazifa bajarilganda" />
        <T k="notifyLowStock" label="Ombor kamayganda (1 flakondan kam)" />
        <T k="notifyTransfer" label="Ombor/filial ko'chirmasi yaratilganda" />
        <T k="notifyExpense" label="Filial rahbari xarajat kiritganda / tahrirlaganda" />
      </div>
      <div className="card f"><h3>🧾 Mijoz boti</h3>
        <div><label>Bot tokeni (chek yuborish uchun)</label><input value={st.custBotToken} onChange={(e) => set('custBotToken', e.target.value)} /></div>
        <p className="mut sm" style={{ margin: 0 }}>Mijoz kartasiga Telegram ID kiritilsa, kassadan chekni botga yuborish mumkin.</p>
      </div>
      <div className="card f"><h3>📊 Hisobot boti</h3>
        <p className="mut sm" style={{ margin: 0 }}>Har bir sotuvchining kunlik hisobotini va barcha xodimlar savdosining jamlanmasini yuboradi. Chat ID sifatida guruh yoki kanalni ham ko'rsatish mumkin (botni u yerga admin qiling).</p>
        <div><label>Bot tokeni (@BotFather)</label><input value={st.reportBotToken} onChange={(e) => set('reportBotToken', e.target.value)} /></div>
        <div><label>Hisobot chat/guruh/kanal ID</label><input value={st.reportChatId} onChange={(e) => set('reportChatId', e.target.value)} /></div>
        <T k="reportSeller" label="Xodim ishni tugatganda uning kunlik hisoboti avtomatik yuborilsin" />
        <T k="reportAuto" label="Belgilangan vaqtda kunlik jamlanma va qolgan hisobotlar avtomatik yuborilsin" />
        <div className="row"><label style={{ margin: 0 }}>Vaqt:</label><input type="time" style={{ width: 130 }} value={st.reportTime || '21:00'} onChange={(e) => set('reportTime', e.target.value)} /></div>
        <div className="row wrap"><button className="btn" onClick={testR}>Test xabar</button>
          <button className="btn gold" disabled={!reportReady(s)} onClick={async () => flash((await sendTotal(s)) ? 'Jamlanma yuborildi ✓' : 'Xato')}>📊 Jamlanmani hozir yuborish</button>
          <button className="btn" disabled={!reportReady(s)} onClick={async () => { let n = 0; for (const r of rows) if (r.n || r.hours) { if (await sendSeller(s, r.u)) n++ } flash(`${n} ta hisobot yuborildi`) }}>👤 Hamma sotuvchi hisoboti</button>
          <span className="sm">{rmsg}</span></div>
        <div className="mut sm">Avtomatik yuborish ilova ochiq turgan qurilmada ishlaydi. Ilova yopiq bo'lsa ham kafolatli yuborish uchun serverda (cron) jadval kerak, bu haqida README'da.</div>
      </div>
      <div className="card" style={{ gridColumn: '1 / -1' }}>
        <div className="row between wrap"><h3>👥 Xodimlar savdosi jamlanmasi</h3>
          <div className="tabs">{[[0, 'Bugun'], [1, 'Kecha'], [2, '2 kun oldin']].map(([d, l]) => <button key={d} className={'tab' + (day === d ? ' on' : '')} onClick={() => setDay(d)}>{l}</button>)}</div></div>
        <div style={{ overflowX: 'auto' }}><table><thead><tr><th>#</th><th>Xodim</th><th>Filial</th><th>Kelgan</th><th>Xarid</th><th>%</th><th>Savdo</th><th>O'rtacha chek</th><th>Naqd</th><th>Click/QR</th><th>Karta</th><th>Nasiya</th><th>Chegirma</th><th>Chegaradan arzon</th></tr></thead><tbody>
          {rows.map((r, i) => <tr key={r.u.id}><td>{i + 1}</td><td><b>{r.u.name}</b></td><td className="sm">{branchName(s, r.u.branchId)}</td><td>{r.visits || '—'}</td><td>{r.n}</td><td>{r.conv != null ? <span className={'tag ' + (r.conv >= 60 ? 'g' : 'r')}>{r.conv}%</span> : '—'}</td><td className="gold"><b>{money(r.sum)}</b></td><td>{money(r.avg)}</td><td>{money(r.pays.naqd || 0)}</td><td>{money(r.pays.qr || 0)}</td><td>{money(r.pays.karta || 0)}</td><td>{money(r.pays.nasiya || 0)}</td><td className="red">{r.disc ? '−' + money(r.disc) : '—'}</td><td className="red">{r.below ? '−' + money(r.below) : '—'}</td></tr>)}
          {!rows.length && <tr><td colSpan="14" className="mut">Bu kun savdo yo'q</td></tr>}
          {rows.length > 0 && <tr><td /><td><b>Jami</b></td><td /><td><b>{tot('visits') || '—'}</b></td><td><b>{tot('n')}</b></td><td>{tot('visits') ? <b>{Math.min(100, Math.round((tot('n') / tot('visits')) * 100))}%</b> : '—'}</td><td className="gold"><b>{money(tot('sum'))}</b></td><td><b>{money(tot('n') ? Math.round(tot('sum') / tot('n')) : 0)}</b></td><td><b>{money(rows.reduce((a, r) => a + (r.pays.naqd || 0), 0))}</b></td><td><b>{money(rows.reduce((a, r) => a + (r.pays.qr || 0), 0))}</b></td><td><b>{money(rows.reduce((a, r) => a + (r.pays.karta || 0), 0))}</b></td><td><b>{money(rows.reduce((a, r) => a + (r.pays.nasiya || 0), 0))}</b></td><td className="red">−{money(tot('disc'))}</td><td className="red">{tot('below') ? '−' + money(tot('below')) : ''}</td></tr>}
        </tbody></table></div>
        <details style={{ marginTop: 12 }}><summary className="mut sm" style={{ cursor: 'pointer' }}>Botga boradigan xabar ko'rinishi</summary><pre className="receipt" style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>{totalText(s, from, from + 864e5)}{rows[0] ? '\n\n— — —\n\n' + sellerText(s, rows[0].u, from, from + 864e5) : ''}</pre></details>
        {(s.reportLog || []).length > 0 && <div style={{ marginTop: 12 }}><div className="mut sm" style={{ marginBottom: 4 }}>Oxirgi yuborilganlar</div>{[...s.reportLog].reverse().slice(0, 6).map((x) => <div key={x.id} className="row between sm" style={{ padding: '3px 0', borderTop: '1px dashed var(--line)' }}><span>{x.kind.startsWith('jamlanma') ? '📊 Jamlanma' : '👤 ' + (s.users.find((u) => u.id === x.userId)?.name || '')}{x.kind.endsWith('auto') ? ' · avto' : ''}</span><span className="mut">{fmtDate(x.date)} · {x.ok ? '✓' : '✗ xato'}</span></div>)}</div>}
      </div>
      <div className="card"><h3>Qanday ulanadi?</h3>
        <ol className="mut sm" style={{ lineHeight: 1.8, paddingLeft: 18 }}>
          <li>Telegram'da @BotFather orqali bot yarating va tokenni oling.</li>
          <li>Botga /start yozing.</li>
          <li>@userinfobot orqali o'zingizning chat ID'ingizni bilib oling.</li>
          <li>Token va ID'ni shu yerga kiriting, "Test xabar" bosing.</li>
        </ol>
      </div>
    </div>
  )
}
