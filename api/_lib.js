/* global process */
// Utilidades das funções da Casa (Vercel). Tudo aqui roda no servidor.
// A segurança vem do login do Nós: toda chamada precisa do token do Supabase do casal.
import crypto from 'node:crypto'

const env = (k, d = '') => process.env[k] ?? d

export const SB_URL = env('SUPABASE_URL') || env('VITE_SUPABASE_URL')
export const SB_KEY = env('SUPABASE_ANON_KEY') || env('VITE_SUPABASE_ANON_KEY')

export function send(res, code, body) {
  res.setHeader('Cache-Control', 'no-store')
  res.status(code).json(body)
}

export async function rest(token, path, opts = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...opts,
    headers: {
      apikey: SB_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  })
  if (!r.ok) throw new Error(`Supabase ${r.status}`)
  return r.status === 204 ? null : r.json()
}

// Confere o login e devolve { token, user, name, coupleId } ou responde o erro e devolve null.
export async function requireUser(req, res) {
  if (!SB_URL || !SB_KEY) { send(res, 500, { ok: false, error: 'Supabase não configurado no servidor' }); return null }
  const h = req.headers.authorization || ''
  const token = h.startsWith('Bearer ') ? h.slice(7) : ''
  if (!token) { send(res, 401, { ok: false, error: 'Faça login no Nós' }); return null }
  try {
    const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` } })
    if (!u.ok) { send(res, 401, { ok: false, error: 'Sessão expirada, entre de novo' }); return null }
    const user = await u.json()
    const rows = await rest(token, `profiles?id=eq.${encodeURIComponent(user.id)}&select=name,couple_id`)
    const p = rows && rows[0]
    if (!p || !p.couple_id) { send(res, 403, { ok: false, error: 'Perfil sem casal' }); return null }
    const only = env('ALLOWED_COUPLE_ID')
    if (only && p.couple_id !== only) { send(res, 403, { ok: false, error: 'Acesso não permitido' }); return null }
    return { token, user, name: p.name, coupleId: p.couple_id }
  } catch {
    send(res, 502, { ok: false, error: 'Não consegui validar o login' })
    return null
  }
}

export const pinHash = (pin) => crypto.createHash('sha256').update('nos-casa:' + pin).digest('hex')

// ---------- Tuya Cloud ----------
const T = {
  id: env('TUYA_CLIENT_ID'),
  secret: env('TUYA_SECRET'),
  ep: env('TUYA_ENDPOINT', 'https://openapi.tuyaus.com').replace(/\/$/, ''),
  uid: env('TUYA_UID'),
}
// Configuração do portão: o que o admin salvou no banco vale mais que as variáveis da Vercel.
export const gateCfg = (row) => ({
  id: (row && row.gate_id) || env('GATE_ID'),
  code: (row && row.gate_code) || env('GATE_CODE', 'switch_1'),
  value: row && row.gate_value != null ? row.gate_value : env('GATE_VALUE', 'true') !== 'false',
  statusCode: (row && row.gate_status_code) || env('GATE_STATUS_CODE', 'doorcontact_state'),
  statusOpen: row && row.gate_status_open != null ? row.gate_status_open : env('GATE_STATUS_OPEN_VALUE', 'true') !== 'false',
})
export async function loadGate(who) {
  try {
    const rows = await rest(who.token, `house_settings?couple_id=eq.${who.coupleId}&select=gate_id,gate_code,gate_value,gate_status_code,gate_status_open`)
    return gateCfg(rows && rows[0])
  } catch { return gateCfg(null) }
}
export const isAdmin = (who) => {
  const list = env('ADMIN_EMAILS').toLowerCase().split(/[,\s;]+/).filter(Boolean)
  return !!who.user.email && list.includes(String(who.user.email).toLowerCase())
}
export const envStatus = () => ({
  supabase: !!(SB_URL && SB_KEY),
  tuya: !!(T.id && T.secret && T.uid),
  tuyaEndpoint: T.ep,
  claude: !!env('ANTHROPIC_KEY'),
  admins: !!env('ADMIN_EMAILS'),
  push: !!(env('VAPID_PUBLIC_KEY') && env('VAPID_PRIVATE_KEY')),
  cron: !!(env('CRON_SECRET') && env('SUPABASE_SERVICE_KEY')),
})
export const tuyaReady = () => !!(T.id && T.secret && T.uid)

function sign(method, path, body, token) {
  const t = String(Date.now())
  const bodyHash = crypto.createHash('sha256').update(body).digest('hex')
  const toSign = `${method.toUpperCase()}\n${bodyHash}\n\n${path}`
  const sig = crypto.createHmac('sha256', T.secret).update(T.id + (token || '') + t + toSign).digest('hex').toUpperCase()
  const h = { client_id: T.id, sign: sig, t, sign_method: 'HMAC-SHA256', 'Content-Type': 'application/json' }
  if (token) h.access_token = token
  return h
}

let cached = { token: '', exp: 0 }
async function tuyaToken() {
  if (cached.token && cached.exp > Date.now() + 60000) return cached.token
  const path = '/v1.0/token?grant_type=1'
  const r = await fetch(T.ep + path, { headers: sign('GET', path, '', null) })
  const j = await r.json().catch(() => null)
  if (!j || !j.success) throw new Error('falha ao obter token da Tuya')
  cached = { token: j.result.access_token, exp: Date.now() + Number(j.result.expire_time) * 1000 }
  return cached.token
}

export async function tuya(method, path, body) {
  const tok = await tuyaToken()
  const raw = body === undefined ? '' : JSON.stringify(body)
  const r = await fetch(T.ep + path, { method, headers: sign(method, path, raw, tok), body: raw || undefined })
  const j = await r.json().catch(() => null)
  if (!j || !j.success) throw new Error('Tuya recusou: ' + ((j && j.msg) || r.status))
  return j.result
}

export async function tuyaDevices(g = gateCfg(null)) {
  const res = await tuya('GET', `/v1.0/users/${encodeURIComponent(T.uid)}/devices`)
  return (res || []).map((d) => {
    const codes = {}
    ;(d.status || []).forEach((s) => { if (s.code) codes[s.code] = s.value })
    const switches = (d.status || []).filter((s) => /^switch/.test(s.code || '') && typeof s.value === 'boolean').map((s) => ({ code: s.code, value: s.value }))
    const isGate = !!g.id && d.id === g.id
    let aberto = null
    if (isGate && g.statusCode && g.statusCode in codes) aberto = codes[g.statusCode] === g.statusOpen
    return { id: d.id, name: d.name || d.id, online: !!d.online, category: d.category || '', gate: isGate, aberto, codes, switches }
  })
}
