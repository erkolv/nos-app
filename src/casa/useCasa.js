import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useTable } from '../hooks/useTable'
import { casaApi, loadWeather, DEFAULT_SLOTS, petStatus } from '../lib/casa'

export const gateOf = (devs) => devs.find((d) => d.gate)
// câmera da Tuya: categoria que começa com 'sp' (smart camera) ou nome com 'câmera/camera'
export const camsOf = (devs) => devs.filter((d) => /^sp/i.test(d.category || '') || /c[aâ]mera/i.test(d.name || ''))
export const lightsOf = (devs) => devs.filter((d) => !d.gate && d.switches.length)

// Tudo o que as telas da Casa (e o modo Jarvis) precisam, num lugar só.
export function useCasa() {
  const { profile, partner, coupleId } = useAuth()
  const [devices, setDevices] = useState([])
  const [devErr, setDevErr] = useState('')
  const [weather, setWeather] = useState(null)
  const [house, setHouse] = useState({ pin_hash: '', pet_slots: DEFAULT_SLOTS, accent: '#FFFFFF' })
  const { data: pets } = useTable('pets')
  const { data: meals, insert: addMeal, remove: delMeal } = useTable('pet_meals')
  const { data: messages, insert: addMsg } = useTable('messages')
  const { data: appts, insert: addAppt } = useTable('appointments', 'scheduled_at')
  const alive = useRef(true)

  const loadDevices = useCallback(async () => {
    try { const j = await casaApi('tuya?action=devices'); if (alive.current) { setDevices(j.devices); setDevErr('') } }
    catch (e) { if (alive.current) setDevErr(e.message) }
  }, [])

  const loadHouse = useCallback(async () => {
    if (!coupleId) return
    const { data } = await supabase.from('house_settings').select('*').eq('couple_id', coupleId).maybeSingle()
    if (data && alive.current) setHouse({ pin_hash: data.pin_hash || '', pet_slots: data.pet_slots?.length ? data.pet_slots : DEFAULT_SLOTS, accent: data.accent || '#FFFFFF' })
  }, [coupleId])

  useEffect(() => {
    alive.current = true
    loadDevices(); loadHouse(); loadWeather().then((w) => alive.current && setWeather(w)).catch(() => {})
    const a = setInterval(() => { if (!document.hidden) loadDevices() }, 15000)
    const b = setInterval(() => { if (!document.hidden) loadWeather().then((w) => alive.current && setWeather(w)).catch(() => {}) }, 600000)
    return () => { alive.current = false; clearInterval(a); clearInterval(b) }
  }, [loadDevices, loadHouse])

  async function saveHouse(patch) {
    const next = { ...house, ...patch }
    const { error } = await supabase.from('house_settings').upsert({ couple_id: coupleId, ...next, updated_at: new Date().toISOString() })
    if (error) throw new Error(error.message)
    setHouse(next)
  }

  async function setSwitch(id, code, value) {
    const prev = devices
    setDevices((ds) => ds.map((d) => (d.id === id ? { ...d, switches: d.switches.map((s) => (s.code === code ? { ...s, value } : s)) } : d)))
    try { await casaApi('tuya?action=command', { method: 'POST', body: JSON.stringify({ id, code, value }) }) }
    catch (e) { setDevices(prev); throw e }
  }

  // Valentim = o pet chamado Valentim, ou o primeiro cadastrado
  const pet = pets.find((p) => /valentim/i.test(p.name)) || pets[0] || null
  const petMeals = pet ? meals.filter((m) => !m.pet_id || m.pet_id === pet.id) : meals
  const pStatus = petStatus(petMeals, house.pet_slots)
  const feed = async () => pet && addMeal({ pet_id: pet.id, by_name: profile?.name || '' })
  const unfeed = async () => { const last = petMeals[0]; if (last) await delMeal(last.id) }

  const proximos = appts
    .filter((a) => a.scheduled_at && a.scheduled_at >= new Date().toISOString().slice(0, 10))
    .sort((a, b) => (a.scheduled_at + (a.time || '')).localeCompare(b.scheduled_at + (b.time || '')))

  // Ações que o Jarvis pede (a função /api/jarvis já filtrou o que é permitido)
  async function runActions(acts = []) {
    for (const a of acts) {
      try {
        if (a.type === 'switch') await setSwitch(a.id, a.code, a.value)
        else if (a.type === 'pet_fed') await feed()
        else if (a.type === 'recado') await addMsg({ text: a.text, from_name: profile?.name || '', to_name: partner?.name || '' })
        else if (a.type === 'evento') await addAppt({ title: a.title, scheduled_at: a.date, time: a.time || '', who: 'Ambos', category: 'Outros', notes: '' })
      } catch { /* uma ação que falha não derruba as outras */ }
    }
  }

  return { runActions, devices, devErr, weather, house, saveHouse, setSwitch, loadDevices, pet, pStatus, feed, unfeed, petMeals, messages, proximos, pets }
}
