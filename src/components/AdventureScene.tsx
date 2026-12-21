import { memo, useLayoutEffect, useRef, useState } from 'react';
import { worlds, type Stage, type Runner, type Trail } from '../lib/adventure';
import RunnerFox from './RunnerFox';

const palettes = {
    meadow: ['#39b7fa','#fffbce','#77c6cc','#52ae99','#158479','#83d938','#299049'],
    autumn: ['#ff9360','#fff2ab','#db957a','#c76642','#963e48','#ffb332','#d95520'],
    snow: ['#6093e6','#ffe9ef','#8bafdf','#6296bf','#386287','#fafcff','#9ad9ef'],
    spring: ['#63c9fa','#fff5dc','#9fc6d6','#69b6a1','#b65394','#ffa2c7','#e66897'],
    desert: ['#fb9943','#fff1ab','#eda86b','#d47656','#337d65','#ffdb71','#d98b2a'],
    ice: ['#354899','#95ffef','#7186ce','#467db7','#244a85','#e8faff','#5ad8ff'],
    space: ['#161642','#9559d8','#6855ac','#44368c','#292262','#74f5ff','#5777dd'],
};
const repeat = (count: number, draw: (i: number) => React.ReactNode) => Array.from({length: count}, (_, i) => draw(i));

const Artwork = memo(function Artwork({ theme }: { theme: keyof typeof palettes }) {
    const [sky, light, mountain, hill, dark, leaf, shade] = palettes[theme];
    return <defs>
        <linearGradient id="river" x2="0" y2="1">
            <stop stopColor="#52fcfa"/><stop offset=".23" stopColor="#13bfee"/><stop offset="1" stopColor="#1741a7"/>
        </linearGradient>
        <radialGradient id="vortex">
            <stop stopColor="#14093a"/><stop offset=".6" stopColor="#6511b7"/><stop offset="1" stopColor="#f13daa"/>
        </radialGradient>
        <g id="reed" strokeLinecap="round">
            <path d="M0 0L-8-45M3 0L8-32" stroke="#1b8769" strokeWidth="5"/>
            <path d="M-8-45L-10-56M8-32L10-44" stroke="#974030" strokeWidth="8"/>
            <path d="M0 1Q-22-9-24-25Q-5-17 0 1M2 0Q5-20 23-25Q18-6 2 0" fill="#64c52a"/>
        </g>
        <g id="mushroom" stroke="#6b2845" strokeWidth="3">
            <path d="M-16 0L-11-16H11L16 0" fill="#ffe5ae"/>
            <path d="M-31-9Q-25-37 0-37Q25-37 31-9Q0-4-31-9" fill="#ff4356"/>
            <path d="M-10-19L0-28L10-19" fill="none" stroke="#fff9c6" strokeWidth="6"/>
            <circle cx="-21" cy="-16" r="4" fill="white" stroke="none"/>
            <circle cx="21" cy="-16" r="4" fill="white" stroke="none"/>
        </g>
        <linearGradient id="sky" x2="0" y2="1"><stop stopColor={sky}/><stop offset=".68" stopColor={light}/></linearGradient>
        <linearGradient id="grass" x2="0" y2="1"><stop stopColor={leaf}/><stop offset="1" stopColor={shade}/></linearGradient>
        <radialGradient id="glow"><stop stopColor="#fffbb3"/><stop offset="1" stopColor="#fff8b6" stopOpacity="0"/></radialGradient>
        <radialGradient id="portal"><stop stopColor="white"/><stop offset=".55" stopColor="#62fff5"/><stop offset="1" stopColor="#3485fc"/></radialGradient>
        <g id="cloud" fill="white">
            <path d="M0 0Q-6-21 25-22C27-69 82-67 88-38Q118-48 123-18Q154-19 151 0Z"/>
            <ellipse cx="70" cy="8" rx="56" ry="3" opacity=".6"/>
        </g>
        <g id="peak">
            <path fill={mountain} d="M-270 0L-25-292Q0-322 25-290L250 0Z"/>
            <path fill={hill} opacity=".56" d="M0-305L18-234L-12-182L48-160L92 0H250L25-290Q10-306 0-305"/>
            {theme !== 'desert' && <path fill="#fff" opacity=".84" d="M-91-213L-25-292Q0-322 25-290L83-215L36-239L21-215L-14-255L-36-228L-48-238Z"/>}
        </g>
        <g id="tree">
            {theme === 'desert' ? <path fill="none" stroke={dark} strokeWidth="22" strokeLinecap="round" d="M0 0V-155M0-80Q-40-80-40-99V-122M0-48Q40-48 40-68V-92"/> :
            <>
                <path fill="#74445a" d="M-12 0L-4-143H5L13 0Z"/>
                <path fill={dark} d="M0-223Q-15-173-54-138L-30-140Q-43-111-69-92L-39-95L-80-43Q0-12 80-43L39-95L69-92Q43-111 30-140L54-138Q15-173 0-223"/>
                <path fill={shade} d="M0-223Q-15-173-54-138L-30-140L-69-92L-39-95L-80-43L0-69L-12-100L26-111L-6-149L17-148Z"/>
                <path fill={leaf} d="M0-223Q-15-173-54-138L-23-156L-18-146L-3-169L21-163Z M-30-140L-69-92L-38-110L-36-98L-7-125Z M-39-95L-80-43L-43-66L-44-53L-18-80Z"/>
            </>}
        </g>
        <g id="bush">
            <path fill={dark} d="M-88 0Q-89-42-55-39Q-45-84-5-54Q39-103 59-42Q96-45 99 0"/>
            <path fill="url(#grass)" d="M-90 0Q-86-34-49-25Q-41-57-16-37Q13-65 41-29Q74-37 88 0"/>
            <path fill={leaf} d="M-19-7Q-40-17-37-29Q-17-24-19-7M-10-8Q-12-33 10-34Q10-20-10-8"/>
        </g>
        <pattern id="soil" width="104" height="75" patternUnits="userSpaceOnUse">
            <rect width="104" height="75" fill={theme === 'space' ? dark : '#91494a'}/>
            <path fill="#ffb365" opacity=".32" d="M5 8L24 4L46 16L37 35L15 30ZM55 25L84 6L101 12L95 43L63 47ZM22 48L42 42L66 59L40 72Z"/>
            <path fill="#562f47" opacity=".45" d="M15 30L37 35L46 16L42 39L20 37ZM63 47L95 43L91 50L61 53Z"/>
        </pattern>
        <pattern id="turf" width="84" height="42" patternUnits="userSpaceOnUse">
            <path d="M0 0H84V23Q70 45 53 24Q35 33 31 19Q18 39 0 23Z" fill={dark}/>
            <path d="M0 0H84V14Q70 35 53 16Q35 28 31 12Q18 30 0 14Z" fill="url(#grass)"/>
            <path d="M0 0H84V6L69 10L63 6L50 9L34 5L18 11L16 6H0Z" fill={leaf}/>
        </pattern>
        <g id="star">
            <circle r="33" fill="url(#glow)"/>
            <path d="M0-19L6-7L19-5L10 5L12 18L0 12L-12 18L-10 5L-19-5L-6-7Z" stroke="#af5909" strokeWidth="5" strokeLinejoin="round" fill="#ffad00"/>
            <path d="M0-17L5-6L17-4L8 4L11 15L0 9L-11 15L-8 4L-17-4L-5-6Z" fill="#ffde24" stroke="#fff9ba" strokeWidth="3" strokeLinejoin="round"/>
            <path d="M0-13V0L-13-3L-4-5Z" fill="white"/>
        </g>
        <g id="castle">
            <path d="M0-110V-164L36-153L0-143" fill="#ee5772" stroke="#b25173" strokeWidth="3"/>
            {[-37,0,37].map(x => <g key={x} transform={`translate(${x} 0) scale(1 ${x ? .68 : 1})`}>
                <rect x="-19" y="-94" width="38" height="99" fill="#fff4d8"/>
                <rect y="-94" width="19" height="99" fill="#e1bed0"/>
                <path d="M-26-89L0-137L26-89Z" fill="#9754a0"/>
                <path d="M-26-89L0-137V-89Z" fill="#ee6481"/>
                <rect x="-5" y="-78" width="10" height="22" rx="5" fill="#64507e"/>
            </g>)}
            <path d="M-36 0V-38H36V0Z" fill="#fff4d8"/>
            <path d="M-12 0V-15A12 12 0 0 1 12-15V0" fill="#735282"/>
        </g>
        <g id="mill">
            <path d="M-41 0L-24-111H24L41 0Z" fill="#ffefbf"/>
            <path d="M0-110H24L41 0H0Z" fill="#f3b285"/>
            <path d="M-33-102L0-146L33-102Z" fill="#b63f5d"/>
            <path d="M-10 0V-22A10 10 0 0 1 10-22V0" fill="#733d52"/>
            <g transform="translate(0 -93)">
                <g className="mill-blades">
                    {repeat(4,i=><g key={i} transform={`rotate(${i*90})`}>
                        <path d="M0 0V-86" stroke="#794048" strokeWidth="7"/>
                        <path d="M0-86H20L11-20H0Z" fill="#fffdf3" stroke="#c56845" strokeWidth="3"/>
                    </g>)}
                </g>
                <circle r="10" fill="#ffbe30" stroke="#7a4141" strokeWidth="4"/>
            </g>
        </g>
        <g id="planet">
            <circle r="42" fill="#ee7b9d"/>
            <path d="M-36-14Q0-3 36-14M-26 21Q0 28 26 21" stroke="#ffb38f" strokeWidth="10" fill="none"/>
            <ellipse rx="75" ry="16" stroke="#ffe0a6" strokeWidth="7" fill="none"/>
        </g>
        <g id="balloon">
            <path stroke="#92485c" strokeWidth="2" fill="none" d="M-24-38L-9 0H9L24-38"/>
            <path fill="#b45644" d="M-13-4H13L10 11H-10Z"/><rect x="-15" y="-6" width="30" height="6" rx="2" fill="#ffb542"/>
            <path fill="#ef4c51" d="M-14-26C-112-130 110-130 14-26Z"/>
            <path fill="#fff2b0" d="M-8-26C-60-130 60-130 8-26Z"/>
            <path fill="#ff9348" d="M-3-26Q-11-104 0-104Q11-104 3-26Z"/>
        </g>
        <g id="flower">
            <path stroke={dark} strokeWidth="4" d="M0 0V-19"/>
            {repeat(5,i => <circle key={i} cy="-25" r="5" fill="#fff9e7" transform={`rotate(${i*72} 0 -19)`}/>)}
            <circle cy="-19" r="5" fill="#ffab23"/>
        </g>
    </defs>;
});

const Scenery = memo(function Scenery({width, ground, theme, gate}: {gate:number; width:number; ground:number; theme:keyof typeof palettes}) {
    const [, , ,hill,dark] = palettes[theme];
    const night = theme === 'space' || theme === 'ice';
    return <>
        <circle cx={width*.73} cy={ground*.29} r="146" fill="url(#glow)"/>
        <circle cx={width*.73} cy={ground*.29} r="46" fill={night ? '#f5eaff' : '#fffbb5'} stroke="#ffffff55" strokeWidth="9"/>
        {theme === 'space' && <use href="#planet" transform={`translate(${width*.28} ${ground*.31}) rotate(-23)`}/>}
        {theme === 'ice' && <path d={`M0 78Q${width*.45} ${ground*.55} ${width} 78`} fill="none" stroke="#65ffd9" strokeWidth="60" opacity=".22"/>}
        {night ? repeat(65, i=><circle key={i} fill="white" cx={i*139%width} cy={i*i*113%ground} r={i%3*.7+.4}/>) :
            <g transform={`translate(${width*(gate%2 ? .54 : .24)} ${ground*.34}) scale(${Math.min(1,ground/530)})`}><use className="float" href="#balloon"/></g>}
        {repeat(Math.ceil(width/305)+4,i=><use key={i} href="#cloud" opacity={night ? .17 : .74}
            transform={`translate(${305*i-68} ${ground*(.23+(i*3%5)*.064)}) scale(${.7+i%3*.25})`}/>)}
        {!night && <g transform={`translate(${width*.42} ${ground*.43})`} stroke="#367997" strokeLinecap="round" strokeWidth="3.5" fill="none">
            <path d="M0 0Q11-4 18 7Q22-6 34-8M-30 26Q-22 24-17 31Q-13 22-4 22M51 12Q58 8 63 16Q68 8 75 9"/>
        </g>}
        {repeat(Math.ceil(width/266)+3,i=><use key={i} href="#peak"
            transform={`translate(${266*i+26} ${ground}) scale(1 ${ground/600*(.82+(i*7%5)*.081)})`}/>)}
        {repeat(Math.ceil(width/360)+3,i=><g key={i} transform={`translate(${360*i} ${ground})`}>
            {i%2===1 && theme !== 'space' && <use href={gate%2 && !night ? '#mill' : '#castle'} transform={`translate(4 ${-ground*.33}) scale(${ground/920})`}/>}
            <ellipse cy={-ground*.04} rx="304" ry={ground*(.22+i%2*.085)} fill={hill}/>
            <path fill={dark} opacity=".38" d="M-200 0Q0-246 240 0"/>
        </g>)}
    </>;
});

const Forest = memo(function Forest({ length, space }: {length:number; space:boolean}) {
    return <>
        {repeat(Math.ceil(length/191),i=><g key={i} transform={`translate(${191*i} 0)`}>
            {space ? <path fill="#955cd7" stroke="#e0baff" strokeWidth="4" d="M-25 0L-45-76L0-130L22-69L55-87L37 0Z"/> :
                <use href="#tree" transform={`scale(${.57+i%3*.24})`}/>}
            <use href="#bush" x="48"/><use href="#bush" x="142" transform="scale(1 .65)"/>
            <use href="#flower" x="87"/><use href="#flower" transform="translate(103 0) scale(.67)"/>
        </g>)}
    </>;
});

const Ground = memo(function Ground({path,depth,width}: {path:Trail;depth:number;width:number}) {
    return <>
        {Array.from({length:path.gaps.length+1}, (_,i)=>{
            const x = path.gaps[i-1]?.end ?? 0;
            const end = path.gaps[i]?.start ?? width;
            return <g key={x}>
                <rect x={x} width={end-x} height={depth} fill="url(#soil)"/>
                <rect x={x} width={end-x} height="38" fill="url(#turf)"/>
            </g>;
        })}
        {path.gaps.map(({start,end,kind,spring})=>{
            const span = end-start;
            const middle = span/2;
            return <g key={start} transform={`translate(${start} 0)`}>
                {kind === 'water' ? <>
                    <rect y="8" width={span} height={depth} fill="url(#river)"/>
                    <svg width={span} height={depth} overflow="hidden">
                        <g className="stream-waves">
                            {repeat(10,i=><path key={i} d={`M${i*32} 9q8-10 16 0t16 0`} fill="none" stroke="#dbffff" strokeWidth="5"/>)}
                        </g>
                        <path d={`M8 28h20 M${span-30} 18h16 M${middle} 45h28`} stroke="#b7fcff" strokeLinecap="round" strokeWidth="3"/>
                        <g transform={`translate(${middle-5} 53)`}>
                            <g className="float">
                                <path d="M-10 0L-23-9V9Z" fill="#ff8127"/>
                                <ellipse rx="15" ry="9" fill="#ffca48"/>
                                <path d="M-3-7Q-8 0-3 7" fill="none" stroke="#fff3ca" strokeWidth="4"/>
                                <circle cx="8" cy="-2" r="2.6" fill="#182454"/>
                                <circle cx="22" cy="-11" r="3" fill="none" stroke="#e1fff9" strokeWidth="2"/>
                            </g>
                        </g>
                    </svg>
                    {spring ? <>
                        <use href="#mushroom" x="-26"/><use href="#mushroom" x={span+26}/>
                    </> : <>
                        <use href="#reed" transform={`translate(${span+12} 0) scale(.8)`}/>
                        <path d="M-55 0H-5" stroke="#ffed6c" strokeWidth="7" strokeLinecap="round"/>
                    </>}
                </> : <>
                    <rect width={span} height={depth} fill="#341453"/>
                    <ellipse cx={middle} cy="9" rx={middle+4} ry="24" fill="url(#vortex)" stroke="#ffacf9" strokeWidth="4"/>
                    <g transform={`translate(${middle} 7) scale(1 .47)`}>
                        <path className="warp-spin" d="M0 0C14 14 27-9 7-16S-34 2-17 21S31 31 34-4" stroke="#ffacff" strokeWidth="6" fill="none" strokeLinecap="round"/>
                    </g>
                    <g transform={`translate(${middle} -58)`}>
                        <g className="float">
                            <circle r="23" fill="#6a208a" stroke="#ff96ff" strokeWidth="4"/>
                            <path d="M-10-3a11 11 0 1 1 3 12M-12-13v12h12" stroke="white" fill="none" strokeWidth="4" strokeLinecap="round"/>
                        </g>
                    </g>
                    {repeat(5,i=><ellipse key={i} cx={middle} cy={38+i*18} rx={middle*.86-i*5} ry="5" stroke="#c269ff" strokeWidth="3" fill="none" opacity={1-i*.17}/>)}
                    <path d="M-55 0H-5" stroke="#ffed6c" strokeWidth="7" strokeLinecap="round"/>
                </>}
            </g>;
        })}
    </>;
});

const Terrain = memo(function Terrain({path}: {path:Trail}) {
    return <>
        {path.ledges.map(p => <g key={p.x} transform={`translate(${p.x} ${-p.height}) scale(${p.width/114} 1)`}>
            <path fill="#61374b" d="M-57 8H57L40 33L24 32L8 49L-28 40Z"/>
            <path fill="#cf7556" d="M-50 9H49L31 28L13 24L6 42L-27 31Z"/>
            <path fill="#91494a" d="M-13 12L6 42L21 12Z"/>
            <rect x="-57" width="114" height="32" fill="url(#turf)" rx="8"/>
            <path stroke="#ebffab" strokeWidth="4" strokeLinecap="round" d="M-51 1H51"/>
        </g>)}
        {path.logs.map(log => <g key={log.x} transform={`translate(${log.x} ${-log.height})`}>
            <path fill="#9d482e" stroke="#56263a" strokeWidth="4" d={`M-28 0H28L30 ${log.height-12}L39 ${log.height}H-39L-30 ${log.height-12}Z`}/>
            <path stroke="#eb8844" strokeWidth="7" strokeLinecap="round" d={`M-17 8L-20 ${log.height-9}M0 8V${log.height-17}M16 7L18 ${log.height-6}`}/>
            <ellipse rx="32" ry="11" fill="#ffd47f" stroke="#632d32" strokeWidth="4"/>
            <ellipse rx="19" ry="5" fill="none" stroke="#d87037" strokeWidth="3"/>
        </g>)}
        <g transform={`translate(${path.finish} 0)`}>
            <path d="M-62 0V-103A62 62 0 0 1 62-103V0Z" fill="url(#portal)" stroke="#403876" strokeWidth="29"/>
            <path d="M-62 0V-103A62 62 0 0 1 62-103V0" fill="none" stroke="#a294ee" strokeWidth="22" strokeDasharray="32 4"/>
            <use href="#star" y="-165"/>
            <path d="M-17-77L0-97L17-77L0-57Z" fill="white" className="float"/>
        </g>
    </>;
});

export default function AdventureScene({path, runner:r, stage}: {path:Trail; runner:Runner; stage:Stage}) {
    const svg = useRef<SVGSVGElement>(null);
    const [size, setSize] = useState({width:440,height:600});
    useLayoutEffect(() => {
        const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
        observer.observe(svg.current!);
        return () => observer.disconnect();
    }, []);
    const scale = Math.max(.1, Math.min(size.width/440, size.height/430, 1.4));
    const w = size.width/scale, h = size.height/scale, ground = h*.83;
    const cam = Math.max(0, Math.min(r.x-w*.27,path.finish+116-w));
    const theme = worlds[stage.world].theme;
    return <>
        <svg ref={svg} className="trail-land" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
            <Artwork theme={theme}/>
            <rect width={w} height={h} fill="url(#sky)"/>
            <g transform={`translate(${-cam*.13} 0)`}><Scenery width={w} ground={ground} theme={theme} gate={stage.gate}/></g>
            <g transform={`translate(${-cam*.55} ${ground})`}><Forest length={w+path.finish} space={theme==='space'}/></g>
            <g transform={`translate(${-cam} ${ground})`}>
                <Ground path={path} width={w+path.finish} depth={h-ground}/>
                <Terrain path={path}/>
                {path.tokens.map((x,i) => <g key={x} transform={`translate(${x} -44)`} className={i<r.collected?'picked':''}>
                    <g className="float">
                        <circle r="21" fill="#006292" stroke="#fff" strokeWidth="4"/>
                        <circle r="17" fill="#099cc5" stroke="#6bffef" strokeWidth="4"/>
                        <text textAnchor="middle" y="10" fontSize="29" fontWeight="900" fill="white">?</text>
                    </g>
                </g>)}
                {path.stars.map(({x,y},i) => <g key={i} transform={`translate(${x} ${-y})`} className={r.stars.has(i)?'picked':''}>
                    <use href="#star" className="twinkle" style={{animationDelay:-i*.24+'s'}}/>
                </g>)}
            </g>
        </svg>
        <div className="trail-fox" data-fall={r.fall?.kind} style={{left:(r.x-cam)/w*100+'%', top:(ground-r.y)/h*100+'%', width:94/w*100+'%',height:75.2/h*100+'%'}}>
            {r.fall && <span className="trail-splash"/>}
            <RunnerFox jumping={!!r.vy} direction={r.direction} onPlatform={r.y>0 && !r.vy}/>
        </div>
    </>;
}
