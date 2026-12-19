// ─── TOKENS ──────────────────────────────────────────────────────────────────
export const C = {
  bg:'#E9EAEE', white:'#FFFFFF', black:'#151515', lime:'#FFFFFF',
  dark:'#1A1A18', mid:'#2E2E2C', muted:'rgba(17,17,17,0.5)',
  border:'rgba(14,14,12,0.08)', ok:'#2ECC71', warn:'#FF9F0A',
  err:'#E03A2E', info:'#5AC8FA', blue:'#2A5AC0',
}

export const brl = (v) =>
  'R$ ' + Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2})

export const dtBR = (d) =>
  d ? new Date(d+'T12:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'}) : '—'

// daysLeft agora aceita uma data opcional para o casamento
export const daysLeft = (weddingDateStr) => {
  const d = weddingDateStr ? new Date(weddingDateStr+'T12:00:00') : new Date('2025-08-09T12:00:00')
  return Math.max(0, Math.floor((d - new Date()) / 86400000))
}

// ─── PRIMITIVES ──────────────────────────────────────────────────────────────
import { useState, useRef, useEffect } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import GlassSwitch from '@/components/liquid-glass/controls/Switch'
import GlassCheckbox from '@/components/liquid-glass/controls/Checkbox'

export function Card({ children, style, variant='white', onClick, className }) {
  const bg = {white:C.white,dark:C.black,lime:C.lime,warm:'#FAFAF6',blue:'#C5E8F0'}[variant]
  const border = (variant==='dark'||variant==='lime'||variant==='blue') ? 'none' : `1px solid ${C.border}`
  return (
    <div className={className} onClick={onClick} style={{background:variant==='white'?'rgba(255,255,255,.38)':bg,border:variant==='white'?'none':border,boxShadow:variant==='white'?'0 1px 0 rgba(255,255,255,.95) inset,0 0 0 1px rgba(255,255,255,.55) inset,0 18px 40px rgba(40,50,80,.10),0 2px 6px rgba(40,50,80,.06)':undefined,backdropFilter:variant==='white'?'blur(28px) saturate(185%)':undefined,WebkitBackdropFilter:variant==='white'?'blur(28px) saturate(185%)':undefined,borderRadius:26,padding:18,marginBottom:10,cursor:onClick?'pointer':'default',...style}}>
      {children}
    </div>
  )
}

// Botão de vidro (kit Liquid Glass). 'ghost' continua um botão simples, sem vidro.
const BTN_LOOK = {
  primary:   { material:'tinted', cls:'bg-neutral-900 text-white' },
  secondary: { material:'clear',  cls:'' },
  danger:    { material:'tinted', cls:'bg-[#E03A2E] text-white' },
  warn:      { material:'tinted', cls:'bg-[#FF9F0A] text-white' },
}
export function Btn({ children, onClick, variant='primary', size='md', style, disabled }) {
  if (variant==='ghost') {
    return (
      <button onClick={disabled?undefined:onClick} style={{
        display:'inline-flex', alignItems:'center', gap:5, padding:{sm:'6px 10px',md:'10px 14px',lg:'13px 18px'}[size],
        borderRadius:100, border:'none', background:'transparent', color:C.muted, fontWeight:700,
        fontSize:{sm:12,md:13,lg:14}[size], cursor:disabled?'not-allowed':'pointer', opacity:disabled?0.5:1,
        whiteSpace:'nowrap', flexShrink:0, fontFamily:'inherit', ...style
      }}>{children}</button>
    )
  }
  const look = BTN_LOOK[variant] || BTN_LOOK.primary
  return (
    <GlassButton material={look.material} size={size} className={look.cls} disabled={disabled} onClick={onClick} style={{flexShrink:0, ...style}}>
      {children}
    </GlassButton>
  )
}

export function Input({ value, onChange, placeholder, type='text', style, as:Tag='input', onKeyDown }) {
  const [focused, setFocused] = useState(false)
  // Texto de várias linhas continua um campo simples; os demais são campos de vidro.
  if (Tag==='textarea') {
    return (
      <Tag
        value={value??''} onChange={e=>onChange(e.target.value)}
        placeholder={placeholder} type={type}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
        style={{
          width:'100%', background:'rgba(255,255,255,.55)',
          border:`1.5px solid ${focused?C.black:'rgba(14,14,12,0.08)'}`,
          borderRadius:18, padding:'12px 16px',
          fontSize:16, fontWeight:500, color:C.black, outline:'none',
          resize:'vertical', minHeight:78, fontFamily:'inherit', boxSizing:'border-box', minWidth:0, maxWidth:'100%', ...style
        }}
      />
    )
  }
  return (
    <div style={{width:'100%', minWidth:0, maxWidth:'100%', ...style}}>
      <GlassInput className="w-full" value={value??''} onValueChange={v=>onChange(v??'')} placeholder={placeholder} type={type} onKeyDown={onKeyDown} />
    </div>
  )
}

export function Select({ value, onChange, options, style }) {
  const opts = options.map(o => ({ raw:o.value??o, value:String(o.value??o), label:o.label??o }))
  return (
    <div style={{width:'100%', minWidth:0, maxWidth:'100%', ...style}}>
      <GlassSelect
        className="w-full" label={<span className="sr-only">Selecionar</span>} options={opts.map(({value,label})=>({value,label}))}
        value={value==null?null:String(value)}
        onValueChange={v => { const o = opts.find(x=>x.value===v); if (o) onChange(o.raw) }}
      />
    </div>
  )
}

export function Field({ label, children, style }) {
  return (
    <div style={{marginBottom:14,...style}}>
      <label style={{display:'block',fontSize:11,fontWeight:700,letterSpacing:'0.5px',textTransform:'uppercase',color:C.muted,marginBottom:5}}>{label}</label>
      {children}
    </div>
  )
}

export function Modal({ open, onClose, title, children, maxWidth=480 }) {
  return (
    <GlassDialog open={!!open} onOpenChange={o => { if (!o) onClose?.() }}>
      <GlassDialogContent style={{ maxWidth:`min(94vw, ${maxWidth}px)`, width:'100%' }}>
        <GlassDialogTitle className={title ? '' : 'sr-only'}>{title || 'Janela'}</GlassDialogTitle>
        <div className="min-h-0 min-w-0 overflow-y-auto overflow-x-hidden" style={{ maxHeight:'70vh', padding:'10px 14px 22px', margin:'-10px -14px' }}>{children}</div>
      </GlassDialogContent>
    </GlassDialog>
  )
}

export function ProgressBar({ value, max, color=C.black, style }) {
  const pct = max>0 ? Math.min(100,Math.round((value/max)*100)) : 0
  const over = value>max
  return (
    <div style={style}>
      <div style={{display:'flex',justifyContent:'space-between',fontSize:11,fontWeight:600,marginBottom:4}}>
        <span style={{color:C.muted}}>{brl(value)} de {brl(max)}</span>
        <span style={{color:over?C.err:C.muted}}>{pct}%</span>
      </div>
      <div style={{height:5,background:C.border,borderRadius:100,overflow:'hidden'}}>
        <div style={{height:'100%',width:`${pct}%`,background:over?C.err:color,borderRadius:100,transition:'width 0.5s'}}/>
      </div>
    </div>
  )
}

export function Tag({ children, bg='rgba(14,14,12,0.07)', color=C.muted, style }) {
  return <span style={{display:'inline-block',background:bg,color,fontSize:10,fontWeight:800,padding:'2px 8px',borderRadius:100,letterSpacing:0.2,...style}}>{children}</span>
}

// O vidro claro some em cima de um cartão de vidro; o anel mantém a caixa visível quando está vazia.
export function Checkbox({ checked, onChange }) {
  return (
    <span style={{ display:'inline-flex', flexShrink:0, borderRadius:'50%', boxShadow: checked ? 'none' : 'inset 0 0 0 1.5px rgba(14,14,12,.32)', background: checked ? 'transparent' : 'rgba(255,255,255,.55)' }}>
      <GlassCheckbox checked={!!checked} onChange={() => onChange?.()} label="" shape="circle" color="#151515" size="md" />
    </span>
  )
}

export function Toggle({ checked, onChange, label }) {
  return <GlassSwitch checked={!!checked} onChange={() => onChange?.()} label={label} color="#151515" size="md" labelSide="right" />
}

export function Empty({ icon, title, subtitle }) {
  return (
    <div style={{textAlign:'center',padding:'40px 24px',color:C.muted}}>
      <div style={{fontSize:38,marginBottom:12}}>{icon}</div>
      <div style={{fontSize:16,fontWeight:700,color:C.black,marginBottom:4}}>{title}</div>
      {subtitle && <div style={{fontSize:13,fontWeight:500}}>{subtitle}</div>}
    </div>
  )
}

export function Spinner() {
  return (
    <div style={{display:'flex',justifyContent:'center',padding:40}}>
      <div style={{width:28,height:28,borderRadius:'50%',border:`3px solid ${C.border}`,borderTopColor:C.black,animation:'spin 0.7s linear infinite'}}/>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export function SecHead({ title, subtitle, action }) {
  return (
    <div style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',marginBottom:16}}>
      <div>
        <h2 style={{fontSize:22,fontWeight:900,letterSpacing:'-0.8px',color:C.black,margin:0}}>{title}</h2>
        {subtitle && <p style={{fontSize:12,color:C.muted,marginTop:3,fontWeight:500,margin:0}}>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function SubTabs({ tabs, active, onChange }) {
  const box = useRef(null)
  const drag = useRef(null)
  // As abas de vidro seguram o gesto de arrastar; aqui o arrasto horizontal rola a faixa.
  const down = e => { const b = box.current; if (b) drag.current = { x: e.clientX, left: b.scrollLeft, moved: false } }
  const move = e => {
    const d = drag.current, b = box.current
    if (!d || !b) return
    const dx = e.clientX - d.x
    if (!d.moved && Math.abs(dx) > 8) d.moved = true
    if (d.moved) { e.stopPropagation(); b.scrollLeft = d.left - dx }
  }
  const up = e => { if (drag.current?.moved) { e.stopPropagation(); const d = drag.current; setTimeout(() => { if (drag.current === d) drag.current = null }, 0) } else drag.current = null }
  const click = e => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault() } }
  // mantém a aba escolhida visível
  useEffect(() => {
    const b = box.current; if (!b) return
    const el = b.querySelector('[aria-checked="true"], [data-state="checked"], [aria-selected="true"]')
    if (el) { const r = el.getBoundingClientRect(), br = b.getBoundingClientRect(); if (r.left < br.left || r.right > br.right) b.scrollLeft += (r.left + r.right) / 2 - (br.left + br.right) / 2 }
  }, [active])
  return (
    <div ref={box} className="subtabs-scroll" onPointerDownCapture={down} onPointerMoveCapture={move} onPointerUpCapture={up} onPointerCancelCapture={up} onClickCapture={click}
      style={{marginBottom:18,overflowX:'auto',paddingBottom:2,scrollbarWidth:'none'}}>
      <GlassTabs aria-label="Seções" size="md" value={active} onValueChange={onChange}
        options={tabs.map(t => ({ value:t.id, label:t.label }))} />
    </div>
  )
}

export function Grid2({ children, gap=10 }) {
  return <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap,marginBottom:10}}>{children}</div>
}

export function ListRow({ children, style }) {
  return <div style={{display:'flex',alignItems:'center',gap:12,padding:'11px 16px',borderBottom:`1px solid ${C.border}`,...style}}>{children}</div>
}

// ─── ICONS ───────────────────────────────────────────────────────────────────
export const Icons = {
  Home:    () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 9L12 2l9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
  Cal:     () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  Star:    () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
  Card:    () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>,
  More:    () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="19" r="1" fill="currentColor"/></svg>,
  Bell:    () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>,
  Search:  () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  SmartHome:()=> <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 9L12 2l9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
  Plus:    () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  Trash:   () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>,
  Edit:    () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  Chevron: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>,
  Clip:    () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>,
}
