import { useEffect, useRef, useState } from 'react'
import { C, Modal } from '../components/ui'
import { hashPin, setKiosk } from '../lib/casa'
import { useAuth } from '../context/AuthContext'
import { useCasa } from './useCasa'
import { ClimaCard, SegurancaCard, LuzesCard, ValentimCard, JarvisSheet, I } from './Blocks'
import { useToast } from './CasaPage'
import PinPad from './PinPad'

const lab = { fontSize: 15, fontWeight: 600, color: '#111', marginBottom: 16, letterSpacing: '-.2px' }

// Tela fixa da casa: sem menu, sem Ajustes e sem caminho para o resto do Nós.
// Para sair é preciso o código de segurança.
export default function KioskScreen() {
  const casa = useCasa()
  const { profile, partner } = useAuth()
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
  const dia = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  const h = now.getHours()
  const saudacao = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <div onClick={() => { if (!document.fullscreenElement) entrarCheia() }} className="casa-scope" style={{ minHeight: '100vh', padding: '28px 28px 130px', userSelect: 'none', WebkitUserSelect: 'none' }}>
      {!full && (
        <div style={{ position: 'fixed', top: 14, left: '50%', transform: 'translateX(-50%)', zIndex: 1500, background: C.black, color: C.lime, padding: '10px 18px', borderRadius: 100, fontSize: 13, fontWeight: 800 }}>Toque na tela para abrir em tela cheia</div>
      )}
      <div className="k-wrap">
        <div className="k-left">
          <div style={{ padding: '6px 4px 10px' }}>
            <div className="k-clock">{now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
            <div className="k-date"><b>{saudacao}</b> · {dia}</div>
          </div>
          <ClimaCard weather={casa.weather} big />
          <div className="k-2">
            <ValentimCard pet={casa.pet} pStatus={casa.pStatus} feed={casa.feed} unfeed={casa.unfeed} toast={toast} />
            <div className="gl casa-rise">
              <div style={lab}>Próximos eventos</div>
              {!eventos.length ? <div style={{ fontSize: 13, color: C.muted }}>Sem eventos próximos.</div> : eventos.slice(0, 3).map((e, i) => {
                const d = new Date(e.scheduled_at + 'T12:00')
                return (
                  <div key={e.id} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '10px 0', borderTop: i ? `1px solid ${C.border}` : 'none', paddingTop: i ? 10 : 0 }}>
                    <div style={{ width: 46, textAlign: 'center', fontSize: 24, fontWeight: 600, lineHeight: 1 }}>{d.getDate()}<small style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#e0453a', textTransform: 'uppercase', letterSpacing: '.6px', marginTop: 4 }}>{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small></div>
                    <div><b style={{ fontWeight: 600, fontSize: 16, display: 'block' }}>{e.title}</b>{e.time ? <span style={{ fontSize: 13, color: C.muted, fontWeight: 500 }}>{e.time}</span> : null}</div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <div className="k-right">
          <SegurancaCard devices={casa.devices} devErr={casa.devErr} house={casa.house} reload={casa.loadDevices} toast={toast} />
          <div className="gl casa-rise">
            <div style={lab}>Recados</div>
            {!recados.length ? <div style={{ fontSize: 13, color: C.muted }}>Nenhum recado por enquanto.</div> : recados.map((m, i) => {
              const quem = [profile, partner].find((x) => x && x.name === m.from_name)
              return (
                <div key={m.id} style={{ display: 'flex', gap: 14, padding: '14px 0', borderTop: i ? `1px solid ${C.border}` : 'none', paddingTop: i ? 14 : 2, alignItems: 'flex-start' }}>
                  <span style={{ width: 40, height: 40, borderRadius: '50%', background: '#0E0E0C', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 15, flex: 'none', overflow: 'hidden' }}>
                    {quem?.avatar_url ? <img src={quem.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (m.from_name || '?')[0].toUpperCase()}
                  </span>
                  <div>
                    <p style={{ fontSize: 17, fontWeight: 500, lineHeight: 1.35, letterSpacing: '-.005em', margin: 0 }}>{m.text}</p>
                    <small style={{ display: 'block', fontSize: 12.5, color: C.muted, fontWeight: 500, marginTop: 4 }}>{m.from_name || 'Alguém'}{m.created_at ? ' · ' + new Date(m.created_at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</small>
                  </div>
                </div>
              )
            })}
          </div>
          <LuzesCard devices={casa.devices} devErr={casa.devErr} setSwitch={casa.setSwitch} toast={toast} />
        </div>
      </div>

      <button className="casa-pop k-falar" onClick={() => setChat(true)}>{I.mic}Falar com o Jarvis</button>
      <button className="casa-pop k-lock" onClick={() => setLeave(true)} aria-label="Sair do modo Jarvis">{I.lock}</button>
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
