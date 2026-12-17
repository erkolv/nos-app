import { useEffect, useRef, useState } from 'react'
import { C } from '../components/ui'
import { PIN_LEN } from '../lib/casa'

// Teclado de código. onDone(código) devolve true (aceito) ou uma mensagem de erro.
export default function PinPad({ title, hint = 'Digite o código de segurança', onDone, onCancel, light = true, cancelLabel = 'Voltar' }) {
  const [buf, setBuf] = useState('')
  const [msg, setMsg] = useState(hint)
  const [shake, setShake] = useState(false)
  const busy = useRef(false)

  async function press(k) {
    if (busy.current) return
    if (k === 'del') { setBuf((b) => b.slice(0, -1)); return }
    if (buf.length >= PIN_LEN) return
    const next = buf + k
    setBuf(next)
    if (next.length < PIN_LEN) return
    busy.current = true
    const r = await onDone(next)
    if (r === true) return
    setMsg(typeof r === 'string' ? r : 'Código incorreto')
    setShake(true)
    setTimeout(() => { setBuf(''); setShake(false); setMsg(hint); busy.current = false }, 650)
  }

  useEffect(() => {
    const f = (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del') }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  })

  const fg = light ? C.black : '#fff'
  const key = { width: 66, height: 66, borderRadius: '50%', border: 'none', fontSize: 24, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit', background: light ? 'rgba(14,14,12,0.06)' : 'rgba(255,255,255,0.12)', color: fg }
  return (
    <div style={{ textAlign: 'center', color: fg }}>
      {title && <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: '-0.5px', marginBottom: 6 }}>{title}</div>}
      <div style={{ fontSize: 13, color: light ? C.muted : 'rgba(255,255,255,.6)', marginBottom: 18, minHeight: 18 }}>{msg}</div>
      <div className={shake ? 'casa-shake' : ''} style={{ display: 'flex', gap: 16, justifyContent: 'center', marginBottom: 22 }}>
        {Array.from({ length: PIN_LEN }, (_, i) => (
          <i key={i} style={{ width: 13, height: 13, borderRadius: '50%', border: `1.5px solid ${fg}`, background: i < buf.length ? fg : 'transparent', transition: 'background .3s' }} />
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 66px)', gap: 12, justifyContent: 'center' }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => <button key={k} className="casa-pop" style={key} onClick={() => press(String(k))}>{k}</button>)}
        {onCancel ? <button className="casa-pop" style={{ ...key, background: 'transparent', fontSize: 13, fontWeight: 700 }} onClick={onCancel}>{cancelLabel}</button> : <span />}
        <button className="casa-pop" style={key} onClick={() => press('0')}>0</button>
        <button className="casa-pop" style={{ ...key, background: 'transparent', fontSize: 18 }} onClick={() => press('del')} aria-label="Apagar">⌫</button>
      </div>
    </div>
  )
}
