import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { C, Card, Btn } from './ui'
import { pushState, enablePush, disablePush, testPush } from '../lib/push'

// Ativar notificações neste aparelho (cada aparelho se inscreve uma vez).
export default function PushCard() {
  const { user, coupleId } = useAuth()
  const [st, setSt] = useState('...')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const refresh = () => pushState().then(setSt)
  useEffect(() => { refresh() }, [])

  async function run(fn, ok) {
    setBusy(true); setMsg('')
    try { await fn(); if (ok) setMsg(ok) } catch (e) { setMsg(e.message) }
    setBusy(false); refresh()
  }
  const info = {
    '...': 'Verificando…',
    unsupported: 'Este navegador não suporta notificações.',
    'needs-install': 'No iPhone, abra o Nós no Safari, toque em Compartilhar > Adicionar à Tela de Início, abra o app pelo ícone novo e volte aqui para ativar.',
    denied: 'As notificações estão bloqueadas para o Nós neste aparelho. Libere em Ajustes do aparelho > Notificações > Nós.',
    off: 'Receba avisos de tarefas, compromissos, mercado e portão, e o resumo do dia.',
    on: 'Ligadas neste aparelho.',
  }[st]
  return (
    <>
      <div style={{fontSize:10,fontWeight:700,textTransform:'uppercase',letterSpacing:'.5px',color:C.muted,marginBottom:8}}>Notificações</div>
      <Card style={{marginBottom:12}}>
        <div style={{fontSize:13,fontWeight:500,color:C.muted,lineHeight:1.5,marginBottom:st==='off'||st==='on'?12:0}}>{info}</div>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
          {st === 'off' && <Btn size="sm" disabled={busy} onClick={() => run(() => enablePush(user, coupleId), 'Notificações ligadas. Toque em Testar.')}>Ativar notificações</Btn>}
          {st === 'on' && <>
            <Btn size="sm" disabled={busy} onClick={() => run(async () => { const r = await testPush(); if (!r.sent) throw new Error('Nada foi enviado. Desative e ative de novo.') }, 'Teste enviado.')}>Testar</Btn>
            <Btn size="sm" variant="secondary" disabled={busy} onClick={() => run(disablePush, 'Notificações desligadas.')}>Desativar</Btn>
          </>}
        </div>
        {msg && <div style={{fontSize:12,fontWeight:600,marginTop:10}}>{msg}</div>}
      </Card>
    </>
  )
}
