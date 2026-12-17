import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { PageShell } from '../components/Layout'
import { useCasa } from './useCasa'
import { ClimaCard, SegurancaCard, LuzesCard, ValentimCard, JarvisSheet, AjustesCard, I } from './Blocks'

export function useToast() {
  const [t, setT] = useState('')
  const show = (m) => { setT(m); clearTimeout(show._t); show._t = setTimeout(() => setT(''), 2600) }
  const node = t ? (
    <div className="casa-msg" style={{ position: 'fixed', bottom: 92, left: '50%', transform: 'translateX(-50%)', zIndex: 2000, background: '#151515', color: '#fff', padding: '11px 20px', borderRadius: 100, fontSize: 13, fontWeight: 600, maxWidth: '90vw', textAlign: 'center' }}>{t}</div>
  ) : null
  return [show, node]
}

export default function CasaPage() {
  const { profile } = useAuth()
  const casa = useCasa()
  const [chat, setChat] = useState(false)
  const [toast, toastNode] = useToast()
  return (
    <PageShell>
      <div className="casa-bg" />
      <div className="casa-scope">
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 22 }}>
        <div>
          <h2 style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-1px', margin: 0, lineHeight: 1.08 }}>Casa</h2>
          <p style={{ color: 'rgba(17,17,17,.5)', fontSize: 14, fontWeight: 500, margin: '6px 0 0' }}>Luzes, portão, câmeras e o Jarvis</p>
        </div>
        <button className="gl-pill dark" onClick={() => setChat(true)}>{I.spark}Jarvis</button>
      </div>
      <ClimaCard weather={casa.weather} />
      <SegurancaCard devices={casa.devices} house={casa.house} reload={casa.loadDevices} toast={toast} />
      <ValentimCard pet={casa.pet} pStatus={casa.pStatus} feed={casa.feed} unfeed={casa.unfeed} toast={toast} />
      <LuzesCard devices={casa.devices} devErr={casa.devErr} setSwitch={casa.setSwitch} toast={toast} />
      <AjustesCard key={casa.house.pet_slots.join()} casa={casa} toast={toast} />
      <JarvisSheet open={chat} onClose={() => setChat(false)} casa={casa} kiosk={false} who={profile?.name || ''} />
      {toastNode}
      </div>
    </PageShell>
  )
}
