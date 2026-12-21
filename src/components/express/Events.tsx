import { useRef, useState } from 'react';
import { rules, type EventId } from '../../lib/express/config';
import { expeditionReady, featured, milestones, type EventAction } from '../../lib/express/events';
import { routes } from '../../lib/express/network';
import { key, type World } from '../../lib/express/world';
import { SCHOOL_TOPIC_LABELS } from '../../lib/topicLabels';
import { Model } from './Depot';

const goals = {
    autumn: 'Zbieraj body za správne riešenia v mestách.',
    christmas: 'Doruč zásielku a vyrieš jej úlohy.',
    winter: 'Počítaj v troch rôznych dňoch. Môžeš si dať prestávku.',
    easter: 'Vyrieš desať rôznych príkladov v mestách.',
    spring: 'Pomôž jednej osade vyrásť na dedinu.',
    june: 'Po štarte dokonči aspoň tri etapy zákaziek. V každom povolenom meste vyrieš aspoň jednu zásielku.',
};

export function Diploma({ w }: { w: World }) {
    const svg = useRef<SVGSVGElement>(null);
    const diploma = w.festival?.expedition?.diploma;
    if (!diploma) return null;
    const date = new Date(w.festival!.awards.june!).toLocaleDateString('sk-SK');
    const grade = w.region === 'custom' ? 'Vlastný svet' : w.region.slice(-1) + '. ročník';
    function download() {
        const link = document.createElement('a');
        const data = new XMLSerializer().serializeToString(svg.current!);
        link.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
        link.download = 'diplom-' + w.region + '.svg';
        link.click();
    }
    return (
        <>
            <svg ref={svg} role="img" aria-label="Diplom a zlatá trofej" viewBox="0 0 480 356" width="100%"
                xmlns="http://www.w3.org/2000/svg" textAnchor="middle" fontFamily="sans-serif" fill="#163456">
                <rect width="480" height="356" rx="18" fill="#fff7df" />
                <rect x="11" y="11" width="458" height="334" rx="12" fill="none" stroke="#c4841b" strokeWidth="4" />
                <path d="M209 48 H185 Q185 86 220 86 M271 48 H295 Q295 86 260 86" stroke="#bc7418" strokeWidth="8" fill="none" />
                <path d="M205 35 H275 Q275 93 247 97 V111 H266 V122 H214 V111 H233 V97 Q205 93 205 35" fill="#eba623" />
                <path d="M240 43 L246 56 260 58 250 68 252 82 240 75 228 82 230 68 220 58 234 56Z" fill="#fff5bf" />
                <text x="240" y="165" fontSize="36" letterSpacing="6" fontWeight="bold">DIPLOM</text>
                <text x="240" y="202" fontSize="21">Matematický expres · {grade}</text>
                <text x="240" y="245" fontSize={Math.min(32, 500 / diploma.name.length)} fontWeight="bold">{diploma.name}</text>
                <text x="240" y="280" fontSize="21">Za dokončenie júnovej expedície</text>
                <text x="240" y="317" fontSize="18">Mestá {diploma.topics.length} · Etapy {diploma.stages} · {date}</text>
            </svg>
            <button onClick={download}>Stiahnuť diplom</button>
        </>
    );
}

function Passport({ w }: { w: World }) {
    const trip = w.festival!.expedition!;
    const paths = routes(w);
    return (
        <div className="tour">
            <strong>Hotové etapy · {trip.stages} z najmenej {rules.events.june.goal}</strong>
            <ol>
                {w.enabled.map(topic => {
                    const city = w.cities.find(c => c.id === topic)!;
                    const done = trip.visited.includes(topic);
                    return (
                        <li key={topic}>
                            <b>{done ? '✓' : '○'}</b>
                            <span>{city.name} · {SCHOOL_TOPIC_LABELS[topic]}
                                <small>{done ? 'Hotovo' : paths.has(key(city)) ? 'Doruč sem zásielku' : 'Spoj mesto s domovom'}</small>
                            </span>
                        </li>
                    );
                })}
            </ol>
            <small>Počítajú sa denné zákazky aj výzvy všetkých vlakov. Návrat so zásielkou domov pridá etapu.</small>
        </div>
    );
}

export function Events({ world: w, now, run, back, busy }: {
    world: World;
    now: number;
    run: (action: EventAction) => void;
    back: () => void;
    busy: boolean;
}) {
    const current = featured(now);
    const [selected, select] = useState<EventId>(w.festival?.expedition && !w.festival.expedition.diploma ? 'june' : current);
    const event = rules.events[selected];
    const state = w.festival;
    const earned = state?.awards[selected] !== undefined;
    const count = milestones(w)[selected];
    const june = selected === 'june';
    const ready = june ? expeditionReady(w) : count >= event.goal;
    const painted = w.train.theme === selected;
    const decorated = state?.decoration === selected;
    return (
        <section className="rail-shop festivals">
            <h2>Udalosti a expedícia</h2>
            <button onClick={back}>Späť na zákazky</button>
            <small>Všetky udalosti sú otvorené celý rok. Každú odmenu získaš raz v tomto svete.</small>
            <div className="festival-tabs">
                {(Object.keys(rules.events) as EventId[]).map(id => (
                    <button key={id} aria-pressed={selected === id} onClick={() => select(id)}>
                        {rules.events[id].title}
                        {state?.awards[id] !== undefined ? ' ✓' : current === id ? ' ★' : ''}
                    </button>
                ))}
            </div>
            <article className="order-card">
                <strong>{event.title}{current === selected && ' · Tip mesiaca'}</strong>
                <Model type={w.train.type} theme={selected} />
                {earned ? (
                    <>
                        <b>Odmena získaná · +{event.bonus} 🪙</b>
                        {june && <>
                            <span>V depe máš nový vlak {rules.trophyTrain.name} aj s vlastným miestom!</span>
                            <Diploma w={w} />
                        </>}
                        <button disabled={busy} onClick={() => run({ type: 'paint', train: w.train.id, event: painted ? undefined : selected })}>
                            {painted ? 'Obnoviť pôvodný vzhľad' : 'Ozdobiť vlak'} · {w.train.name}
                        </button>
                        <button disabled={busy} onClick={() => run({ type: 'decorate', event: decorated ? undefined : selected })}>
                            {decorated ? 'Odložiť vlajky' : 'Vyvesiť vlajky doma'}
                        </button>
                    </>
                ) : (
                    <>
                        <span>{goals[selected]}</span>
                        {!june && <label>Míľnik · {Math.min(count, event.goal)} z {event.goal}
                            <progress value={count} max={event.goal} />
                        </label>}
                        {june && state?.expedition && <Passport w={w} />}
                        {june && !w.enabled.length && <small>Rodič môže povoliť témy. Postup zostane uložený.</small>}
                        <small>Odmena · {event.bonus} 🪙, vzhľad vlaku a vlajky{june && ', vlak ' + rules.trophyTrain.name + ', diplom a trofej'}</small>
                        {june && !state?.expedition ? (
                            <button className="rail-primary" disabled={busy || !w.enabled.length}
                                onClick={() => run({ type: 'startExpedition' })}>Začať expedíciu</button>
                        ) : ready && (
                            <button className="rail-primary" disabled={busy} onClick={() => run({ type: 'award', event: selected })}>
                                Prevziať · {event.bonus} 🪙
                            </button>
                        )}
                    </>
                )}
            </article>
        </section>
    );
}
