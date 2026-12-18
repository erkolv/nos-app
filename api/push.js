/* global process */
// Notificações push do Nós: chave pública, aviso ao par, teste e lembretes agendados.
import { send, requireUser, rest, SB_URL } from './_lib.js'
import { pushTo, pushReady, vapidPublic, vapidProblem } from './_push.js'

const cut = (s, n) => String(s || '').slice(0, n)
const KINDS = {
  task_new:    (n, t) => ({ title: 'Nova tarefa', body: `${n} adicionou: ${t}`, url: '/agenda', tag: 'tasks' }),
  task_done:   (n, t) => ({ title: 'Tarefa concluída ✓', body: `${n} concluiu: ${t}`, url: '/agenda', tag: 'tasks' }),
  appt_new:    (n, t) => ({ title: 'Novo compromisso', body: `${n} marcou: ${t}`, url: '/agenda', tag: 'appts' }),
  appt_done:   (n, t) => ({ title: 'Compromisso concluído ✓', body: `${n} concluiu: ${t}`, url: '/agenda', tag: 'appts' }),
  market_new:  (n, t) => ({ title: 'Lista do mercado', body: `${n} adicionou: ${t}`, url: '/agenda', tag: 'market' }),
  gate_open:   (n) => ({ title: 'Portão aberto', body: `${n} abriu o portão pelo app`, url: '/casa', tag: 'gate' }),
}

export default async function handler(req, res) {
  const action = String(req.query.action || '')
  if (action === 'cron') return cron(req, res)

  const who = await requireUser(req, res)
  if (!who) return
  try {
    if (action === 'key') { const problem = vapidProblem(); return send(res, 200, { ok: true, ready: pushReady() && !problem, key: vapidPublic(), problem }) }
    if (!pushReady()) return send(res, 500, { ok: false, error: 'Notificações não configuradas no servidor (chaves VAPID)' })
    const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {}

    if (action === 'test') {
      const mine = await rest(who.token, `push_subscriptions?user_id=eq.${who.user.id}&select=id,endpoint,p256dh,auth`)
      const r = await pushTo(mine || [], { title: 'Nós', body: 'Teste de notificação funcionando 🎉', url: '/', tag: 'test' })
      await cleanup(who.token, r.gone)
      return send(res, 200, { ok: true, sent: r.sent })
    }

    if (action === 'notify') {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'use POST' })
      const k = KINDS[String(body.kind || '')]
      if (!k) return send(res, 400, { ok: false, error: 'tipo inválido' })
      const msg = k(cut(who.name || 'Alguém', 30), cut(body.text, 100))
      const subs = await rest(who.token, `push_subscriptions?couple_id=eq.${who.coupleId}&user_id=neq.${who.user.id}&select=id,endpoint,p256dh,auth`)
      const r = await pushTo(subs || [], msg)
      await cleanup(who.token, r.gone)
      return send(res, 200, { ok: true, sent: r.sent })
    }
    return send(res, 400, { ok: false, error: 'action desconhecida' })
  } catch (e) {
    return send(res, 502, { ok: false, error: e.message || 'erro' })
  }
}

// avisa o par de fora (usado pelo portão no servidor)
export async function notifyPartner(who, kind, text = '') {
  try {
    if (!pushReady() || !KINDS[kind]) return
    const subs = await rest(who.token, `push_subscriptions?couple_id=eq.${who.coupleId}&user_id=neq.${who.user.id}&select=id,endpoint,p256dh,auth`)
    const r = await pushTo(subs || [], KINDS[kind](cut(who.name || 'Alguém', 30), cut(text, 100)))
    await cleanup(who.token, r.gone)
  } catch { /* o aviso nunca derruba a ação principal */ }
}

async function cleanup(token, ids) {
  for (const id of ids || []) { try { await rest(token, `push_subscriptions?id=eq.${id}`, { method: 'DELETE' }) } catch { /* ok */ } }
}

// ── Lembretes agendados (precisam de SUPABASE_SERVICE_KEY e CRON_SECRET) ──────
async function cron(req, res) {
  const secret = process.env.CRON_SECRET
  if (!secret || (req.headers.authorization || '') !== `Bearer ${secret}`) return send(res, 401, { ok: false, error: 'não autorizado' })
  const sk = process.env.SUPABASE_SERVICE_KEY
  if (!sk || !pushReady()) return send(res, 500, { ok: false, error: 'faltam SUPABASE_SERVICE_KEY ou as chaves VAPID' })
  const q = async (path, opts = {}) => {
    const r = await fetch(`${SB_URL}/rest/v1/${path}`, { ...opts, headers: { apikey: sk, Authorization: `Bearer ${sk}`, 'Content-Type': 'application/json' } })
    if (!r.ok) throw new Error(`Supabase ${r.status}`)
    return r.status === 204 ? null : r.json()
  }
  try {
    const mode = String(req.query.mode || 'digest')
    const br = new Date(Date.now() - 3 * 3600 * 1000) // horário de Brasília
    const today = br.toISOString().slice(0, 10)
    const nowMin = br.getUTCHours() * 60 + br.getUTCMinutes()
    const appts = await q(`appointments?scheduled_at=eq.${today}&done=eq.false&select=couple_id,title,time`)
    const subs = await q('push_subscriptions?select=id,couple_id,endpoint,p256dh,auth')
    const byCouple = (rows) => rows.reduce((m, r) => ((m[r.couple_id] ||= []).push(r), m), {})
    const S = byCouple(subs), A = byCouple(appts)
    let sent = 0
    const gone = []

    if (mode === 'remind') {
      for (const [cid, list] of Object.entries(A)) {
        for (const a of list) {
          const m = /^(\d{1,2}):(\d{2})/.exec(a.time || '')
          if (!m) continue
          const diff = (+m[1]) * 60 + (+m[2]) - nowMin
          if (diff >= 30 && diff < 35) {
            const r = await pushTo(S[cid] || [], { title: 'Compromisso em 30 min', body: `${a.time} · ${a.title}`, url: '/agenda', tag: 'remind-' + a.title })
            sent += r.sent; gone.push(...r.gone)
          }
        }
      }
    } else {
      const tasks = await q('tasks?done=eq.false&select=couple_id')
      const T = byCouple(tasks)
      for (const cid of Object.keys(S)) {
        const list = (A[cid] || []).sort((x, y) => (x.time || '').localeCompare(y.time || ''))
        const pend = (T[cid] || []).length
        if (!list.length && !pend) continue
        const parts = []
        if (list.length) parts.push(list.slice(0, 3).map((a) => `${a.time ? a.time + ' ' : ''}${a.title}`).join(' · ') + (list.length > 3 ? ` +${list.length - 3}` : ''))
        if (pend) parts.push(`${pend} tarefa${pend > 1 ? 's' : ''} pendente${pend > 1 ? 's' : ''}`)
        const r = await pushTo(S[cid], { title: list.length ? `Hoje: ${list.length} compromisso${list.length > 1 ? 's' : ''}` : 'Bom dia', body: parts.join(' — '), url: '/', tag: 'digest' })
        sent += r.sent; gone.push(...r.gone)
      }
    }
    for (const id of gone) { try { await q(`push_subscriptions?id=eq.${id}`, { method: 'DELETE' }) } catch { /* ok */ } }
    return send(res, 200, { ok: true, mode, sent })
  } catch (e) {
    return send(res, 502, { ok: false, error: e.message || 'erro' })
  }
}

function safeJson(s) { try { return JSON.parse(s) } catch { return {} } }
