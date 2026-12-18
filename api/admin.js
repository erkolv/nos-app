// Painel admin: diagnóstico e configuração da casa. Só responde para os e-mails em ADMIN_EMAILS.
import { generateVapid } from './_push.js'
import { send, requireUser, rest, tuyaDevices, tuyaReady, loadGate, isAdmin, envStatus } from './_lib.js'

const ID = /^[A-Za-z0-9_-]*$/
const CODE = /^[A-Za-z0-9_]*$/

export default async function handler(req, res) {
  const who = await requireUser(req, res)
  if (!who) return
  if (!isAdmin(who)) return send(res, 403, { ok: false, error: 'Você não é admin. Coloque seu e-mail em ADMIN_EMAILS na Vercel.' })
  const action = String(req.query.action || 'status')
  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {}
  const cid = who.coupleId
  try {
    if (action === 'status') {
      const env = envStatus()
      const gate = await loadGate(who)
      let devices = [], tuyaError = ''
      if (tuyaReady()) {
        try { devices = await tuyaDevices(gate) } catch (e) { tuyaError = e.message }
      }
      const [house, users, couple] = await Promise.all([
        rest(who.token, `house_settings?couple_id=eq.${cid}&select=pin_hash,pet_slots`).catch(() => null),
        rest(who.token, `profiles?couple_id=eq.${cid}&select=id,name`).catch(() => []),
        rest(who.token, `couples?id=eq.${cid}&select=invite_code`).catch(() => []),
      ])
      return send(res, 200, {
        ok: true, env, tuyaError, gate, devices,
        schemaCasa: house !== null,
        pinSet: !!(house && house[0] && house[0].pin_hash),
        users: users || [], inviteCode: couple && couple[0] ? couple[0].invite_code : '',
      })
    }

    if (action === 'save_gate') {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'use POST' })
      const id = String(body.gate_id || '')
      const code = String(body.gate_code || '')
      const sc = String(body.gate_status_code || '')
      if (!ID.test(id) || !CODE.test(code) || !CODE.test(sc)) return send(res, 400, { ok: false, error: 'valor inválido' })
      const row = { couple_id: cid, gate_id: id, gate_code: code, gate_status_code: sc, gate_value: body.gate_value !== false, gate_status_open: body.gate_status_open !== false, updated_at: new Date().toISOString() }
      await rest(who.token, 'house_settings?on_conflict=couple_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(row) })
      return send(res, 200, { ok: true })
    }

    if (action === 'reset_pin') {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'use POST' })
      await rest(who.token, 'house_settings?on_conflict=couple_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ couple_id: cid, pin_hash: '', updated_at: new Date().toISOString() }) })
      return send(res, 200, { ok: true })
    }

    if (action === 'vapid_generate') {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'use POST' })
      const k = generateVapid()
      return send(res, 200, { ok: true, publicKey: k.publicKey, privateKey: k.privateKey })
    }

    return send(res, 400, { ok: false, error: 'action desconhecida' })
  } catch (e) {
    return send(res, 502, { ok: false, error: e.message || 'erro' })
  }
}

function safeJson(s) { try { return JSON.parse(s) } catch { return {} } }
