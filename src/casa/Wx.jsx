// Ilustração do clima (desenho próprio, no estilo de app de clima). Respeita "reduzir movimento".
import { useId } from 'react'

export function wxKind(code, day) {
  if (code === 0 || code === 1) return day ? 'clear-day' : 'clear-night'
  if (code <= 3) return day ? 'cloud-day' : 'cloud-night'
  if (code <= 48) return 'fog'
  if (code <= 67 || (code >= 80 && code <= 82)) return 'rain'
  if (code <= 77 || code === 85 || code === 86) return 'snow'
  return 'storm'
}
export const isDay = (w) => (w && w.is_day !== undefined ? !!w.is_day : new Date().getHours() >= 6 && new Date().getHours() < 18)

export const WX_BG = {
  'clear-day': 'linear-gradient(165deg,#2F8BF0 0%,#6DB8FF 55%,#A8D8FF 100%)',
  'clear-night': 'linear-gradient(165deg,#0A1840 0%,#1E3470 60%,#3A4F8C 100%)',
  'cloud-day': 'linear-gradient(165deg,#5C8FD0 0%,#8FB4DC 55%,#C3D6E8 100%)',
  'cloud-night': 'linear-gradient(165deg,#161F3A 0%,#2E3C5E 60%,#4A5878 100%)',
  rain: 'linear-gradient(165deg,#3E5068 0%,#62788F 60%,#8497AB 100%)',
  storm: 'linear-gradient(165deg,#1E2335 0%,#3A4260 60%,#586080 100%)',
  snow: 'linear-gradient(165deg,#7E97B2 0%,#B3C5D8 60%,#DCE6F0 100%)',
  fog: 'linear-gradient(165deg,#7C8A99 0%,#A5B0BC 60%,#CBD3DB 100%)',
}

const Cloud = ({ x, y, s, o, fill, cls }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
    <g className={`wxc ${cls || ''}`} fill={fill}>
      <circle cx="30" cy="34" r="22" /><circle cx="60" cy="24" r="29" /><circle cx="92" cy="35" r="21" /><rect x="14" y="34" width="92" height="22" rx="11" />
    </g>
  </g>
)
const Drops = ({ n }) => Array.from({ length: n }, (_, i) => (
  <line key={i} className="wxd" style={{ animationDelay: `${(i * 0.13).toFixed(2)}s` }} x1={50 + i * 17} y1={74 + (i % 3) * 8} x2={46 + i * 17} y2={88 + (i % 3) * 8} stroke="#DCEBFF" strokeWidth="2.2" strokeLinecap="round" />
))
const Flakes = ({ n }) => Array.from({ length: n }, (_, i) => (
  <circle key={i} className="wxs" style={{ animationDelay: `${(i * 0.5).toFixed(1)}s` }} cx={46 + i * 16} cy={76 + (i % 3) * 7} r="2.6" fill="#fff" />
))

export function WxArt({ kind, style }) {
  const id = useId().replace(/:/g, '')
  const sun = (r) => (
    <>
      <radialGradient id={id + 's'}><stop offset="0" stopColor="#FFF3B8" /><stop offset=".4" stopColor="#FFD75A" stopOpacity=".95" /><stop offset="1" stopColor="#FFB02E" stopOpacity="0" /></radialGradient>
      <circle className="wxsun" cx="150" cy="52" r={r} fill={`url(#${id}s)`} /><circle cx="150" cy="52" r="23" fill="#FFE585" />
    </>
  )
  const moon = (stars) => (
    <>
      <radialGradient id={id + 'm'}><stop offset="0" stopColor="#E9EEFF" stopOpacity=".55" /><stop offset="1" stopColor="#E9EEFF" stopOpacity="0" /></radialGradient>
      <mask id={id + 'k'}><rect width="200" height="140" fill="#fff" /><circle cx="162" cy="44" r="19" fill="#000" /></mask>
      <circle cx="150" cy="52" r="52" fill={`url(#${id}m)`} /><circle cx="150" cy="52" r="25" fill="#F6F3DC" mask={`url(#${id}k)`} />
      {stars && [[96, 24, 2], [118, 70, 1.6], [60, 48, 1.4], [176, 92, 1.8], [84, 84, 1.3], [188, 20, 1.5]].map(([x, y, r], i) => (
        <circle key={i} className="wxst" style={{ animationDelay: `${i * 0.5}s` }} cx={x} cy={y} r={r} fill="#fff" />
      ))}
    </>
  )
  let g = null
  if (kind === 'clear-day') g = <>{sun(58)}<Cloud x={20} y={74} s={0.5} o={0.55} fill="#fff" cls="b" /></>
  else if (kind === 'clear-night') g = moon(true)
  else if (kind === 'cloud-day') g = <>{sun(46)}<Cloud x={36} y={40} s={1.1} o={0.96} fill="#fff" /><Cloud x={2} y={78} s={0.7} o={0.7} fill="#fff" cls="b" /></>
  else if (kind === 'cloud-night') g = <>{moon(false)}<Cloud x={36} y={40} s={1.1} o={0.92} fill="#B7C1D8" /><Cloud x={2} y={78} s={0.7} o={0.6} fill="#9AA6C0" cls="b" /></>
  else if (kind === 'rain') g = <><Cloud x={30} y={14} s={1.2} o={0.96} fill="#C9D3E0" /><Cloud x={0} y={38} s={0.8} o={0.7} fill="#AEBBCB" cls="b" /><Drops n={8} /></>
  else if (kind === 'snow') g = <><Cloud x={30} y={14} s={1.2} o={0.98} fill="#F2F6FB" /><Flakes n={8} /></>
  else if (kind === 'fog') g = <><Cloud x={30} y={20} s={1.1} o={0.8} fill="#E4EAF0" />{[70, 88, 104].map((y, i) => <rect key={i} className="wxf" style={{ animationDelay: `${i}s` }} x={30 + i * 12} y={y} width={120 - i * 14} height="7" rx="3.5" fill="#fff" opacity=".45" />)}</>
  else g = <><Cloud x={30} y={10} s={1.2} o={0.98} fill="#8E98B0" /><Cloud x={0} y={34} s={0.8} o={0.75} fill="#6F7992" cls="b" /><polygon className="wxb" points="104,62 88,92 100,92 92,118 120,82 106,82 114,62" fill="#FFE585" /><Drops n={6} /></>
  return <svg viewBox="0 0 200 140" aria-hidden="true" style={{ position: 'absolute', right: -6, top: -4, width: '62%', maxWidth: 300, pointerEvents: 'none', ...style }}>{g}</svg>
}
