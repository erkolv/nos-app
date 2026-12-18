import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { casaApi } from '../lib/casa'
import DeployButton from './DeployButton'

const mut = 'rgba(17,17,17,.5)'
const Row = ({ ok, label, hint }) => (
  <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 0', borderTop: '1px solid var(--line)' }}>
    <span style={{ width: 10, height: 10, borderRadius: '50%', background: ok ? '#1f9d55' : '#e0453a', marginTop: 5, flex: 'none' }} />
    <div><div style={{ fontSize: 14, fontWeight: 600 }}>{label}</div>{hint && <div style={{ fontSize: 12.5, color: mut, marginTop: 2, lineHeight: 1.45 }}>{hint}</div>}</div>
  </div>
)
const Field = ({ label, children }) => (
  <label style={{ display: 'block', marginBottom: 12 }}>
    <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: mut, marginBottom: 5 }}>{label}</span>{children}
  </label>
)

export default function AdminPage() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [g, setG] = useState({ gate_id: '', gate_code: 'switch_1', gate_value: true, gate_status_code: 'doorcontact_state', gate_status_open: true })

  const load = useCallback(async () => {
    try {
      const j = await casaApi('admin?action=status')
      setD(j); setErr('')
      setG({ gate_id: j.gate.id || '', gate_code: j.gate.code, gate_value: j.gate.value, gate_status_code: j.gate.statusCode, gate_status_open: j.gate.statusOpen })
    } catch (e) { setErr(e.message) }
  }, [])
  useEffect(() => { load() }, [load])

  const [keys, setKeys] = useState(null)
  async function genKeys() {
    try { const j = await casaApi('admin?action=vapid_generate', { method: 'POST', body: '{}' }); setKeys(j) } catch (e) { setErr(e.message) }
  }

  async function copyKey(v, nome) {
    try { await navigator.clipboard.writeText(v); flash(`Chave ${nome} copiada inteira`) } catch { flash('Não consegui copiar. Selecione a chave inteira à mão.') }
  }

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 2600) }
  async function saveGate() {
    try { await casaApi('admin?action=save_gate', { method: 'POST', body: JSON.stringify(g) }); flash('Portão salvo'); load() } catch (e) { flash(e.message) }
  }
  async function resetPin() {
    if (!confirm('Apagar o código de segurança? Ninguém poderá abrir o portão nem sair do modo Jarvis até criar outro.')) return
    try { await casaApi('admin?action=reset_pin', { method: 'POST', body: '{}' }); flash('Código apagado'); load() } catch (e) { flash(e.message) }
  }

  const sel = { width: '100%', border: 0, outline: 'none', background: '#fff', boxShadow: 'var(--emb)', borderRadius: 14, padding: '12px 14px', fontSize: 14.5 }
  const cams = d ? d.devices.filter((x) => /^sp/i.test(x.category)) : []

  return (
    <div className="casa-scope" style={{ minHeight: '100vh', padding: '28px 22px 80px' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 22, gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-1px', lineHeight: 1.08 }}>Admin</h1>
            <p style={{ color: mut, fontSize: 14, fontWeight: 500, marginTop: 6 }}>Configuração da casa e do Jarvis</p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <DeployButton onDone={load} />
            <Link to="/" className="gl-pill" style={{ textDecoration: 'none' }}>Voltar ao Nós</Link>
          </div>
        </div>

        {err && <div className="gl" style={{ color: '#e0453a', fontWeight: 600, fontSize: 14 }}>{err}</div>}
        {!d && !err && <div className="gl" style={{ color: mut }}>Carregando…</div>}

        {d && (<>
          <div className="gl casa-rise">
            <div className="gl-t">Estado da instalação</div>
            <Row ok={d.env.supabase} label="Supabase ligado ao servidor" hint="Variáveis SUPABASE_URL e SUPABASE_ANON_KEY (ou as VITE_ equivalentes) na Vercel." />
            <Row ok={d.schemaCasa} label="Tabelas da Casa criadas" hint="Rode schema_casa.sql no Supabase, e depois schema_admin.sql." />
            <Row ok={d.env.tuya && !d.tuyaError} label="Tuya conectada" hint={d.env.tuya ? (d.tuyaError || `${d.devices.length} dispositivos encontrados · ${d.env.tuyaEndpoint}`) : 'Faltam TUYA_CLIENT_ID, TUYA_SECRET ou TUYA_UID na Vercel.'} />
            <Row ok={d.env.claude} label="Jarvis (Claude) ligado" hint="Variável ANTHROPIC_KEY na Vercel. A cobrança da API é separada da assinatura do Claude." />
            <Row ok={d.env.push} label="Notificações push ligadas" hint="Gere as chaves no cartão Notificações abaixo e coloque na Vercel: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (Secret) e VAPID_SUBJECT." />
            <Row ok={d.env.cron} label="Lembretes agendados prontos" hint="Opcional: CRON_SECRET e SUPABASE_SERVICE_KEY (Secret) na Vercel. Sem eles, só os avisos do par e do portão funcionam." />
            <Row ok={d.pinSet} label="Código de segurança criado" hint="Crie em Casa > Ajustes da casa. Daqui você só pode apagar." />
            <Row ok={!!d.gate.id} label="Portão escolhido" hint="Escolha o dispositivo na seção abaixo." />
            <Row ok={cams.length > 0} label={`Câmeras encontradas: ${cams.length}`} hint="Para o vídeo abrir, ative o serviço IoT Video Live Stream no projeto da Tuya." />
          </div>

          <div className="gl casa-rise">
            <div className="gl-t">Portão</div>
            <Field label="Dispositivo do portão">
              <select style={sel} value={g.gate_id} onChange={(e) => setG({ ...g, gate_id: e.target.value })}>
                <option value="">Nenhum</option>
                {d.devices.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.category || 'sem categoria'}{x.online ? '' : ' (offline)'}</option>)}
              </select>
            </Field>
            <Field label="Comando que abre (code)"><input className="gl-in" value={g.gate_code} onChange={(e) => setG({ ...g, gate_code: e.target.value })} /></Field>
            <Field label="Sensor de aberto/fechado (code)"><input className="gl-in" value={g.gate_status_code} onChange={(e) => setG({ ...g, gate_status_code: e.target.value })} /></Field>
            {g.gate_id && (() => {
              const dev = d.devices.find((x) => x.id === g.gate_id)
              return dev ? <div style={{ fontSize: 12.5, color: mut, marginBottom: 12, lineHeight: 1.5 }}>Códigos que este aparelho informa agora: {Object.keys(dev.codes).join(', ') || 'nenhum'}</div> : null
            })()}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="gl-pill dark" onClick={saveGate}>Salvar portão</button>
              <button className="gl-pill" onClick={resetPin}>Apagar código de segurança</button>
            </div>
          </div>

          <div className="gl casa-rise">
            <div className="gl-t">Dispositivos da Tuya</div>
            {!d.devices.length ? <div style={{ color: mut, fontSize: 13.5 }}>Nenhum dispositivo. Confira a Tuya acima.</div> : d.devices.map((x) => (
              <div key={x.id} style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
                <div style={{ fontSize: 14.5, fontWeight: 600 }}>{x.name} <span style={{ color: x.online ? '#1f9d55' : '#e0453a', fontSize: 12 }}>{x.online ? 'online' : 'offline'}</span></div>
                <div style={{ fontSize: 12, color: mut, marginTop: 2, wordBreak: 'break-all' }}>{x.category || 'sem categoria'} · {x.id}</div>
                <div style={{ fontSize: 12, color: mut, marginTop: 2 }}>{Object.keys(x.codes).join(', ')}</div>
              </div>
            ))}
          </div>

          <div className="gl casa-rise">
            <div className="gl-t">Notificações</div>
            <div style={{ fontSize: 13, color: mut, lineHeight: 1.5, marginBottom: 12 }}>
              Gere um par de chaves e coloque na Vercel (VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY, esta como Secret), junto com VAPID_SUBJECT = mailto:seu@email. Depois faça um redeploy. A chave privada aparece só aqui, uma vez: não mande em conversa.
            </div>
            <button className="gl-pill dark" onClick={genKeys}>Gerar chaves</button>
            {keys && (<div style={{ marginTop: 12, fontSize: 12, wordBreak: 'break-all', lineHeight: 1.5 }}>
              <div style={{ color: mut }}>VAPID_PUBLIC_KEY</div><div style={{ fontWeight: 600, marginBottom: 6 }}>{keys.publicKey}</div>
              <button className="gl-pill" style={{ marginBottom: 12 }} onClick={() => copyKey(keys.publicKey, 'pública')}>Copiar pública</button>
              <div style={{ color: mut }}>VAPID_PRIVATE_KEY (Secret)</div><div style={{ fontWeight: 600, marginBottom: 6 }}>{keys.privateKey}</div>
              <button className="gl-pill" onClick={() => copyKey(keys.privateKey, 'privada')}>Copiar privada</button>
            </div>)}
          </div>

          <div className="gl casa-rise">
            <div className="gl-t">Pessoas e casal</div>
            {d.users.map((u) => <div key={u.id} style={{ padding: '9px 0', borderTop: '1px solid var(--line)', fontSize: 14.5, fontWeight: 600 }}>{u.name}</div>)}
            <div style={{ fontSize: 12.5, color: mut, marginTop: 10 }}>Código do casal: <b style={{ color: '#111', letterSpacing: 2 }}>{d.inviteCode || '—'}</b></div>
            <div style={{ fontSize: 12.5, color: mut, marginTop: 6 }}>Nome e foto de cada pessoa ficam em Mais &gt; Perfil, no Nós.</div>
          </div>
        </>)}
      </div>
      {msg && <div className="casa-msg" style={{ position: 'fixed', bottom: 28, left: '50%', transform: 'translateX(-50%)', background: '#151515', color: '#fff', padding: '12px 22px', borderRadius: 999, fontSize: 13, fontWeight: 600, zIndex: 50 }}>{msg}</div>}
    </div>
  )
}
