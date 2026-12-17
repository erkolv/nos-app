import { useEffect, useState } from 'react'
import { C, Card } from '../components/ui'
import { loadWeather, WMO } from '../lib/casa'
import { WxArt, WX_BG, wxKind, isDay } from './Wx'

// Resumo da casa para a Home: clima de Mogi, no mesmo visual do painel.
export function HomeCasaCard({ onClick }) {
  const [w, setW] = useState(null)
  useEffect(() => { let on = true; loadWeather().then((x) => on && setW(x)).catch(() => {}); return () => { on = false } }, [])
  const kind = w ? wxKind(w.weather_code, isDay(w)) : null
  return (
    <Card onClick={onClick} style={{ marginBottom: 0, padding: 0, overflow: 'hidden', border: 'none', background: kind ? WX_BG[kind] : C.black, color: '#fff', position: 'relative', minHeight: 118 }}>
      {kind && <WxArt kind={kind} style={{ width: '78%', right: -14, top: -12 }} />}
      <div style={{ position: 'relative', padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', minHeight: 118 }}>
        <div style={{ fontSize: 34, fontWeight: 200, letterSpacing: '-2px', lineHeight: 1 }}>{w ? Math.round(w.temperature_2m) + '°' : '—'}</div>
        <div style={{ fontSize: 11, fontWeight: 700, marginTop: 4, opacity: .9 }}>Casa · {w ? WMO(w.weather_code) : 'Abrir'}</div>
      </div>
    </Card>
  )
}
