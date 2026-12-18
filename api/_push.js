/* global process */
// Envio de notificações push (Web Push). As chaves VAPID ficam na Vercel.
import * as wpns from 'web-push'
const webpush = wpns.default || wpns

const env = (k) => process.env[k] || ''
export const vapidPublic = () => env('VAPID_PUBLIC_KEY')
export const pushReady = () => !!(env('VAPID_PUBLIC_KEY') && env('VAPID_PRIVATE_KEY'))

let configured = false
function setup() {
  if (configured) return
  webpush.setVapidDetails(env('VAPID_SUBJECT') || 'mailto:admin@nos-app.local', env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))
  configured = true
}

const cut = (s, n) => String(s || '').slice(0, n)

// subs: linhas de push_subscriptions. Devolve quantas foram enviadas e os ids que não valem mais.
export async function pushTo(subs, p) {
  if (!pushReady() || !subs.length) return { sent: 0, gone: [] }
  setup()
  const payload = JSON.stringify({ title: cut(p.title, 80), body: cut(p.body, 180), url: p.url || '/', tag: p.tag || undefined })
  const gone = []
  let sent = 0
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 })
      sent++
    } catch (e) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) gone.push(s.id)
    }
  }))
  return { sent, gone }
}

export const generateVapid = () => webpush.generateVAPIDKeys()
