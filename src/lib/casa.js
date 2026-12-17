import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// ─── Chamadas às funções /api (sempre com o login do Nós) ────────────────────
export async function casaApi(path, opts = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  const r = await fetch('/api/' + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
  })
  let j = {}
  try { j = await r.json() } catch { /* sem corpo */ }
  if (!r.ok || j.ok === false) throw new Error(j.error || `erro ${r.status}`)
  return j
}

// ─── Código de segurança ─────────────────────────────────────────────────────
export const PIN_LEN = 4
export async function hashPin(pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nos-casa:' + pin))
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

// ─── Modo Jarvis (tela fixa) guardado no aparelho ────────────────────────────
const KIOSK_KEY = 'nos_modo_jarvis'
const EVT = 'nos-kiosk'
export const isKiosk = () => { try { return localStorage.getItem(KIOSK_KEY) === '1' } catch { return false } }
export function setKiosk(on) {
  try { on ? localStorage.setItem(KIOSK_KEY, '1') : localStorage.removeItem(KIOSK_KEY) } catch { /* sem storage */ }
  window.dispatchEvent(new Event(EVT))
}
export function useKiosk() {
  const [v, setV] = useState(isKiosk)
  useEffect(() => {
    const f = () => setV(isKiosk())
    window.addEventListener(EVT, f); window.addEventListener('storage', f)
    return () => { window.removeEventListener(EVT, f); window.removeEventListener('storage', f) }
  }, [])
  return v
}

// ─── Clima (Open-Meteo, sem chave) ───────────────────────────────────────────
const LAT = -23.5223, LON = -46.1883 // Mogi das Cruzes
export async function loadWeather() {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=America%2FSao_Paulo`
  const j = await (await fetch(u)).json()
  return { ...j.current, max: j.daily?.temperature_2m_max?.[0], min: j.daily?.temperature_2m_min?.[0] }
}
export const WMO = (c) => c === 0 ? 'Céu limpo' : c <= 3 ? 'Parcialmente nublado' : c <= 48 ? 'Nublado ou neblina' : c <= 57 ? 'Garoa' : c <= 67 ? 'Chuva' : c <= 77 ? 'Neve' : c <= 82 ? 'Pancadas de chuva' : c <= 99 ? 'Tempestade' : ''

// ─── Valentim: situação das refeições do dia ─────────────────────────────────
export const DEFAULT_SLOTS = ['08:00', '19:00']
export function petStatus(meals, slots = DEFAULT_SLOTS) {
  const now = new Date(), hoje = now.toDateString()
  const hojeMeals = meals.filter((m) => new Date(m.created_at).toDateString() === hoje)
  const n = hojeMeals.length
  const passados = slots.filter((h) => { const [hh, mm] = h.split(':').map(Number); const d = new Date(); d.setHours(hh, mm, 0, 0); return d <= now }).length
  const ult = meals[0] ? new Date(meals[0].created_at) : null
  const ultTxt = ult ? `Última: ${ult.toDateString() === hoje ? '' : ult.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) + ' '}${ult.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${meals[0].by_name ? ' · ' + meals[0].by_name : ''}` : ''
  let titulo, tom, sub
  if (n >= slots.length) { titulo = 'Comeu tudo hoje'; tom = 'ok'; sub = `${n} de ${slots.length} refeições` }
  else if (n < passados) { titulo = n === 0 ? 'Ainda não comeu' : 'Falta comer'; tom = 'late'; sub = `Era para às ${slots[passados - 1]}` }
  else if (n === 0) { titulo = 'Ainda não comeu'; tom = ''; sub = `Próxima refeição às ${slots[passados] || slots[0]}` }
  else { titulo = 'Já comeu'; tom = 'ok'; sub = `Próxima às ${slots[passados] || '—'}` }
  return { titulo, tom, sub, ultTxt, n, passados, slots }
}
