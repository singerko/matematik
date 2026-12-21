import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Backpack, Flag, Pause, Play, Star, Trophy } from 'lucide-react';
import { advance, adventureStages, approach, leap, newRunner, trail, worlds, type Stage, type Trail } from '../lib/adventure';
import { generateMixedSchoolSeries, generateProblem } from '../lib/generator';
import type { Constraints, TrainingResult } from '../lib/types';
import AdventureScene from './AdventureScene';
import GameSession from './GameSession';
import './PlatformAdventure.css';

interface Props {
    settings: Constraints;
    totalProblems: number;
    voice?: boolean;
    praiseVoice?: boolean;
    onComplete: (results: TrainingResult[]) => void;
    onExit: () => void;
}

function Run({ stage, path, onReach, onExit }: { stage: Stage; path: Trail; onReach: (stars: number) => void; onExit: () => void }) {
    const [actor] = useState(newRunner);
    const [frame, render] = useState(() => ({ ...actor }));
    const [paused, pause] = useState(false);
    const start = useRef(0);
    const jump = () => leap(actor);
    const turn = (direction: 1 | -1) => { actor.direction = direction; };

    useEffect(() => {
        function key(e: KeyboardEvent) {
            if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
            if (e.code === 'KeyP') pause(p => !p);
            if (paused) return;
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') actor.direction = -1;
            else if (e.code === 'ArrowRight' || e.code === 'KeyD') actor.direction = 1;
            else if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) leap(actor);
            else return;
            e.preventDefault();
        }
        const hide = () => { if (document.hidden) pause(true); };
        window.addEventListener('keydown', key);
        document.addEventListener('visibilitychange', hide);
        return () => {
            window.removeEventListener('keydown', key);
            document.removeEventListener('visibilitychange', hide);
        };
    }, [paused, actor]);

    useEffect(() => {
        if (paused) return;
        let last = performance.now();
        let id: number;
        const tick = (now: number) => {
            const r = actor;
            const idle = r.blocked && !r.y;
            advance(r, path, (now - last) / 1000);
            last = now;
            if (r.x >= path.finish) return onReach(r.stars.size);
            if (!idle || !r.blocked) render({ ...r });
            id = requestAnimationFrame(tick);
        };
        id = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(id);
    }, [path, paused, onReach, actor]);

    const ahead = approach(frame, path);
    const distance = ahead && (frame.direction === 1 ? ahead.start-frame.x : frame.x-ahead.end);
    const jumpNow = !frame.fall && !frame.vy && (frame.blocked ||
        (distance !== undefined && !ahead?.spring && distance <= 54));
    const tip = frame.fall ? (frame.fall.kind === 'warp' ? 'Teleport! Späť na štart.' : 'Čľup! Skús to znova.')
        : frame.blocked && !ahead ? 'Preskoč peň!'
        : jumpNow ? 'Teraz skoč!'
        : ahead?.spring ? 'Hríb ťa odrazí sám!'
        : ahead?.kind === 'warp' ? 'Pozor, teleport na štart!'
        : ahead ? 'Skoč zo žltého pásika!'
        : 'Dvojskok? Stlač Skok dvakrát!';

    return <section className="expedition" data-paused={paused}>
        <header>
            <button onClick={onExit}>Odísť</button>
            <strong>{path.name}<small>{worlds[stage.world].name} · {stage.gate + 1}/{stage.gates}</small></strong>
            <button aria-label="Pauza" onClick={() => pause(true)}><Pause fill="currentColor"/></button>
        </header>
        <div className="platform-scene" data-blocked={frame.blocked && !frame.vy} data-jump={jumpNow} data-fall={frame.fall?.kind}
            onPointerDown={e => { start.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerUp={e => {
                const dx = e.clientX - start.current;
                if (Math.abs(dx) > 30) turn(dx > 0 ? 1 : -1);
                else jump();
            }}>
            <AdventureScene path={path} runner={frame} stage={stage}/>
            <div className="trail-info">
                <b><Backpack color="#78ffed"/>{frame.collected}/{stage.amount}</b>
                <div><i style={{width: frame.x / path.finish * 100 + '%'}}/><Flag size={19} fill="#ff6862"/></div>
                <b key={frame.stars.size}><Star fill="#ffcb23" color="#fff4af"/>{frame.stars.size}/{path.stars.length}</b>
            </div>
            <strong className="trail-tip">{tip}</strong>
        </div>
        <footer>
            <button aria-label="Doľava" aria-pressed={frame.direction < 0} onClick={() => turn(-1)}><ArrowLeft/></button>
            <button aria-label="Doprava" aria-pressed={frame.direction > 0} onClick={() => turn(1)}><ArrowRight/></button>
            <button className="trail-action" onClick={jump}><ArrowUp/> Skok</button>
        </footer>
        {paused && <div className="trail-pause"><div className="trail-card">
            <h2>Pauza</h2><p>Šípkami otočíš líšku. Ťukni na Skok alebo stlač medzerník. Dva skoky po sebe ťa dostanú vyššie.</p>
            <p>Preskoč vodu aj fialový teleport. Voda ťa vráti na breh, teleport na štart tejto trasy. Hviezdy a batoh ti zostanú.</p>
            <button className="trail-action" onClick={() => pause(false)}><Play/> Pokračovať</button>
            <button onClick={onExit}>Odísť</button>
        </div></div>}
    </section>;
}

export default function PlatformAdventureSession({ settings, totalProblems, voice, praiseVoice, onComplete, onExit }: Props) {
    const [stages] = useState(() => adventureStages(totalProblems));
    const [paths] = useState(() => stages.map(s => trail(s, Math.floor(Math.random()*3))));
    const [problems] = useState(() => settings.schoolTopics?.length
        ? generateMixedSchoolSeries(settings, totalProblems)
        : Array.from({ length: totalProblems }, () => generateProblem(settings)));
    const [index, setIndex] = useState(0);
    const [phase, setPhase] = useState<'run' | 'quiz' | 'reward'>('run');
    const [results, setResults] = useState<TrainingResult[]>([]);
    const [stars, setStars] = useState(0);
    const stage = stages[index];
    const world = worlds[stage.world];
    const batch = useMemo(() => problems.slice(stage.offset, stage.offset + stage.amount), [problems, stage]);
    const next = stages[index + 1];

    if (phase === 'run') return <Run stage={stage} path={paths[index]} onExit={onExit} onReach={earned => {
        setStars(s => s + earned);
        setPhase('quiz');
    }}/>;
    if (phase === 'quiz') return <>
        <div className="trail-quiz">{world.animal} {world.guide} · Odomkni bránu!</div>
        <GameSession settings={settings} initialProblems={batch} totalProblems={batch.length}
            voice={voice} praiseVoice={praiseVoice} onExit={onExit}
            onComplete={items => { setResults([...results, ...items]); setPhase('reward'); }}/>
    </>;

    const available = paths.slice(0, index + 1).reduce((sum, path) => sum + path.stars.length, 0);
    const medals = stars === available ? 3 : stars >= available / 2 ? 2 : 1;
    return <div className="trail-card">
        <span>{next ? world.animal : <Trophy size={72} color="#ffdc58"/>}</span>
        <h2>{next ? 'Brána je otvorená!' : 'Diplom za výpravu'}</h2>
        <p>Vyriešené príklady <b>{results.length} z {totalProblems}</b></p>
        <div className="trail-medal">
            {[1,2,3].map(n => <Star key={n} size={n === 2 ? 52 : 38}
                color={n <= medals ? '#fff1aa' : '#6881af'} fill={n <= medals ? '#ffbd21' : '#162448'}/>)}
        </div>
        <strong>{['', 'Objaviteľ', 'Lovec hviezd', 'Majster skokov'][medals]}</strong>
        <p>Hviezdy na výprave <b>{stars} z {available}</b></p>
        {next ? <button className="trail-action" onClick={() => { setIndex(index + 1); setPhase('run'); }}>
            {next.world === stage.world ? 'K ďalšej bráne' : worlds[next.world].name} <ArrowRight/>
        </button> : <button className="trail-action" onClick={() => onComplete(results)}>Prevziať diplom</button>}
    </div>;
}
