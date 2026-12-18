// Notificações push no aparelho: ativar, testar e avisar o par.
import { supabase } from './supabase'
import { casaApi } from './casa'

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.matchMedia?.('(display-mode: fullscreen)').matches || navigator.standalone === true

// 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on'
export async function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isIOS() && !isStandalone() ? 'needs-install' : 'unsupported'
  }
  if (Notification.permission === 'denied') return 'denied'
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js')
    const sub = reg && (await reg.pushManager.getSubscription())
    return sub && Notification.permission === 'granted' ? 'on' : 'off'
  } catch { return 'off' }
}

const b64 = (k) => {
  const pad = '='.repeat((4 - (k.length % 4)) % 4)
  const raw = atob((k + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

// Precisa ser chamado por um toque do usuário (o iPhone exige).
export async function enablePush(user, coupleId) {
  const { key, ready, problem } = await casaApi('push?action=key')
  if (problem) throw new Error(problem)
  if (!ready || !key) throw new Error('As chaves de notificação ainda não foram configuradas no servidor.')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('A permissão de notificação foi negada.')
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) })
  const j = sub.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert(
    { couple_id: coupleId, user_id: user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth },
    { onConflict: 'endpoint' },
  )
  if (error) throw new Error(error.message + ' (rode o schema_push.sql no Supabase)')
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  const sub = reg && (await reg.pushManager.getSubscription())
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
}

export const testPush = () => casaApi('push?action=test', { method: 'POST', body: '{}' })

// Avisa o par. Nunca atrapalha a ação principal.
export function notifyPartner(kind, text) {
  casaApi('push?action=notify', { method: 'POST', body: JSON.stringify({ kind, text }) }).catch(() => {})
}
