import { useEffect, useRef, useState } from 'react'
import { C, Modal } from '../components/ui'
import { hashPin, setKiosk } from '../lib/casa'
import { useCasa } from './useCasa'
import { ClimaCard, SegurancaCard, ValentimCard, JarvisSheet, I } from './Blocks'
import { useToast } from './CasaPage'
import PinPad from './PinPad'

const lab = { fontSize: 10, fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', color: C.muted, marginBottom: 9 }
const box = { background: '#fff', border: `1px solid ${C.border}`, borderRadius: 22, padding: 18, marginBottom: 10 }

// Tela fixa da casa: sem menu, sem Ajustes e sem caminho para o resto do Nós.
// Para sair é preciso o código de segurança.
export default function KioskScreen() {
  const casa = useCasa()
  const [now, setNow] = useState(new Date())
  const [chat, setChat] = useState(false)
  const [leave, setLeave] = useState(false)
  const [toast, toastNode] = useToast()
  // Tela cheia sempre: o navegador só deixa entrar com um toque, então um toque em qualquer lugar
  // entra, e se sair (ou o tablet reabrir) aparece um aviso para tocar de novo. A tela não apaga.
  const [full, setFull] = useState(!!document.fullscreenElement)
  const wake = useRef(null)
  const entrarCheia = async () => {
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }) } catch { /* sem suporte */ }
    try { wake.current = await navigator.wakeLock?.request('screen') } catch { /* sem suporte */ }
  }
  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement)
    const onVis = async () => { if (!document.hidden) { try { wake.current = await navigator.wakeLock?.request('screen') } catch { /* sem suporte */ } } }
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('visibilitychange', onVis)
    document.body.style.cursor = 'none'; document.body.style.overscrollBehavior = 'none'
    return () => {
      document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('visibilitychange', onVis)
      document.body.style.cursor = ''; document.body.style.overscrollBehavior = ''
      wake.current?.release?.(); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    }
  }, [])
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t) }, [])

  const recados = casa.messages.slice().sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).slice(0, 4)
  const eventos = casa.proximos.slice(0, 4)
  const lights = casa.devices.filter((d) => !d.gate && d.switches.length).flatMap((d) => d.switches.map((s) => ({ ...s, id: d.id, name: d.name, online: d.online })))
  const dia = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div onClick={() => { if (!document.fullscreenElement) entrarCheia() }} style={{ minHeight: '100vh', background: C.bg, padding: '20px 22px 40px', userSelect: 'none', WebkitUserSelect: 'none' }}>
      {!full && (
        <div style={{ position: 'fixed', top: 14, left: '50%', transform: 'translateX(-50%)', zIndex: 1500, background: C.black, color: C.lime, padding: '10px 18px', borderRadius: 100, fontSize: 13, fontWeight: 800 }}>Toque na tela para abrir em tela cheia</div>
      )}
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 56, fontWeight: 200, letterSpacing: '-3px', lineHeight: 1 }}>{now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
            <div style={{ fontSize: 14, color: C.muted, fontWeight: 600, textTransform: 'capitalize', marginTop: 4 }}>{dia}</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="casa-pop" onClick={() => setChat(true)} style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit', background: C.black, color: C.lime, borderRadius: 100, padding: '12px 20px', fontWeight: 800, fontSize: 14, display: 'flex', gap: 8, alignItems: 'center' }}>{I.mic}Falar com o Jarvis</button>
            <button className="casa-pop" onClick={() => setLeave(true)} aria-label="Sair do modo Jarvis" style={{ border: 'none', cursor: 'pointer', width: 46, height: 46, borderRadius: '50%', background: 'rgba(14,14,12,.07)', color: C.black, display: 'grid', placeItems: 'center' }}>{I.lock}</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 14, alignItems: 'start' }}>
          <div>
            <ClimaCard weather={casa.weather} big />
            <SegurancaCard devices={casa.devices} house={casa.house} reload={casa.loadDevices} toast={toast} />
            <div className="casa-rise" style={box}>
              <div style={lab}>Luzes</div>
              {!lights.length ? <div style={{ fontSize: 13, color: C.muted }}>Nenhuma luz encontrada.</div> : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {lights.map((l) => (
                    <button key={l.id + l.code} disabled={!l.online} className="casa-pop" onClick={() => casa.setSwitch(l.id, l.code, !l.value).catch((e) => toast(e.message))}
                      style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit', borderRadius: 100, padding: '10px 16px', fontSize: 13, fontWeight: 700, background: l.value ? C.black : 'rgba(14,14,12,.06)', color: l.value ? C.lime : C.black, opacity: l.online ? 1 : .45 }}>{l.name}</button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="casa-rise" style={box}>
              <div style={lab}>Recados</div>
              {!recados.length ? <div style={{ fontSize: 13, color: C.muted }}>Nenhum recado.</div> : recados.map((m) => (
                <div key={m.id} style={{ padding: '9px 0', borderTop: `1px solid ${C.border}` }}>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{m.text}</div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{m.from_name}{m.created_at ? ' · ' + new Date(m.created_at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</div>
                </div>
              ))}
            </div>
            <div className="casa-rise" style={box}>
              <div style={lab}>Próximos eventos</div>
              {!eventos.length ? <div style={{ fontSize: 13, color: C.muted }}>Nada marcado.</div> : eventos.map((e) => (
                <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '9px 0', borderTop: `1px solid ${C.border}`, fontSize: 14, fontWeight: 600 }}>
                  <span>{e.title}</span>
                  <span style={{ color: C.muted, fontWeight: 500, whiteSpace: 'nowrap' }}>{new Date(e.scheduled_at + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}{e.time ? ' · ' + e.time : ''}</span>
                </div>
              ))}
            </div>
            <ValentimCard pet={casa.pet} pStatus={casa.pStatus} feed={casa.feed} unfeed={casa.unfeed} toast={toast} />
          </div>
        </div>
      </div>

      {/* Nesta tela o Jarvis não conhece família, pets nem contatos: só a casa */}
      <JarvisSheet open={chat} onClose={() => setChat(false)} casa={casa} kiosk who="" />
      <Modal open={leave} onClose={() => setLeave(false)}>
        <PinPad title="Sair do modo Jarvis" onCancel={() => setLeave(false)} onDone={async (c) => {
          if ((await hashPin(c)) !== casa.house.pin_hash) return 'Código incorreto'
          setLeave(false); setKiosk(false); return true
        }} />
      </Modal>
      {toastNode}
    </div>
  )
}
