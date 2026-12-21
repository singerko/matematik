import { useEffect, useState } from 'react';
import { Crosshair, TrainFront } from 'lucide-react';
import { position, departures } from '../../lib/express/journey';
import { SCHOOL_TOPIC_LABELS } from '../../lib/topicLabels';
import { rules } from '../../lib/express/config';
import { availableForOrder } from '../../lib/express/fleet';
import { duration } from '../../lib/express/network';
import type { World, City } from '../../lib/express/world';

type Props = {
    tableAllowed: boolean;
    world: World;
    choices: ReturnType<typeof departures>;
    selected: City['id'] | undefined;
    choose: (id: City['id']) => void;
    follow: boolean;
    toggle: () => void;
    busy: boolean;
    orders: () => void;
    depot: () => void;
    assign: (id: string) => void;
    sendOrder: () => void;
    send: (id: City['id'], intro: boolean) => void;
};

function clock(time: number, now: number) {
    if (new Date(time).toDateString() !== new Date(now).toDateString())
        return new Date(time).toLocaleString('sk-SK', {
            day: 'numeric',
            month: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    return new Date(time).toLocaleTimeString('sk-SK', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
}

export default function TrainPanel({
    tableAllowed,
    world,
    choices,
    selected,
    choose,
    follow,
    toggle,
    busy,
    send,
    orders,
    depot,
    assign,
    sendOrder,
}: Props) {
    const [now, tick] = useState(Date.now);
    const [quick, setQuick] = useState(true);
    useEffect(() => {
        const timer = window.setInterval(() => {
            if (!document.hidden) tick(Date.now());
        }, 1000);
        return () => clearInterval(timer);
    }, []);
    const { train } = world;
    const trip = train.journey;
    const origin = world.cities.find((c) => c.id === train.station)!;
    const job = world.mission;
    const available = availableForOrder(world);
    const route = job
        ? choices.find((r) => r.city.id === job.to)
        : choices.find((r) => r.city.id === selected) ?? choices[0];
    const intro = job ? !world.introMissionUsed : !train.hasTravelled && quick;
    const seconds = intro ? rules.steam.introSeconds : route?.seconds ?? 0;
    const state = trip && position(trip, now);
    return (
        <div className="train-panel">
            <div className="rail-row">
                <strong>
                    <TrainFront size={18} /> {train.name}
                </strong>
                <button onClick={depot}>Depo</button>
                <button aria-pressed={follow} onClick={toggle}>
                    <Crosshair size={16} /> Sledovať
                </button>
            </div>
            {job && (
                <button onClick={orders}>
                    {job.stops && 'Etapa ' + ((job.stage ?? 0) + 1) + '/' + job.stops.length + ' · '}📦{' '}
                    {SCHOOL_TOPIC_LABELS[job.topic]} · {job.bonus} 🪙
                </button>
            )}
            {available.length > 0 && (
                <select
                    aria-label="Vlak pre zásielku"
                    disabled={busy}
                    value={train.id}
                    onChange={(e) => assign(e.target.value)}
                >
                    {[train, ...available].map((t) => (
                        <option key={t.id} value={t.id}>
                            {t.name} · {t.tilesPerHour} dielikov/h
                        </option>
                    ))}
                </select>
            )}
            {trip && state ? (
                <>
                    <b>
                        {origin.name} → {world.cities.find((c) => c.id === trip.to)?.name}
                    </b>
                    <progress aria-label="Priebeh jazdy" max={1} value={state.progress} />
                    <div className="rail-row">
                        <strong>{Math.floor(state.progress * 100)} %</strong>
                        <span>Zostáva {duration(Math.ceil(state.remaining / 1000))}</span>
                    </div>
                    <small>
                        Príchod {clock(trip.arrival, now)} · {rules.materials[state.part.material].label} ·{' '}
                        {trip.intro ? 'Úvodná jazda' : (3600 / state.part.seconds).toFixed(0) + ' dielikov/h'}
                    </small>
                    <small>Vlak pokračuje aj po zatvorení hry.</small>
                </>
            ) : (
                <>
                    <b>
                        {train.hasTravelled ? 'V cieli' : 'Stanica'} · {origin.name}
                    </b>
                    {job ? (
                        <>
                            {job.phase === 'completed' ? (
                                <button className="rail-primary" onClick={orders}>
                                    Prevziať odmenu
                                </button>
                            ) : !tableAllowed || !world.enabled.includes(job.topic) ? (
                                <button onClick={orders}>Téma má prestávku</button>
                            ) : job.phase === 'ready' ? (
                                <button className="rail-primary" onClick={orders}>
                                    Otvoriť zásielku
                                </button>
                            ) : route ? (
                                <>
                                    <strong>Do stanice {route.city.name}</strong>
                                    {job.tip && <small className="order-tip">⭐ {job.tip.reason}</small>}
                                    <small>
                                        {intro ? 'Úvodná jazda · ' : ''}
                                        {duration(seconds)} · príchod {clock(now + seconds * 1000, now)}
                                    </small>
                                    <button className="rail-primary" disabled={busy} onClick={sendOrder}>
                                        Vypraviť vlak
                                    </button>
                                </>
                            ) : (
                                <small>Najprv oprav trať k stanici.</small>
                            )}
                        </>
                    ) : route ? (
                        <>
                            <select
                                aria-label="Cieľová stanica"
                                value={route.city.id}
                                onChange={(e) => choose(e.target.value as City['id'])}
                            >
                                {choices.map((r) => (
                                    <option key={r.city.id} value={r.city.id}>
                                        Do stanice {r.city.name}
                                    </option>
                                ))}
                            </select>
                            {!train.hasTravelled && (
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={quick}
                                        onChange={(e) => setQuick(e.target.checked)}
                                    />{' '}
                                    Krátka úvodná jazda
                                </label>
                            )}
                            <small>
                                Dieliky · {route.segments.length} · {duration(seconds)} · príchod{' '}
                                {clock(now + seconds * 1000, now)}
                            </small>
                            <small>Voľná jazda bez zákazky a odmeny</small>
                            {world.others?.length ? <button onClick={orders}>📦 Zákazky</button> : null}
                            <button
                                className="rail-primary"
                                disabled={busy}
                                onClick={() => send(route.city.id, intro)}
                            >
                                Vypraviť vlak
                            </button>
                        </>
                    ) : (
                        <small>
                            {departures(world, true).length
                                ? 'Stanice sú plné. V depe vyber vlak z cieľovej stanice a pošli ho domov.'
                                : 'Postav trať od tejto stanice až do ďalšieho mesta.'}
                        </small>
                    )}
                    <small>
                        {rules.trains[train.type].label} vlak · najviac {train.tilesPerHour} dielikov/h
                    </small>
                    {!job && route && !intro && (
                        <small>
                            {route.segments.some((s) => s.seconds > 3600 / train.tilesPerHour)
                                ? 'Jazdu skrátiš vylepšením pomalých koľajníc.'
                                : 'Na tejto trati už vlak ide najvyššou rýchlosťou.'}
                        </small>
                    )}
                </>
            )}
        </div>
    );
}
