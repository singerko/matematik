import { Events } from './Events';
import type { EventAction } from '../../lib/express/events';
import type { Profile } from '../../lib/types';
import { tableAvailable, type Tip } from '../../lib/express/recommendations';
import { Construction, LessonInfo, Stages } from './Challenges';
import { projectReady, type ProjectAction } from '../../lib/express/projects';
import { useEffect, useState } from 'react';
import { SCHOOL_TOPIC_LABELS } from '../../lib/topicLabels';
import { localDay } from '../../lib/express/growth';
import { offers } from '../../lib/express/missions';
import { departures } from '../../lib/express/journey';
import { rules } from '../../lib/express/config';
import type { World } from '../../lib/express/world';

export type OrderAction = { type: 'accept'; id: string } | { type: 'cancel' | 'claim' | 'start' | 'send' };

export function orderHint(w: World, connected: boolean) {
    if (projectReady(w)) return 'Stavba je hotová! Vyzdvihni si odmenu.';
    const job = w.mission;
    if (job) {
        if (job.phase === 'completed') return 'Hotovo! Vyzdvihni si odmenu.';
        if (!w.enabled.includes(job.topic)) return 'Táto téma má prestávku.';
        if (job.phase === 'accepted') return w.train.name + ' čaká na odchod.';
        if (job.phase === 'travelling') return 'Zákazka je na ceste.';
        return job.retry ? 'Skús ešte raz chybné príklady.' : 'Vlak dorazil. Poď počítať!';
    }
    if (!w.enabled.length) return 'Rodič môže pridať tému v nastaveniach.';
    if (w.train.journey) return 'Nové ponuky po príchode.';
    if (connected) return w.train.name + ' · Vyber si zásielku.';
    if (departures(w, true).length) return 'Stanice sú plné. Vyber iný vlak v depe.';
    if (!w.occupied.length && w.wallet.stock.wood < 3 && w.wallet.coins >= rules.materials.wood.price)
        return 'V obchode kúp drevený dielik.';
    return 'Stlač Stavať a spoj stanice.';
}

function Suggestion({ tip }: { tip: Tip }) {
    return (
        <small className="order-tip">
            ⭐ {tip.reason} {tip.extra && <b>V odmene máš aj +{tip.extra} 🪙 za opakovanie.</b>}
        </small>
    );
}

export function Orders({
    profile,
    world: w,
    run,
    busy,
    back,
    train,
    practice,
    guide,
    eventAction,
    project,
    build,
}: {
    profile: Profile;
    world: World;
    run: (action: OrderAction) => void;
    busy: boolean;
    back: () => void;
    train: () => void;
    practice: () => void;
    guide: () => void;
    eventAction: (action: EventAction) => void;
    project: (a: ProjectAction) => void;
    build: () => void;
}) {
    const [events, showEvents] = useState(false);
    const [special, tab] = useState(() => !!w.project && !w.mission);
    const [now, tick] = useState(Date.now);
    useEffect(() => {
        const next = new Date(now);
        next.setHours(24, 0, 0, 0);
        const timer = setTimeout(() => tick(Date.now()), Math.max(1, next.getTime() - now));
        const refresh = () => {
            if (localDay(Date.now()) !== localDay(now)) tick(Date.now());
        };
        document.addEventListener('visibilitychange', refresh);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [now]);
    if (events) return <Events world={w} now={now} busy={busy} run={eventAction} back={() => showEvents(false)} />;
    const job = w.mission;
    const all = offers(w, now, profile);
    const available = all.filter((o) => !o.stops && !o.railway);
    const station = (id: string) => w.cities.find((c) => c.id === id)?.name;
    const reachable = departures(w);
    const full = !reachable.length && departures(w, true).length > 0;
    const blocked = job && (!w.enabled.includes(job.topic) || !tableAvailable(profile, job.tip));
    return (
        <section className="rail-shop orders">
            <h2>{job ? 'Moja zákazka' : 'Zákazky'}</h2>
            <small>
                🚂 {w.train.name} · {station(w.train.station)}
            </small>
            <button onClick={back}>Späť na mapu</button>
            <button onClick={() => showEvents(true)}>🏆 Udalosti a expedícia</button>
            {!job && (
                <div className="rail-row">
                    <button aria-pressed={!special} onClick={() => tab(false)}>
                        📦 Denné
                    </button>
                    <button aria-pressed={special} onClick={() => tab(true)}>
                        ⭐ Výzvy
                    </button>
                </div>
            )}
            {job ? (
                <div className="order-card">
                    {job.tip && !blocked && job.phase !== 'completed' && <Suggestion tip={job.tip} />}
                    <Stages w={w} offer={job} active={job} />
                    {job.railway && <strong>🎫 Príbehy z vlaku</strong>}
                    <strong>📦 {station(job.to)}</strong>
                    <span>
                        {SCHOOL_TOPIC_LABELS[job.topic]} · {job.count} {job.count === 5 ? 'úloh' : 'úlohy'}
                    </span>
                    {!job.stops && <LessonInfo stop={job} />}
                    {job.phase === 'completed' ? (
                        <>
                            <b>Výborne! Zásielka je doručená.</b>
                            <span>Za počítanie už máš +{job.earned} 🪙</span>
                            <button
                                className="rail-primary"
                                disabled={busy}
                                onClick={() => run({ type: 'claim' })}
                            >
                                Prevziať odmenu · {job.bonus} 🪙
                            </button>
                        </>
                    ) : (
                        <>
                            <b>Odmena za doručenie · {job.bonus} 🪙</b>
                            {blocked && <p>Rodič túto tému vypol. Po zapnutí môžeš pokračovať.</p>}
                            {job.phase === 'travelling' ? (
                                <>
                                    <small>Vlak pokračuje aj po zatvorení hry.</small>
                                    <button onClick={train}>Sledovať jazdu</button>
                                </>
                            ) : (
                                <>
                                    {!blocked &&
                                        (job.phase === 'accepted' ? (
                                            reachable.some((r) => r.city.id === job.to) ? (
                                                <button className="rail-primary" onClick={train}>
                                                    Pozrieť trasu
                                                </button>
                                            ) : (
                                                <p>Najprv oprav trať k stanici.</p>
                                            )
                                        ) : (
                                            <button
                                                className="rail-primary"
                                                disabled={busy}
                                                onClick={() => run({ type: 'start' })}
                                            >
                                                {job.retry
                                                    ? 'Opraviť chyby · ' + job.retry.length
                                                    : 'Riešiť zákazku'}
                                            </button>
                                        ))}
                                    <button
                                        disabled={busy}
                                        onClick={() => {
                                            if (
                                                window.confirm(
                                                    'Zrušiť zákazku? Rozpracované úlohy sa vymažú. Získané mince ti zostanú.'
                                                )
                                            )
                                                run({ type: 'cancel' });
                                        }}
                                    >
                                        Zrušiť zákazku
                                    </button>
                                </>
                            )}
                        </>
                    )}
                </div>
            ) : (
                <>
                    {!special && (
                        <>
                            {available.length > 0 ? (
                                <small>
                                    Najprv vyšli vlak. Po príchode vyrieš úlohy a vyzdvihni si odmenu.
                                </small>
                            ) : (
                                <p>
                                    {!w.enabled.length
                                        ? 'Rodič môže pridať tému v nastaveniach.'
                                        : w.train.journey
                                        ? 'Vlak je na ceste. Môžeš počítať alebo si dať prestávku.'
                                        : full
                                        ? 'Stanice sú plné. Vyšli odtiaľ vlak alebo precvičuj tému, aby mesto vyrástlo.'
                                        : !reachable.length
                                        ? 'Spoj dve stanice koľajnicami.'
                                        : 'Tu už máš hotovo. Môžeš skúsiť inú stanicu alebo si dať prestávku.'}
                                </p>
                            )}
                            {w.enabled.length > 0 && !full && !reachable.length && !w.train.journey && (
                                <div className="order-card">
                                    <strong>🚂 Prvá zásielka</strong>
                                    <span>{w.train.name} potrebuje spojenie s ďalšou stanicou.</span>
                                    <button className="rail-primary" onClick={guide}>
                                        {!w.occupied.length && w.wallet.stock.wood < 3
                                            ? 'Kúpiť chýbajúci dielik'
                                            : 'Začať stavať'}
                                    </button>
                                </div>
                            )}
                            {available.some(o => o.lesson && o.lesson.percent < 100) && (
                                <small>🏅 Túto tému už zvládaš! Vyskúšaj ďalšie mesto pre vyššiu odmenu.</small>
                            )}
                            {available.map((o) => (
                                <div key={o.id} className="order-card">
                                    {o.tip && <Suggestion tip={o.tip} />}
                                    <strong>📦 {station(o.to)}</strong>
                                    <span>
                                        {SCHOOL_TOPIC_LABELS[o.topic]} · {o.count}{' '}
                                        {o.count === 5 ? 'úloh' : 'úlohy'}
                                    </span>
                                    <LessonInfo stop={o} />
                                    <button
                                        disabled={busy}
                                        className="rail-primary"
                                        onClick={() => run({ type: 'accept', id: o.id })}
                                    >
                                        Prijať · +{o.bonus} 🪙
                                    </button>
                                </div>
                            ))}
                            {!!reachable.length && <button onClick={train}>Voľná jazda</button>}
                        </>
                    )}
                    {special && (
                        <>
                            {all
                                .filter((o) => o.stops || o.railway)
                                .map((o) => (
                                    <div key={o.id} className="order-card">
                                        {o.stops ? (
                                            <Stages w={w} offer={o} />
                                        ) : (
                                            <>
                                                <strong>🎫 Príbehy z vlaku</strong>
                                                <span>
                                                    {station(o.to)} · {o.count} slovné úlohy
                                                </span>
                                                <LessonInfo stop={o} />
                                                <small>Pomôž s cestujúcimi a nákladom na železnici.</small>
                                            </>
                                        )}
                                        <button
                                            disabled={busy}
                                            className="rail-primary"
                                            onClick={() => run({ type: 'accept', id: o.id })}
                                        >
                                            {o.stops ? 'Prijať výpravu' : 'Prijať príbehy'} · +{o.bonus} 🪙
                                        </button>
                                    </div>
                                ))}
                            {!all.some((o) => o.stops || o.railway) && (
                                <small>
                                    {!w.enabled.length
                                        ? 'Rodič môže pridať tému v nastaveniach.'
                                        : w.train.journey
                                        ? 'Výpravy sa ponúknu po príchode.'
                                        : 'Ďalšiu výpravu hľadaj v pondelok. Potrebuješ spojenie medzi stanicami.'}
                                </small>
                            )}
                        </>
                    )}
                </>
            )}
            {(special || job || w.project) && (
                <Construction w={w} now={now} busy={busy} run={project} build={build} />
            )}
            {!!w.enabled.length && <button onClick={practice}>Poďme počítať</button>}
        </section>
    );
}
