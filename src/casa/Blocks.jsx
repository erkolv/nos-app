import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'
import qrcode from 'qrcode-generator'
import { GlassButton, GlassSlideToConfirm } from '@/components/liquid-glass'
import { C, Modal, Toggle } from '../components/ui'
import { casaApi, hashPin, WMO, PIN_LEN, setKiosk } from '../lib/casa'
import { WxArt, WX_BG, wxKind, isDay } from './Wx'
import { gateOf, camsOf, lightsOf } from './useCasa'
import PinPad from './PinPad'

export const Tile = ({ children, className = '', style }) => <div className={`gl casa-rise ${className}`} style={style}>{children}</div>
const Btn = ({ children, onClick, disabled, variant = 'primary', size, style }) => (variant === 'ghost'
  ? <button disabled={disabled} onClick={onClick} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, fontSize: 13, color: 'rgba(17,17,17,.5)', padding: '8px 4px', ...style }}>{children}</button>
  : <GlassButton material={variant === 'primary' ? 'tinted' : 'clear'} className={variant === 'primary' ? 'bg-neutral-900 text-white' : ''} size={size === 'sm' ? 'sm' : 'md'} disabled={disabled} onClick={onClick} style={style}>{children}</GlassButton>)
const Input = ({ value, onChange, placeholder, onKeyDown }) => <input className="gl-in" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} onKeyDown={onKeyDown} />
const lab = { fontSize: 15, fontWeight: 600, color: '#111', marginBottom: 16, letterSpacing: '-.2px' }
const Ico = ({ d, size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
export const I = {
  lock: <Ico d={<><rect x="5" y="10.5" width="14" height="9.5" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>} />,
  unlock: <Ico d={<><rect x="5" y="10.5" width="14" height="9.5" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 7.6-1.7" /></>} />,
  cam: <Ico d={<><rect x="3" y="6.5" width="13" height="11" rx="3" /><path d="M16 10.5l5-2.5v8l-5-2.5" /></>} />,
  spark: <Ico d={<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />} />,
  paw: <Ico d={<><circle cx="6" cy="11" r="1.8" /><circle cx="10" cy="6.5" r="1.8" /><circle cx="14" cy="6.5" r="1.8" /><circle cx="18" cy="11" r="1.8" /><path d="M12 12c-3 0-5 2.5-5 4.5 0 1.5 1.5 2.5 3 2 1.2-.4 1.4-.5 2-.5s.8.1 2 .5c1.5.5 3-.5 3-2 0-2-2-4.5-5-4.5z" /></>} />,
  bulb: <Ico d={<><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" /></>} />,
  mic: <Ico d={<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>} />,
  wifi: <Ico d={<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.6 16a5 5 0 0 1 6.8 0M12 19.5h.01" />} />,
}

// ─── CLIMA ───────────────────────────────────────────────────────────────────
export function ClimaCard({ weather: w, big }) {
  if (!w) return <Tile style={{ minHeight: 120 }}><div style={{ ...lab }}>Tempo agora</div><div style={{ fontSize: 13, color: 'rgba(17,17,17,.5)' }}>Sem dados de clima agora.</div></Tile>
  const kind = wxKind(w.weather_code, isDay(w))
  return (
    <div className="casa-rise" style={{ position: 'relative', overflow: 'hidden', borderRadius: 24, padding: big ? '24px 26px' : 18, marginBottom: 10, color: '#fff', background: WX_BG[kind], minHeight: big ? 190 : 150, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', boxShadow: '0 10px 30px rgba(20,30,60,.16)' }}>
      <WxArt kind={kind} />
      <div style={{ position: 'relative', fontSize: big ? 76 : 64, fontWeight: 200, letterSpacing: '-3px', lineHeight: 1 }}>{Math.round(w.temperature_2m)}°</div>
      <div style={{ position: 'relative', fontSize: 13, fontWeight: 600, marginTop: 6, opacity: .92 }}>
        {WMO(w.weather_code)}{w.max != null ? ` · Máx ${Math.round(w.max)}° · Mín ${Math.round(w.min)}°` : ''}
        <br />Sensação {Math.round(w.apparent_temperature)}° · Umidade {w.relative_humidity_2m}%
      </div>
    </div>
  )
}

// ─── SEGURANÇA: portão e câmeras ─────────────────────────────────────────────
function CamModal({ cam, onClose }) {
  const ref = useRef(null)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let hls, dead = false
    ;(async () => {
      try {
        const j = await casaApi('tuya?action=stream&id=' + encodeURIComponent(cam.id))
        if (dead) return
        const v = ref.current
        if (Hls.isSupported()) {
          hls = new Hls({ lowLatencyMode: true })
          hls.on(Hls.Events.ERROR, (_e, d) => { if (d.fatal && !dead) setErr('Não consegui abrir o vídeo agora. Tente de novo em instantes.') })
          hls.loadSource(j.url); hls.attachMedia(v)
        } else if (v.canPlayType('application/vnd.apple.mpegurl')) v.src = j.url
        else setErr('Este navegador não toca esse tipo de vídeo.')
        setLoading(false)
      } catch (e) { if (!dead) { setErr(e.message + ' (confira se o serviço IoT Video Live Stream está ativo no projeto Tuya)'); setLoading(false) } }
    })()
    return () => { dead = true; if (hls) hls.destroy() }
  }, [cam.id])
  return (
    <Modal open onClose={onClose} title={cam.name} maxWidth={760}>
      <div style={{ background: '#0E0E0C', borderRadius: 18, overflow: 'hidden', aspectRatio: '16/9', display: 'grid', placeItems: 'center', marginBottom: 14, color: '#cfd3dc', fontSize: 13, textAlign: 'center' }}>
        {err ? <div style={{ padding: 20, lineHeight: 1.5 }}>{err}</div> : <video ref={ref} autoPlay muted playsInline controls style={{ width: '100%', height: '100%', background: '#000' }} />}
        {loading && !err && <div style={{ position: 'absolute' }}>Conectando à câmera…</div>}
      </div>
      <Btn onClick={onClose} style={{ width: '100%', justifyContent: 'center' }}>Fechar</Btn>
    </Modal>
  )
}

export function SegurancaCard({ devices, house, reload, toast, devErr }) {
  const g = gateOf(devices), cams = camsOf(devices)
  const [cam, setCam] = useState(null)
  const [pin, setPin] = useState(false)
  const wait = useRef(null) // resolve/reject do deslize enquanto o código é digitado
  if (!g && !cams.length) {
    return (
      <Tile>
        <div style={lab}>Segurança</div>
        <div style={{ fontSize: 13, color: 'rgba(17,17,17,.5)', lineHeight: 1.5 }}>
          {devErr || 'Nenhuma câmera ou portão encontrado na conta Tuya. Abra o painel /admin para ver os dispositivos e escolher o portão.'}
        </div>
      </Tile>
    )
  }
  const st = !g ? null : g.aberto === true ? { t: 'aberto', c: C.err } : g.aberto === false ? { t: 'trancado', c: '#1f9d55' } : { t: 'sem sensor', c: C.muted }

  async function abrir(code) {
    try {
      await casaApi('tuya?action=gate_open', { method: 'POST', body: JSON.stringify({ pin: code }) })
      toast('Portão acionado'); [3000, 9000, 20000].forEach((ms) => setTimeout(reload, ms))
      return true
    } catch (e) { return e.message }
  }
  function cancelPin() { setPin(false); wait.current?.rej(new Error('cancelado')); wait.current = null }
  return (
    <Tile>
      <div style={{ ...lab, display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ color: 'rgba(17,17,17,.5)', display: 'grid' }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg></span>Segurança</div>
      {g && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: cams.length ? 14 : 0 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 600, color: st.c, letterSpacing: '-.01em' }}>{g.name} {st.t}</div>
            <div style={{ fontSize: 13.5, color: 'rgba(17,17,17,.5)', marginTop: 6 }}>{g.online ? (g.aberto == null ? 'Sem sensor de estado configurado' : 'Lido pelo sensor do portão') : 'Sem conexão com o portão'}</div>
          </div>
        </div>
      )}
      {g && (
        <div style={{ marginTop: 16, marginBottom: cams.length ? 16 : 0 }}>
          {/* o deslize é o gesto; o código de segurança continua obrigatório e é conferido no servidor */}
          <GlassSlideToConfirm
            size="md" fillClassName="bg-neutral-900 text-white" disabled={!g.online}
            pendingLabel="Digite o código" successLabel="Portão acionado" errorLabel="Cancelado, deslize de novo" resetAfter={3200}
            onConfirm={() => new Promise((res, rej) => {
              if (!house.pin_hash) { toast('Crie o código de segurança em Ajustes da casa'); rej(new Error('sem código')); return }
              wait.current = { res, rej }; setPin(true)
            })}
          >
            Deslize para abrir o portão
          </GlassSlideToConfirm>
        </div>
      )}
      {cams.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 12, marginTop: g ? 4 : 0 }}>
          {cams.map((c) => (
            <button key={c.id} className="casa-pop" onClick={() => c.online && setCam(c)} style={{ border: 'none', cursor: c.online ? 'pointer' : 'default', textAlign: 'left', fontFamily: 'inherit', position: 'relative', overflow: 'hidden', borderRadius: 22, padding: 14, minHeight: 104, display: 'flex', flexDirection: 'column', gap: 3, justifyContent: 'flex-end', color: '#fff', background: 'linear-gradient(160deg,#2B3140,#4A5266)', boxShadow: '0 8px 22px rgba(20,25,40,.2)', opacity: c.online ? 1 : .8 }}>
              <span style={{ position: 'absolute', top: 12, left: 14, opacity: .9 }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6.5" width="13" height="11" rx="3" /><path d="M16 10.5l5-2.5v8l-5-2.5" /></svg></span>
              <b style={{ fontSize: 15, fontWeight: 600 }}>{c.name}</b>
              <small style={{ fontSize: 12, opacity: .75, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}><i className={c.online ? 'casa-live' : ''} style={{ width: 7, height: 7, borderRadius: '50%', background: c.online ? '#FF453A' : '#9aa' }} />{c.online ? 'Ao vivo' : 'Sem conexão'}</small>
            </button>
          ))}
        </div>
      )}
      {cam && <CamModal cam={cam} onClose={() => setCam(null)} />}
      <Modal open={pin} onClose={cancelPin}>
        <PinPad title="Abrir o portão" onCancel={cancelPin} onDone={async (code) => { if ((await hashPin(code)) !== house.pin_hash) return 'Código incorreto'; const r = await abrir(code); if (r === true) { setPin(false); wait.current?.res(); wait.current = null } return r }} />
      </Modal>
    </Tile>
  )
}

// ─── LUZES ───────────────────────────────────────────────────────────────────
export function LuzesCard({ devices, devErr, setSwitch, toast }) {
  const list = lightsOf(devices).flatMap((d) => d.switches.map((s, i) => ({ id: d.id, code: s.code, on: s.value, online: d.online, name: d.switches.length > 1 ? `${d.name} ${i + 1}` : d.name })))
  const on = list.filter((x) => x.on).length
  async function all(v) { for (const x of list) if (x.online && x.on !== v) setSwitch(x.id, x.code, v).catch((e) => toast(e.message)) }
  return (
    <Tile>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div style={{ ...lab, marginBottom: 0 }}>Casa · {on} {on === 1 ? 'ligada' : 'ligadas'}</div>
        {list.length > 0 && <Btn size="sm" variant="secondary" onClick={() => all(!on)}>{on ? 'Apagar tudo' : 'Ligar tudo'}</Btn>}
      </div>
      {devErr ? <div style={{ fontSize: 13, color: 'rgba(17,17,17,.5)' }}>{devErr}</div> : !list.length ? <div style={{ fontSize: 13, color: 'rgba(17,17,17,.5)' }}>Nenhum interruptor na conta Tuya.</div> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 14 }}>
          {list.map((x) => (
            <button key={x.id + x.code} className={`gl-dev ${x.on ? 'on' : ''}`} disabled={!x.online} onClick={() => setSwitch(x.id, x.code, !x.on).catch((e) => toast(e.message))}>
              <span className="ic">{I.bulb}</span>
              <span><b>{x.name}</b><small>{x.online ? (x.on ? 'Ligado' : 'Desligado') : 'Sem conexão'}</small></span>
            </button>
          ))}
        </div>
      )}
    </Tile>
  )
}

// ─── VALENTIM ────────────────────────────────────────────────────────────────
export function ValentimCard({ pet, pStatus: p, feed, unfeed, toast }) {
  if (!pet) return <Tile><div style={lab}>Pet</div><div style={{ fontSize: 13, color: 'rgba(17,17,17,.5)' }}>Cadastre o pet em Mais para acompanhar as refeições.</div></Tile>
  const cor = p.tom === 'late' ? C.err : p.tom === 'ok' ? '#1f9d55' : C.black
  return (
    <Tile>
      <div style={lab}>{pet.name}</div>
      <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: '-1px', color: cor }}>{p.titulo}</div>
      <div style={{ fontSize: 12, color: 'rgba(17,17,17,.5)', marginTop: 3 }}>{p.sub}{p.ultTxt ? <><br />{p.ultTxt}</> : null}</div>
      <div style={{ display: 'flex', gap: 6, margin: '12px 0' }}>
        {p.slots.map((h, i) => (
          <span key={h} style={{ fontSize: 11, fontWeight: 800, padding: '4px 10px', borderRadius: 100, background: i < p.n ? '#E3F6EA' : i < p.passados ? '#FEE8E2' : 'rgba(14,14,12,.06)', color: i < p.n ? '#1f9d55' : i < p.passados ? C.err : C.muted }}>{i < p.n ? '✓ ' : ''}{h}</span>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Btn onClick={async () => { await feed(); toast(`${pet.name} anotado`) }}>Já dei comida</Btn>
        {p.n > 0 && <Btn variant="ghost" size="sm" onClick={unfeed}>Desfazer último</Btn>}
      </div>
    </Tile>
  )
}

// ─── JARVIS (chat) ───────────────────────────────────────────────────────────
export function JarvisSheet({ open, onClose, casa, kiosk, who }) {
  const [msgs, setMsgs] = useState([])
  const [txt, setTxt] = useState('')
  const [busy, setBusy] = useState(false)
  const [rec, setRec] = useState(false)
  const [speak, setSpeak] = useState(() => { try { return localStorage.getItem('nos_jarvis_voz') === '1' } catch { return false } })
  const end = useRef(null)
  const recog = useRef(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, busy])
  function fechar() { setMsgs([]); recog.current?.stop?.(); window.speechSynthesis?.cancel?.(); onClose() }

  async function send(t = txt) {
    t = t.trim(); if (!t || busy) return
    const next = [...msgs, { role: 'user', content: t }]
    setMsgs(next); setTxt(''); setBusy(true)
    try {
      const w = casa.weather
      const j = await casaApi('jarvis', { method: 'POST', body: JSON.stringify({ messages: next, kiosk, clima: w ? { temp: w.temperature_2m, umidade: w.relative_humidity_2m, condicao: WMO(w.weather_code) } : null }) })
      setMsgs([...next, { role: 'assistant', content: j.reply }])
      await casa.runActions(j.actions)
      if (speak && 'speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(j.reply); u.lang = 'pt-BR'; speechSynthesis.cancel(); speechSynthesis.speak(u) }
    } catch (e) { setMsgs([...next, { role: 'assistant', content: 'Não consegui agora: ' + e.message }]) }
    setBusy(false)
  }
  function mic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return alert('Este navegador não tem reconhecimento de voz.')
    if (rec) { recog.current?.stop(); return }
    const r = new SR(); r.lang = 'pt-BR'; r.interimResults = false
    r.onresult = (e) => send(e.results[0][0].transcript)
    r.onend = () => setRec(false); r.onerror = () => setRec(false)
    recog.current = r; setRec(true); r.start()
  }
  const bubble = (m) => ({ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '84%', padding: '10px 14px', borderRadius: 18, fontSize: 14, lineHeight: 1.45, background: m.role === 'user' ? C.black : 'rgba(14,14,12,.06)', color: m.role === 'user' ? C.lime : C.black, whiteSpace: 'pre-wrap' })
  return (
    <Modal open={open} onClose={fechar} title="Jarvis">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '-10px 0 12px' }}>
        <span style={{ fontSize: 12, color: 'rgba(17,17,17,.5)' }}>Falando com {kiosk ? 'a casa' : who}</span>
        <Toggle checked={speak} onChange={() => setSpeak((v) => { try { localStorage.setItem('nos_jarvis_voz', v ? '0' : '1') } catch { /* sem storage */ } return !v })} label="Voz" />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 180, maxHeight: '45vh', overflowY: 'auto', marginBottom: 12 }}>
        {!msgs.length && <div className="casa-msg" style={bubble({ role: 'assistant' })}>Oi{kiosk ? '' : ', ' + who}. Pode pedir pra ligar ou apagar alguma coisa, anotar que o {casa.pet?.name || 'pet'} comeu, deixar um recado ou perguntar da agenda.</div>}
        {msgs.map((m, i) => <div key={i} className="casa-msg" style={bubble(m)}>{m.content}</div>)}
        {busy && <div style={{ ...bubble({ role: 'assistant' }), display: 'flex', gap: 4 }}>{[0, 1, 2].map((i) => <i key={i} className="casa-dot" style={{ width: 5, height: 5, borderRadius: '50%', background: C.muted, animationDelay: `${i * 0.15}s` }} />)}</div>}
        <div ref={end} />
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={mic} className="casa-pop" aria-label="Falar" style={{ width: 44, height: 44, borderRadius: '50%', border: 'none', cursor: 'pointer', background: rec ? C.err : 'rgba(14,14,12,.06)', color: rec ? '#fff' : C.black, display: 'grid', placeItems: 'center', flexShrink: 0 }}>{I.mic}</button>
        <Input value={txt} onChange={setTxt} placeholder="Fale ou escreva…" onKeyDown={(e) => e.key === 'Enter' && send()} />
        <Btn onClick={() => send()} disabled={busy || !txt.trim()}>Enviar</Btn>
      </div>
    </Modal>
  )
}

// ─── AJUSTES DA CASA: código, horários do pet, Wi-Fi ─────────────────────────
export function AjustesCard({ casa, toast }) {
  const { house, saveHouse } = casa
  const [pinOpen, setPinOpen] = useState(false)
  const [slots, setSlots] = useState(house.pet_slots.join(', '))
  const [wifi, setWifi] = useState(() => { try { return JSON.parse(localStorage.getItem('nos_wifi') || 'null') || { ssid: '', senha: '' } } catch { return { ssid: '', senha: '' } } })
  const [showPass, setShowPass] = useState(false)
  const [showQR, setShowQR] = useState(false)
  const [edit, setEdit] = useState(false)

  async function saveSlots() {
    const v = slots.split(/[,\s]+/).filter(Boolean)
    if (!v.length || !v.every((x) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(x))) return toast('Use horários como 08:00, 19:00')
    try { await saveHouse({ pet_slots: v.map((x) => x.padStart(5, '0')).sort() }); toast('Horários salvos') } catch (e) { toast(e.message) }
  }
  const qr = () => {
    const esc = (s) => String(s).replace(/([\\;,:"])/g, '\\$1')
    const q = qrcode(0, 'M'); q.addData(`WIFI:T:WPA;S:${esc(wifi.ssid)};P:${esc(wifi.senha)};;`); q.make()
    return <div style={{ background: '#fff', padding: 14, borderRadius: 18, display: 'inline-block', marginTop: 12, border: `1px solid ${C.border}` }} dangerouslySetInnerHTML={{ __html: q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replace('<svg', '<svg style="width:180px;height:180px;display:block"') }} />
  }
  const row = { display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderTop: `1px solid ${C.border}`, fontSize: 14, fontWeight: 600 }
  return (
    <Tile>
      <div style={lab}>Ajustes da casa</div>

      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>Código de segurança</div>
      <div style={{ fontSize: 12, color: 'rgba(17,17,17,.5)', marginBottom: 10 }}>Pedido para abrir o portão e para sair do modo Jarvis. Vale para você e para o par.</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
        <Btn variant="secondary" size="sm" onClick={() => setPinOpen(true)}>{house.pin_hash ? 'Trocar código' : 'Criar código'}</Btn>
        <Btn size="sm" disabled={!house.pin_hash} onClick={() => setKiosk(true)}>{I.spark}Ativar modo Jarvis</Btn>
      </div>

      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>Horários de comida</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
        <Input value={slots} onChange={setSlots} placeholder="08:00, 19:00" /><Btn size="sm" onClick={saveSlots}>Salvar</Btn>
      </div>

      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>Wi-Fi da casa</div>
      {wifi.ssid ? (
        <>
          <div style={{ ...row, borderTop: 0 }}><span>Rede</span><span style={{ color: 'rgba(17,17,17,.5)' }}>{wifi.ssid}</span></div>
          <div style={row}><span>Senha</span><span style={{ color: 'rgba(17,17,17,.5)' }}>{showPass ? wifi.senha : '••••••••'}</span></div>
          <div style={{ display: 'flex', gap: 14, marginTop: 8 }}>
            <Btn variant="ghost" size="sm" onClick={() => setShowPass((v) => !v)}>{showPass ? 'Esconder senha' : 'Mostrar senha'}</Btn>
            <Btn variant="ghost" size="sm" onClick={() => setShowQR((v) => !v)}>{showQR ? 'Esconder QR' : 'QR para visitas'}</Btn>
            <Btn variant="ghost" size="sm" onClick={() => setEdit(true)}>Editar</Btn>
          </div>
          {showQR && qr()}
        </>
      ) : <Btn variant="secondary" size="sm" onClick={() => setEdit(true)}>Cadastrar rede</Btn>}
      <div style={{ fontSize: 11, color: 'rgba(17,17,17,.5)', marginTop: 8 }}>Por segurança, o Wi-Fi fica só neste aparelho e não vai para a internet.</div>

      <Modal open={edit} onClose={() => setEdit(false)} title="Wi-Fi da casa">
        <WifiForm wifi={wifi} onSave={(w) => { setWifi(w); try { localStorage.setItem('nos_wifi', JSON.stringify(w)) } catch { /* sem storage */ } setShowQR(false); setEdit(false) }} />
      </Modal>
      <Modal open={pinOpen} onClose={() => setPinOpen(false)}>
        <NewPin onClose={() => setPinOpen(false)} house={house} saveHouse={saveHouse} toast={toast} />
      </Modal>
    </Tile>
  )
}

function WifiForm({ wifi, onSave }) {
  const [w, setW] = useState(wifi)
  return (
    <>
      <div style={{ marginBottom: 10 }}><Input value={w.ssid} onChange={(v) => setW({ ...w, ssid: v })} placeholder="Nome da rede" /></div>
      <div style={{ marginBottom: 14 }}><Input value={w.senha} onChange={(v) => setW({ ...w, senha: v })} placeholder="Senha" /></div>
      <Btn onClick={() => onSave({ ssid: w.ssid.trim(), senha: w.senha })} style={{ width: '100%', justifyContent: 'center' }}>Salvar</Btn>
    </>
  )
}

// Criar ou trocar o código: se já existe, pede o atual primeiro; depois digita duas vezes.
function NewPin({ onClose, house, saveHouse, toast }) {
  const [step, setStep] = useState(house.pin_hash ? 'atual' : 'novo')
  const [first, setFirst] = useState('')
  const cfg = {
    atual: { title: 'Código atual', hint: 'Digite o código atual', done: async (c) => ((await hashPin(c)) === house.pin_hash ? (setStep('novo'), true) : 'Código incorreto') },
    novo: { title: 'Novo código', hint: `Escolha ${PIN_LEN} números`, done: async (c) => { setFirst(c); setStep('confirma'); return true } },
    confirma: { title: 'Confirme o código', hint: 'Digite de novo', done: async (c) => {
      if (c !== first) { setStep('novo'); return 'Os códigos não batem' }
      try { await saveHouse({ pin_hash: await hashPin(c) }); toast('Código salvo'); onClose(); return true } catch (e) { return e.message }
    } },
  }[step]
  return <PinPad key={step} title={cfg.title} hint={cfg.hint} onDone={cfg.done} onCancel={onClose} />
}
