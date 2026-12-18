// Casa: luzes, portão e câmeras (Tuya). Só responde para quem está logado no Nós.
import { notifyPartner } from './push.js'
import { send, requireUser, rest, pinHash, tuya, tuyaDevices, tuyaReady, loadGate } from './_lib.js'

const ID = /^[A-Za-z0-9_-]+$/

export default async function handler(req, res) {
  const who = await requireUser(req, res)
  if (!who) return
  if (!tuyaReady()) return send(res, 500, { ok: false, error: 'Tuya não configurada no servidor' })

  const action = String(req.query.action || '')
  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {}
  try {
    if (action === 'devices') {
      return send(res, 200, { ok: true, devices: await tuyaDevices(await loadGate(who)) })
    }

    if (action === 'command') {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'use POST' })
      const { id, code, value } = body
      if (!ID.test(id || '')) return send(res, 400, { ok: false, error: 'id inválido' })
      const g = await loadGate(who)
      // o portão nunca é acionado por aqui, nem pelo Jarvis: só pelo botão com código
      if (g.id && id === g.id) return send(res, 403, { ok: false, error: 'o portão só abre pelo botão com código' })
      if (!/^switch[A-Za-z0-9_]*$/.test(code || '') || typeof value !== 'boolean') return send(res, 400, { ok: false, error: 'comando não permitido' })
      await tuya('POST', `/v1.0/devices/${id}/commands`, { commands: [{ code, value }] })
      return send(res, 200, { ok: true })
    }

    if (action === 'gate_open') {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'use POST' })
      const g = await loadGate(who)
      if (!g.id) return send(res, 400, { ok: false, error: 'portão não configurado (GATE_ID)' })
      const rows = await rest(who.token, `house_settings?couple_id=eq.${who.coupleId}&select=pin_hash`)
      const saved = rows && rows[0] && rows[0].pin_hash
      if (!saved) return send(res, 400, { ok: false, error: 'crie o código de segurança antes' })
      if (pinHash(String(body.pin || '')) !== saved) return send(res, 403, { ok: false, error: 'código incorreto' })
      await tuya('POST', `/v1.0/devices/${encodeURIComponent(g.id)}/commands`, { commands: [{ code: g.code, value: g.value }] })
      await notifyPartner(who, 'gate_open')
      return send(res, 200, { ok: true })
    }

    if (action === 'stream') {
      const id = String(req.query.id || '')
      if (!ID.test(id)) return send(res, 400, { ok: false, error: 'id inválido' })
      const devs = await tuyaDevices(await loadGate(who))
      const cam = devs.find((d) => d.id === id && /^sp/i.test(d.category))
      if (!cam) return send(res, 403, { ok: false, error: 'não é uma câmera desta conta' })
      const r = await tuya('POST', `/v1.0/devices/${id}/stream/actions/allocate`, { type: 'hls' })
      if (!r || !r.url) return send(res, 502, { ok: false, error: 'a Tuya não devolveu o link do vídeo' })
      return send(res, 200, { ok: true, url: r.url })
    }

    return send(res, 400, { ok: false, error: 'action desconhecida' })
  } catch (e) {
    return send(res, 502, { ok: false, error: e.message || 'erro' })
  }
}

function safeJson(s) { try { return JSON.parse(s) } catch { return {} } }
