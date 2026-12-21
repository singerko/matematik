import { memo, useEffect, useState } from 'react';
import { ammoTypes, createTerrain, digCrater, tankPose, tankScale, trajectory, type Shot } from '../lib/tankPhysics';

const fieldView = '0 -119 800 519';
const Valley = memo(function Valley() {
  return <>
    <defs>
      <linearGradient id="day" x2="0" y2="1"><stop stopColor="#2780e8"/><stop offset=".76" stopColor="#bdfbff"/></linearGradient>
      <linearGradient id="ridge" x2="0" y2="1"><stop stopColor="#698acf"/><stop offset="1" stopColor="#77e4df"/></linearGradient>
      <linearGradient id="meadow" x2="0" y2="1"><stop stopColor="#c9f84d"/><stop offset="1" stopColor="#36b160"/></linearGradient>
      <g id="summit">
        <path d="M-250 0L-16-216Q0-235 16-216L230 0Z" fill="url(#ridge)"/>
        <path d="M0-226L24-155L0-127L81-68L57 0H230L16-216Z" fill="#584eab" opacity=".3"/>
        <path d="M-91-147L-16-216Q0-235 16-216L91-140L37-162L22-147L-10-184L-32-157L-47-167Z" fill="#fff"/>
      </g>
      <g id="pine">
        <path fill="#116574" d="M0-110L-29-61H-17L-36-35H-23L-44 0H44L23-35H36L17-61H29Z"/>
        <path fill="#2bb492" d="M0-110L-29-61L-4-72L-36-35L0-49L-43 0L0-14Z"/>
      </g>
      <pattern id="earth" width="93" height="58" patternUnits="userSpaceOnUse">
        <rect width="93" height="58" fill="#75425d"/>
        <path d="M4 13L26 0L55 7L42 25L14 29ZM58 12L84 6L90 41L58 35ZM27 37L49 32L72 48L42 57Z" fill="#a45b59"/>
      </pattern>
    </defs>
    <rect y="-120" width="800" height="520" fill="url(#day)"/>
    <circle cx="635" cy="48" r="44" stroke="#fff9cd44" strokeWidth="23" fill="#ffef91"/>
    <g transform="translate(0 -46)" fill="#fff" opacity=".85">
      <path d="M10 73Q12 48 46 50C60 4 120 12 128 46Q164 32 180 58Q222 52 228 73Z"/>
      <path d="M449 124Q465 99 488 104C512 63 555 77 566 102Q604 98 612 124Z"/>
    </g>
    <use href="#summit" x="125" y="337"/>
    <use href="#summit" x="664" y="368"/>
    <use href="#summit" x="339" y="305"/>
    <path d="M0 148Q124 140 385 287Q639 147 800 164V335H0" fill="#319da1"/>
    <path d="M0 240Q240 158 465 274Q705 188 800 210V350H0" fill="#4ab79a"/>
    {Array.from({length:18},(_,i)=><use key={i} href="#pine" transform={`translate(${i*48} 310) scale(${.35+(i*7%5)*.19})`}/>)}
  </>;
});

const initialTerrain = createTerrain();
const screenY = (height: number) => 344 - height*8;

function Hills({terrain}: {terrain:number[]}) {
  const edge = terrain.map((y,i) => [i*4, screenY(y)]);
  const surface = 'M'+edge.join(' L');
  const dug = edge.map(([x,y],i) =>
    (terrain[i] < initialTerrain[i] ? 'L' : 'M') + x + ' ' + y).join(' ');
  return <>
    <defs>
      <clipPath id="hills"><path d={surface+' V400H0Z'}/></clipPath>
    </defs>
    <g clipPath="url(#hills)">
      <rect y="175" width="800" height="225" fill="url(#earth)"/>
      <g fill="none" strokeLinejoin="round">
        <path d={surface} stroke="#543555" strokeWidth="52"/>
        <path d={surface} stroke="#157655" strokeWidth="40"/>
        <path d={surface} stroke="url(#meadow)" strokeWidth="30"/>
        <path d={surface} stroke="#cbff6a" strokeWidth="10"/>
        <path d={dug} stroke="#61304a" strokeWidth="44"/>
        <path d={dug} stroke="#cd6946" strokeWidth="28"/>
        <path d={dug} stroke="#ffba6c" strokeWidth="9"/>
      </g>
    </g>
    <rect y="348" width="800" height="52" fill="#291e42" opacity=".8"/>
    {Array.from({length:9},(_,i)=><g key={i} transform={`translate(${80+i*80} 0)`}>
      <path stroke="#ffdb8d" strokeWidth="4" d="M0 348V357"/>
      <text y="386" textAnchor="middle" fill="#fff4cc" fontWeight="900" fontSize="24">{10+i*10}</text>
    </g>)}
  </>;
}

function Rover({ side, angle }: { side: number; angle: number }) {
  const color = side ? '#ff7950' : '#52eece';
  const shadow = side ? '#bd3554' : '#008595';
  return <g transform={`scale(${side?-1:1} 1)`} stroke="#192448" strokeWidth="5" strokeLinejoin="round">
    <ellipse rx="47" ry="7" fill="#187353" stroke="none"/>
    <rect x="-40" y="-25" width="80" height="25" rx="13" fill="#263353"/>
    {[-26,0,26].map(x=><circle key={x} cx={x} cy="-12" r="8" fill="#465e80" stroke="#9cb3c9" strokeWidth="4"/>)}
    <path d="M-39-22L-33-40H28L40-22Z" fill={shadow}/>
    <path d="M-24-36L-34-87" fill="none" strokeWidth="4"/>
    <path d="M-33-84L-65-76L-30-65Z" fill={color} strokeWidth="3"/>
    <g transform={`translate(8 -49) rotate(${-angle})`}>
      <rect x="4" y="-7" width="50" height="14" rx="4" fill="#a3bfdf"/>
      <rect x="41" y="-11" width="16" height="22" rx="3" fill={color}/>
    </g>
    <path d="M-25-37Q-27-68-5-69H6Q25-68 25-37Z" fill={color}/>
    <rect x="-11" y="-61" rx="7" width="31" height="17" fill="#162745" strokeWidth="2"/>
    <path d="M0-56V-51M12-56V-51" stroke="#fff" strokeWidth="5" strokeLinecap="round"/>
    <path d="M-33-39H28" stroke={color} strokeWidth="7" strokeLinecap="round"/>
  </g>;
}

interface Props {
  terrain?: number[];
  positions: number[];
  turn: 0 | 1;
  angle: number;
  power: number;
  wind: number;
  shot: Shot | null;
  aiming: boolean;
}

export default function TankField({terrain = initialTerrain, positions, turn, angle, power, wind, shot, aiming}:Props) {
  const [exploded, setExploded] = useState<Shot | null>(null);
  useEffect(() => {
    if (!shot) return;
    const timer = window.setTimeout(() => setExploded(shot), 1000);
    return () => window.clearTimeout(timer);
  }, [shot]);
  const ground = shot && exploded === shot ? digCrater(terrain, shot) : terrain;
  const side = shot?.from ?? turn;
  const aim = shot ?? {start: positions[side], from: side, angle, power, wind};
  const {points} = trajectory(terrain, aim, positions[1-side]);
  // Compress only the sky above the hills to keep high shots on the screen.
  const path = points.map(({x,y})=>[x*8,screenY(y <= 24 ? y : 24+24*Math.tanh((y-24)/24))]);
  const color = ammoTypes[shot?.ammo ?? 0].color;
  return <><svg className="arcade-field" viewBox={fieldView} role="img" aria-label="Kopcovité údolie s dvoma tankami">
    <Valley/>
    <Hills terrain={ground}/>
    {positions.map((position,i)=>{
      const {base, slope} = tankPose(ground, position);
      const degrees = slope*180/Math.PI;
      const barrel = i===side && (aiming || shot) ? aim.angle - (i ? -degrees : degrees) : 20;
      return <g key={i} data-tank={i} transform={`translate(${position*8} ${screenY(base)}) rotate(${-degrees}) scale(${tankScale})`}>
        <Rover side={i} angle={barrel}/>
      </g>;
    })}
    {aiming && !shot && path.slice(1,Math.ceil(path.length*.56)).map(([x,y],i)=>i%Math.max(1,Math.round(path.length/20))===0 &&
      <circle key={i} cx={x} cy={y} r="6" fill="#fff576" stroke="#613450" strokeWidth="2"/>)}
    </svg>
    {shot && <svg className="shot-overlay" viewBox={fieldView} aria-hidden="true">
      <g>
        <circle r="12" fill={color} opacity=".45"/><circle r="6" fill={color} stroke="white" strokeWidth="4"/>
        <animateMotion dur="1s" path={'M'+path[0]+' L'+path.join(' L')} calcMode="linear" fill="freeze"/>
        <set attributeName="opacity" to="0" begin="1s" fill="freeze"/>
      </g>
      {!shot.missedField && <g transform={`translate(${shot.impact*8} ${screenY(shot.height)})`} opacity="0">
        <set attributeName="opacity" to="1" begin="1s" fill="freeze"/>
        <circle fill="#fff8b6">
          <animate attributeName="r" from="0" to={ammoTypes[shot.ammo].craterWidth*4} begin="1s" dur=".35s"/>
          <animate attributeName="opacity" from="1" to="0" begin="1s" dur=".35s"/>
        </circle>
        {Array.from({length:10},(_,i)=>{
          const dx = (i-4.5)*ammoTypes[shot.ammo].craterWidth;
          const dy = 38 + i%3*24;
          return <rect key={i} width="10" height="8" rx="3" fill={i%2?'#9e5646':'#ffc480'}>
            <animateMotion begin="1s" dur=".57s" path={`M0 0 Q${dx/2} ${-dy*2} ${dx} 25`} fill="freeze"/>
          </rect>;
        })}
        <circle stroke={color} fill="none" strokeWidth="10"><animate attributeName="r" from="0" to={ammoTypes[shot.ammo].radius*8} begin="1s" dur=".45s"/></circle>
        {Array.from({length:12},(_,i)=><g key={i} transform={`rotate(${i*30})`}>
          <circle r={5+i%3*2} fill={i%2?color:'#fff799'}><animate attributeName="cy" from="0" to={-54-i%3*23} begin="1s" dur=".5s" fill="freeze"/></circle>
        </g>)}
      </g>}
    </svg>}
  </>;
}
