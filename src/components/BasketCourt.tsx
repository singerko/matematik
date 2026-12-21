import { memo } from 'react';
import { hoop, type BallState } from '../lib/basketballPhysics';

const City = memo(function City() {
  return <>
    <defs>
      <linearGradient id="dusk" x2="0" y2="1">
        <stop stopColor="#282573"/><stop offset=".37" stopColor="#8c46c1"/><stop offset=".7" stopColor="#fb7190"/><stop offset="1" stopColor="#ffdc72"/>
      </linearGradient>
      <linearGradient id="floor" x2="0" y2="1"><stop stopColor="#fc9464"/><stop offset="1" stopColor="#bb4357"/></linearGradient>
      <radialGradient id="sunset"><stop stopColor="#ffd571"/><stop offset="1" stopColor="#ff925b" stopOpacity="0"/></radialGradient>
      <radialGradient id="orange" cx=".28" cy=".2" r=".8">
        <stop stopColor="#fff794"/><stop offset=".5" stopColor="#ff9726"/><stop offset="1" stopColor="#dc4213"/>
      </radialGradient>
      <pattern id="windows" width="21" height="32" patternUnits="userSpaceOnUse">
        <rect width="21" height="32" fill="#292662"/>
        <path stroke="#9352a1" strokeWidth="5" d="M5 5v8m10 5v8"/><path stroke="#ffb57d" strokeWidth="5" d="M5 19v7"/>
      </pattern>
      <pattern id="mesh" width="20" height="20" patternUnits="userSpaceOnUse">
        <path stroke="#b09ce1" strokeWidth="1.5" opacity=".6" d="M0 0L20 20M0 20L20 0"/>
      </pattern>
      <g id="flood">
        <path stroke="#191d4f" strokeWidth="8" d="M0 0V231"/>
        <rect x="-47" y="-19" width="94" height="40" rx="8" fill="#161c4a"/>
        {Array.from({length:10},(_,i)=><circle key={i} cx={i%5*17-34} cy={i<5?-7:9} r="6" fill="#ffffcd"/>)}
        <path d="M-44 20H44L107 231H-107Z" fill="#ffefcb" opacity=".12"/>
      </g>
    </defs>
    <rect y="-125" width="760" height="470" fill="url(#dusk)"/>
    {Array.from({length:38},(_,i)=><circle key={i} cx={i*131%760} cy={i*i*31%203-110} r={i%3*.65+.9} fill="white" opacity=".8"/>)}
    <circle cx="488" cy="169" r="189" fill="url(#sunset)"/>
    <circle cx="488" cy="169" r="78" fill="#fff5a8"/>
    <path d="M365 181H600M380 197H600M380 215H600M398 234H600" stroke="#ff996d" strokeWidth="7"/>
    <path fill="#ffc7b7" opacity=".48" d="M-20 65L165 39L112 57L311 35L177 66ZM535 64L780 28V54Z"/>
    {[...Array(20)].map((_,i)=><rect key={i} x={i*41-10} y={151+i*i*41%111} width="46" height="187" fill="#a64683"/>)}
    {[155,202,261,231,173,204,267,241,266,280,232,185,217,146].map((y,i)=>
      <g key={i} transform={`translate(${i*57-18} ${y})`}>
        <rect x="9" y="-11" width="34" height="16" fill="#302061"/>
        <rect width="54" height="212" fill="url(#windows)"/>
        <path d="M0 0H54" stroke="#f77998" strokeWidth="4"/>
      </g>)}
    <use href="#flood" x="85" y="106"/><use href="#flood" x="608" y="106"/>
    <rect y="270" width="760" height="70" fill="url(#mesh)"/>
    <path stroke="#171c49" strokeWidth="8" d="M0 270H760M182 270V340M393 270V340M556 270V340"/>
    <path stroke="#72fbff" strokeWidth="5" d="M0 337H760"/>
    <rect y="340" width="760" height="95" fill="url(#floor)"/>
    {Array.from({length:26},(_,i)=><path key={i} stroke="#8b3359" strokeWidth="2" opacity=".45" d={`M${i*32} 340l${(i-12)*10} 95`}/>)}
    <path d="M0 353H760M0 376H760M0 410H760" stroke="#8c3950" opacity=".5" strokeWidth="2"/>
    <path d="M760 360H485V405H760M485 360C372 360 372 405 485 405Z" fill="#d43367" stroke="#ffe0bd" strokeWidth="5"/>
    <path d="M402 340C175 365 204 404 359 440" stroke="#ffe4cf" strokeWidth="6" fill="none"/>
    <ellipse cx="707" cy="382" rx="45" ry="10" fill="#441d56" opacity=".5"/>
    <path d="M706 380V204L688 188" stroke="#152149" strokeWidth="22" fill="none"/>
    <rect x="689" y="292" width="35" height="87" rx="6" fill="#3157ba"/>
    <path stroke="#6de9ff" strokeWidth="7" d="M697 303V368"/>
    <rect x="684" y="135" width="18" height="105" rx="5" fill="#d1fbff" stroke="#2d255e" strokeWidth="4"/>
    <path d="M685 172V219" stroke="#ff5d43" strokeWidth="7"/>
  </>;
});

function FoxPlayer({ shooting }: { shooting:boolean }) {
  return <>
    <ellipse cy="382" rx="48" ry="10" fill="#592348" opacity=".58"/>
    <g className={shooting ? 'fox-throw' : ''} stroke="#471e42" strokeWidth="4" strokeLinejoin="round">
      <path d="M-16 351Q-52 355-52 318Q-35 333-12 329" fill="#ff7c20"/>
      <path d="M-49 325L-35 331L-31 342L-40 339L-42 344Z" fill="white" stroke="none"/>
      <path d="M-13 349L-23 373M10 348L16 373" strokeWidth="13"/>
      <path d="M-32 379H-10Q-9 365-29 369ZM8 379H33Q31 367 11 369Z" fill="#4dffff"/>
      <path d="M-21 358L-15 309H14L21 358Z" fill="#08a5bf"/>
      <text x="0" y="347" textAnchor="middle" fill="white" stroke="none" fontSize="27" fontWeight="900">7</text>
      <path d="M-32 279L-35 251L-12 264Q0 260 14 264L33 251L32 280Q46 316 2 317Q-39 316-32 279Z" fill="#ff8627"/>
      <path d="M-30 292Q-13 287 6 300Q19 285 33 292Q29 314 1 314Q-24 314-30 292" fill="#fff8d8" stroke="none"/>
      <path d="M-32 276Q0 268 32 276" stroke="#29eafa" strokeWidth="9" fill="none"/>
      <path d="M-11 287v3M21 287v3M4 299h5" strokeWidth="8" strokeLinecap="round"/>
      <path d="M0 305Q7 312 14 305" strokeWidth="3" fill="none"/>
      <g className={shooting ? 'fox-arm' : ''}>
        <path d="M-11 325Q3 349 32 343" fill="none" strokeWidth="18" strokeLinecap="round"/>
        <path d="M-11 325Q3 349 32 343" fill="none" stroke="#ff982f" strokeWidth="11" strokeLinecap="round"/>
      </g>
    </g>
  </>;
}

export default function BasketCourt({ frames, frame, last, scored }: {
  frames: BallState[]; frame: number | null; last?: BallState[]; scored:boolean;
}) {
  const b = frames[frame ?? 0];
  const flying = frame !== null;
  const start = frames[0].x;
  return <svg className="arcade-field" viewBox="0 -105 760 535" role="img" aria-label="Basketbalové ihrisko pri západe slnka">
    <City/>
    <g transform={`translate(${hoop.x} ${hoop.y})`}>
      <g className={scored && flying && b.y>210 && b.x>620 ? 'net-swish' : ''} stroke="#fff" strokeWidth="3">
        <path fill="#f3edff55" d="M-26 0L-14 49H14L26 0Z"/>
        <path fill="none" d="M-25 0L12 49M-10 0L17 32M10 0L21 15M25 0L-12 49M10 0L-17 32M-10 0L-21 15"/>
      </g>
      <path d="M-28 0H35" stroke="#6f2943" strokeWidth="13" strokeLinecap="round"/>
      <path d="M-28-2H35" stroke="#ff7938" strokeWidth="8" strokeLinecap="round"/>
    </g>
    <g transform={`translate(${start-40} 0)`}><FoxPlayer shooting={flying}/></g>
    {!flying && last && <polyline points={last.map(p=>p.x+','+p.y).join(' ')} stroke="#b2ffff" strokeWidth="4" opacity=".72" fill="none" strokeDasharray="9 10"/>}
    {!flying && frames.slice(9,110).map((p,i)=>i%9===0 && <circle key={i} cx={p.x} cy={p.y} r={7-i*.035} fill="#ffed6c" stroke="#56325e" strokeWidth="2"/>)}
    {flying && frames.slice(Math.max(0,frame-23),frame).reverse().map((p,i)=>i%2===0 && <circle key={i} cx={p.x} cy={p.y} r={12-i*.48} fill="#ffe280" opacity=".6"/>)}
    <g transform={`translate(${b.x} ${b.y}) rotate(${b.rotation*57})`} stroke="#55223a" strokeWidth="2.6">
      <circle r="16" fill="url(#orange)"/>
      <path d="M-15 0H15M0-15V15M-11-11Q-2 0-11 11M11-11Q2 0 11 11" fill="none"/>
    </g>
  </svg>;
}
