import { type CSSProperties, useEffect, useId, useState } from 'react';
import { ArrowLeftRight, Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { beadPlan, type BeadTask } from '../lib/beadMath';
import './BeadBoard.css';

type Props = {
    task: BeadTask;
    answer: string;
    correct: boolean;
    paused: boolean;
};

const gradients = {
    blue: ['#cafaff', '#49d9ff', '#239aed', '#1562c8'],
    gold: ['#fff7b2', '#ffca49', '#ff8b23', '#e15b16'],
    bridge: ['#deffec', 'var(--bridge)', '#23bd82', '#086541'],
    rest: ['#ffe6fa', 'var(--rest)', '#dc58b0', '#8e2476'],
};

function position(i: number) {
    const column = i % 10;
    return `translate(${21 + column * 30 + (column >= 5 ? 8 : 0)}px, ${24 + Math.floor(i / 10) * 44}px)`;
}

function Beads({ task, swapped, count, moving }: { task: BeadTask; swapped: boolean; count: number; moving: boolean }) {
    const id = useId().replace(/:/g, '');
    const { start, end, capacity, bridge, rest } = beadPlan(task, swapped);
    const total = task.subtract ? start - count : start + count;
    const balls = Math.max(start, end);
    const showRowMath = !task.subtract && task.unknown === 'result' && bridge > 0;
    const width = showRowMath ? 454 : balls >= 10 ? 370 : 320;
    const rowDescription = showRowMath && total >= 10 ? `10 je ${start} plus ${bridge}. Pridaj ešte ${rest}.` : '';
    return <svg className="bead-tray" data-row-math={showRowMath} viewBox={`0 0 ${width} ${capacity === 10 ? 48 : 92}`}
        role="img" aria-label={`Počet guľôčok na obrázku: ${total}. ${total >= 10 ? 'Každý plný riadok má 10 guľôčok.' : ''} ${rowDescription}`}>
        <defs>
            {Object.entries(gradients).map(([name, stops]) => <radialGradient key={name} id={id + name} cx=".32" cy=".25" r=".8">
                <stop stopColor={stops[0]} />
                <stop offset=".44" stopColor={stops[1]} />
                <stop offset=".85" stopColor={stops[2]} />
                <stop offset="1" stopColor={stops[3]} />
            </radialGradient>)}
        </defs>
        {Array.from({ length: capacity / 10 }, (_, row) => {
            const full = total >= 10 * (row + 1);
            return <g key={row} transform={`translate(0 ${44 * row})`}>
                <rect x="3" y="5" width="314" height="38" rx="18" fill={full ? '#342c62' : '#081834'}
                    stroke={full ? 'var(--ten)' : '#435888'} strokeWidth={full ? 2.5 : 1.5} />
                <path d="M160 12v24" stroke="#546b9b" strokeWidth="2" strokeLinecap="round" />
                {full && <g className="bead-ten">
                    <path d="M317 24h11" stroke="var(--ten)" strokeWidth="3" />
                    <rect x="326" y="7" width="42" height="34" rx="12" fill="var(--ten)" />
                    <text x="347" y="31" textAnchor="middle" fontSize="21" fontWeight="900" fill="#24194e">10</text>
                </g>}
                {showRowMath && total >= 10 && row === 0 &&
                    <text className="bead-row-sum" y="31" fontSize="22" fontWeight="850" fill="white" textAnchor="middle">
                        <tspan x="381">=</tspan>
                        <tspan x="402" fill={swapped ? 'var(--gold)' : 'var(--blue)'}>{start}</tspan>
                        <tspan x="423">+</tspan>
                        <tspan x="444" fill="var(--bridge)">{bridge}</tspan>
                    </text>}
                {showRowMath && total >= 10 && row === 1 && !full &&
                    <text className="bead-row-rest" x="347" y="31" fontSize="23" fontWeight="850" fill="white" textAnchor="middle">
                        +<tspan fill="var(--rest)" dx="3">{rest}</tspan>
                    </text>}
            </g>;
        })}
        {Array.from({ length: capacity }, (_, i) =>
            <circle key={i} style={{ transform: position(i) }} r="12" fill="#1e3158" stroke="#455b84" strokeDasharray="3 3" />)}
        {Array.from({ length: balls }, (_, i) => {
            const gold = task.subtract ? i >= end : i >= task.left;
            const slot = swapped ? (gold ? i - task.left : i + task.right) : i;
            const popping = task.subtract && slot === total && count > 0;
            if (slot >= total && !popping) return null;
            const color = gold ? 'gold' : 'blue';
            // Count from the right when taking beads away. The first part stops at ten.
            const offset = task.subtract ? start - 1 - slot : slot - start;
            const split = bridge > 0 && task.unknown === 'result' && offset >= 0;
            const part = split ? (offset < bridge ? 'bridge' : 'rest') : undefined;
            const oldSlot = swapped ? i : gold ? i - task.left : i + task.right;
            // Keep each color on its own track while groups pass each other.
            const track = (n: number) => `translateY(${(gold ? (capacity === 10 ? 15 : 59) : -15) - 44 * Math.floor(n / 10)}px) scale(.8)`;
            return <g key={i} className="bead-position" style={{ transform: position(slot) }}>
                <g className={moving ? 'bead-flight' : undefined}
                    style={{ '--from': track(oldSlot), '--to': track(slot) } as CSSProperties}>
                    <g className={popping ? 'bead-pop' : 'bead-ball'} data-color={color} data-part={part}>
                        <circle r={part ? 12 : 13} fill={`url(#${id}${part ?? color})`}
                            stroke={part ? `var(--${color})` : undefined} strokeWidth="2.6" />
                        <ellipse cx="-4" cy="-6" rx="4" ry="2.4" fill="white" opacity=".8" transform="rotate(-25 -4 -6)" />
                        {(part || (swapped ? !gold : gold)) && <path d={task.subtract ? 'M-5 1h10' : 'M-5 1h10 M0 -4v10'}
                            stroke={part || !gold ? '#231b49' : '#994000'} strokeWidth="2.4" strokeLinecap="round" />}
                    </g>
                </g>
                {popping && Array.from({ length: 8 }, (_, j) =>
                    <g key={j} transform={`rotate(${45 * j})`}>
                        <circle className="bead-spark" r={j % 2 ? 2 : 3} fill={j % 2 ? '#fff7c5' : '#ffba3d'} />
                    </g>)}
            </g>;
        })}
    </svg>;
}

export default function BeadBoard({ task, answer, correct, paused }: Props) {
    const [swapped, setSwapped] = useState(false);
    const [moving, setMoving] = useState(false);
    useEffect(() => {
        if (!moving) return;
        const timer = window.setTimeout(() => setMoving(false), 800);
        return () => window.clearTimeout(timer);
    }, [moving]);
    const [count, setCount] = useState(0);
    const [pulse, setPulse] = useState<'bridge' | 'rest' | null>(null);
    const [playing, setPlaying] = useState(true);
    const { subtract, unknown, left, right } = task;
    const { start, change, end, bridge, rest } = beadPlan(task, swapped);
    const done = count === change;
    const atTen = bridge > 0 && count === bridge;
    const ten = <span className="bead-ten-number" data-full={subtract ? count <= bridge : count >= bridge}>10</span>;
    const symbol = subtract ? '−' : '+';
    const standard = unknown === 'result';
    const showSwap = !subtract && standard;
    const firstColor = swapped ? 'gold' : 'blue';
    const secondColor = swapped ? 'blue' : 'gold';

    function advance() {
        const next = count + 1;
        setCount(next);
        if (bridge && standard) setPulse(next <= bridge ? 'bridge' : 'rest');
        if (next === bridge || next === change) setPlaying(false);
    }

    useEffect(() => {
        if (paused || correct || !playing || done) return;
        const timer = window.setTimeout(advance, count ? 470 : 950);
        return () => window.clearTimeout(timer);
    }, [paused, correct, playing, count, bridge, change, done]);

    function restart() {
        setPulse(null);
        setMoving(false);
        setCount(0);
        setPlaying(true);
    }

    function swap() {
        setPulse(null);
        setMoving(true);
        setSwapped(!swapped);
        setCount(start);
        setPlaying(false);
    }

    const slot = (key: BeadTask['unknown'], value: number) => unknown === key
        ? <span className="bead-answer" data-correct={correct}>{answer || '?'}</span> : value;

    const hint = atTen ? 'Plný riadok má 10 guľôčok!'
        : !standard
        ? unknown === 'left' ? 'Koľko ich bolo na začiatku?' : subtract ? 'Koľko ich prasklo?' : 'Koľko ich pribudlo?'
        : done ? subtract ? 'Koľko ich zostalo?' : 'Koľko ich je spolu?'
        : bridge && count < bridge ? subtract ? 'Najprv odober do 10.' : 'Najprv doplň do 10.'
        : subtract ? 'Odoberaj po jednej.' : 'Pridávaj po jednej.';

    return <section className="bead-board" aria-label="Počítanie s guľôčkami">
        <div className="bead-math">
            <div className="bead-equation" data-done={done && !moving && !correct} data-paused={paused}>
                <span><span className={firstColor}>{slot('left', start)}</span> {symbol}</span>
                <span className={secondColor}>{slot('right', change)}</span>
                <span>= {slot('result', end)}</span>
            </div>
            {bridge > 0 && standard && <>
                <div className="bead-split" role="group" aria-label={`Rozklad čísla ${change}`}>
                    <svg className="bead-arrows" viewBox="0 0 100 30" aria-hidden="true"
                        fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path stroke="var(--bridge)" d="M46 3 19 25 M20 15 19 25 29 26" />
                        <path stroke="var(--rest)" d="M54 3 81 25 M80 15 81 25 71 26" />
                    </svg>
                    <b key={`bridge-${Math.min(count, bridge)}`} className="bridge"
                        data-on={count <= bridge} data-pulse={pulse === 'bridge'}>{bridge}</b>
                    <span>+</span>
                    <b key={`rest-${Math.max(0, count - bridge)}`} className="rest"
                        data-on={count > bridge} data-pulse={pulse === 'rest'}>{rest}</b>
                </div>
                {subtract && <div className="bead-step">
                    {count <= bridge
                        ? <><span className={firstColor}>{start}</span> {symbol} <span className="bridge">{bridge}</span> = {ten}</>
                        : <>{ten} {symbol} <span className="rest">{rest}</span> = {answer || '?'}</>}
                </div>}
            </>}
        </div>
        <Beads moving={moving} task={task} swapped={swapped} count={correct ? change : count} />
        <div className="bead-hint" role="status">
            {done && showSwap ? <span className="bead-equality">
                <span className="blue">{left}</span> + <span className="gold">{right}</span> = <span className="gold">{right}</span> + <span className="blue">{left}</span>
            </span> : hint}
        </div>
        <div className="bead-controls">
            <button type="button" aria-label="Od začiatku" onClick={restart}><RotateCcw size={19}/></button>
            <button type="button" className="bead-play" onClick={() => done ? restart() : setPlaying(!playing)}>
                {playing && !done ? <Pause size={17}/> : <Play size={17}/>}
                {done ? 'Znova' : playing ? 'Pauza' : atTen && standard ? `Ďalej ${symbol} ${rest}` : 'Pokračuj'}
            </button>
            <button type="button" aria-label="O jednu guľôčku" disabled={done} onClick={() => { setPlaying(false); advance(); }}>
                <StepForward size={19}/>
            </button>
            {showSwap && <button type="button" onClick={swap} disabled={moving} aria-label="Vymeň čísla"><ArrowLeftRight size={18}/> <span className="bead-swap-label">Vymeň</span></button>}
        </div>
    </section>;
}
