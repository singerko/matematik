import { useEffect, useRef, useState } from 'react';
import { rules, type EventId, type TrainType } from '../../lib/express/config';
import { nextLevel, type FleetAction } from '../../lib/express/fleet';
import { duration } from '../../lib/express/network';
import { position } from '../../lib/express/journey';
import { fleetLimit, type World } from '../../lib/express/world';
import { SCHOOL_TOPIC_LABELS } from '../../lib/topicLabels';
import { vehicle } from './locomotive';

export function Model({ type, theme }: { type: TrainType; theme?: EventId }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const c = ref.current!.getContext('2d')!;
        c.save();
        c.clearRect(0, 0, 200, 112);
        c.translate(98, 54);
        c.scale(4, 4);
        vehicle(c, type, true, 0, undefined, theme);
        c.restore();
    }, [type, theme]);
    return <canvas aria-hidden ref={ref} width={200} height={112} />;
}

type Props = {
    world: World;
    busy: boolean;
    close: () => void;
    practice: () => void;
    act: (action: FleetAction) => Promise<boolean>;
};

export default function Depot({ world: w, busy, close, practice, act }: Props) {
    const [shop, setShop] = useState(false);
    const [now, tick] = useState(Date.now);
    const [pending, setPending] = useState<string>();
    const [message, setMessage] = useState('');
    useEffect(() => {
        const id = setInterval(() => tick(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);
    const slots = [w, ...(w.others ?? [])];
    const station = (id: string) => w.cities.find((c) => c.id === id)?.name;
    function tab(value: boolean) {
        setShop(value);
        setPending(undefined);
        setMessage('');
    }
    function pay(action: FleetAction, id: string, price: number, label: string, done: string) {
        if (w.wallet.coins < price)
            return (
                <div className="saving">
                    <progress
                        aria-label={
                            'Sporenie · ' + (action.type === 'purchase' ? rules.trains[action.model].name : id)
                        }
                        max={price}
                        value={w.wallet.coins}
                    />
                    <small>
                        {label} · {price} 🪙 · Chýba ti {price - w.wallet.coins} 🪙
                    </small>
                </div>
            );
        if (pending !== id)
            return (
                <button disabled={busy} onClick={() => setPending(id)}>
                    {label} · {price} 🪙
                </button>
            );
        return (
            <div className="rail-row">
                <button disabled={busy} onClick={() => setPending(undefined)}>
                    Zrušiť
                </button>
                <button
                    disabled={busy}
                    className="rail-primary"
                    onClick={async () => {
                        if (await act(action)) {
                            tab(false);
                            setMessage(done);
                            document.querySelector('.depot')?.scrollIntoView({ block: 'start' });
                        }
                    }}
                >
                    Potvrdiť · {price} 🪙
                </button>
            </div>
        );
    }
    return (
        <section className="rail-shop depot">
            <div className="rail-row">
                <button onClick={close}>← Mapa</button>
                <button onClick={practice} disabled={!w.enabled.length}>
                    Počítať za mince
                </button>
            </div>
            <div className="rail-row">
                <button aria-pressed={!shop} onClick={() => tab(false)}>
                    Moje vlaky · {slots.length}
                </button>
                <button aria-pressed={shop} onClick={() => tab(true)}>
                    Kúpiť vlak
                </button>
            </div>
            {message && <strong role="status">{message}</strong>}
            {shop ? (
                <>
                    <small>
                        {slots.length >= fleetLimit(w)
                            ? 'Depo je plné.'
                            : 'Nový vlak čaká v stanici Domov. Rýchlosť závisí aj od koľajníc.'}
                    </small>
                    {(Object.keys(rules.trains) as TrainType[])
                        .sort((a, b) => rules.trains[a].price - rules.trains[b].price)
                        .map((type) => {
                            const m = rules.trains[type];
                            return (
                                <article key={type}>
                                    <div className="depot-title">
                                        <Model type={type} />
                                        <div>
                                            <b>{m.name}</b>
                                            <small>{m.label} vlak</small>
                                        </div>
                                    </div>
                                    <span>
                                        {m.speed} dielikov/h · Vagóny {m.cars}
                                    </span>
                                    {slots.length < fleetLimit(w) &&
                                        pay(
                                            { type: 'purchase', model: type },
                                            type,
                                            m.price,
                                            'Kúpiť',
                                            m.name + ' čaká doma!'
                                        )}
                                </article>
                            );
                        })}
                </>
            ) : (
                <>
                    <small>
                        Vyber vlak na mape alebo ho v stanici vylepši. Každý môže viezť vlastnú zásielku.
                    </small>
                    {slots.map(({ train, mission }) => {
                        const trip = train.journey;
                        const ride = trip && position(trip, now);
                        const next = nextLevel(train);
                        const status = trip
                            ? 'Na ceste'
                            : mission?.phase === 'completed'
                            ? 'Hotovo'
                            : mission?.phase === 'ready'
                            ? 'Čaká na príklady'
                            : mission
                            ? 'Pripravený na odchod'
                            : train.hasTravelled
                            ? 'V cieli'
                            : 'Voľný';
                        return (
                            <article key={train.id} className={train === w.train ? 'chosen' : ''}>
                                <button
                                    className="depot-title"
                                    disabled={busy}
                                    onClick={() => act({ type: 'select', id: train.id })}
                                >
                                    <Model type={train.type} theme={train.theme} />
                                    <div>
                                        <b>{train.name}</b>
                                        <small>{status} · Ukázať na mape</small>
                                    </div>
                                </button>
                                <span>
                                    {station(train.station)}
                                    {trip || mission?.phase === 'accepted'
                                        ? ' → ' + station(trip?.to ?? mission!.to)
                                        : ''}
                                </span>
                                {ride && (
                                    <>
                                        <progress
                                            max={1}
                                            value={ride.progress}
                                            aria-label={'Jazda · ' + train.name}
                                        />
                                        <span>
                                            {Math.floor(ride.progress * 100)} % · zostáva{' '}
                                            {duration(Math.ceil(ride.remaining / 1000))}
                                        </span>
                                    </>
                                )}
                                {mission && (
                                    <strong>
                                        📦 {SCHOOL_TOPIC_LABELS[mission.topic]} · {mission.bonus} 🪙
                                    </strong>
                                )}
                                <small>
                                    {rules.trains[train.type].label} vlak · Úroveň {train.level ?? 1}/
                                    {rules.maxTrainLevel}
                                </small>
                                <span>
                                    {train.tilesPerHour} dielikov/h · Vagóny {train.capacity}
                                </span>
                                {next && !trip && (
                                    <>
                                        <small>
                                            Po vylepšení · {next.tilesPerHour} dielikov/h a o vagón viac
                                        </small>
                                        {pay(
                                            { type: 'improve', id: train.id },
                                            train.id,
                                            next.price,
                                            'Vylepšiť',
                                            train.name + ' má nový motor aj vagón!'
                                        )}
                                    </>
                                )}
                            </article>
                        );
                    })}
                </>
            )}
        </section>
    );
}
