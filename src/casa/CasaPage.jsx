import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { PageShell } from '../components/Layout'
import { SecHead, Btn } from '../components/ui'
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
      <SecHead title="Casa" subtitle="Luzes, portão, câmeras, pet e o Jarvis"
        action={<Btn onClick={() => setChat(true)}>{I.spark}Jarvis</Btn>} />
      <ClimaCard weather={casa.weather} />
      <SegurancaCard devices={casa.devices} house={casa.house} reload={casa.loadDevices} toast={toast} />
      <ValentimCard pet={casa.pet} pStatus={casa.pStatus} feed={casa.feed} unfeed={casa.unfeed} toast={toast} />
      <LuzesCard devices={casa.devices} devErr={casa.devErr} setSwitch={casa.setSwitch} toast={toast} />
      <AjustesCard key={casa.house.pet_slots.join()} casa={casa} toast={toast} />
      <JarvisSheet open={chat} onClose={() => setChat(false)} casa={casa} kiosk={false} who={profile?.name || ''} />
      {toastNode}
    </PageShell>
  )
}
