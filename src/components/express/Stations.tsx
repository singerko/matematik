import { lesson } from '../../lib/express/mastery';
import { dailyIncome, reserve } from '../../lib/express/income';
import { rules } from '../../lib/express/config';
import { useEffect, useRef } from 'react';
import { SCHOOL_TOPIC_LABELS } from '../../lib/topicLabels';
import { development, stationStatus } from '../../lib/express/growth';
import { duration, adjacent, ports, routes } from '../../lib/express/network';
import { key, visible, type City, type World } from '../../lib/express/world';
import type { Profile } from '../../lib/types';
import { settlement } from './landscape';

function Picture({ city }: { city: City }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const { level } = development(city);
    useEffect(() => {
        const c = ref.current!.getContext('2d')!;
        c.save();
        c.clearRect(0, 0, 156, 176);
        c.translate(78, 116);
        c.scale(2, 2);
        settlement(c, city.id === 'home', level, 0);
        c.restore();
    }, [level, city.id]);
    return <canvas aria-hidden ref={ref} width={156} height={176} />;
}

export function StationLabel({ world, city }: { world: World; city: City }) {
    const { capacity, used } = stationStatus(world, city);
    return (
        <small>
            {city.id === 'home' ? 'Depo' : development(city).current.label} · 🚂 {used}/{capacity}
        </small>
    );
}

export function Stations({
    world: w,
    profile,
    select,
    back,
    practice,
}: {
    world: World;
    profile: Profile;
    select: (c: City) => void;
    back: () => void;
    practice: () => void;
}) {
    const paths = routes(w);
    return (
        <section className="rail-shop station-list">
            <h2>Moje stanice</h2>
            <small>Na dnes odporúčame {profile.expressDailyGoal ?? rules.dailyGoal} príkladov.</small>
            <div className="rail-row">
                <button onClick={back}>Späť na mapu</button>
                {!!w.enabled.length && (
                    <button className="rail-primary" onClick={practice}>
                        Poďme počítať
                    </button>
                )}
            </div>
            <div className="growth-target">
                <strong>Príjem zo siete · {dailyIncome(w, paths)} 🪙 za deň</strong>
                <small>
                    Sieť ti môže ešte zarobiť {reserve(w)} z {rules.income.reserveCap} 🪙.
                    Za každých {rules.income.cost} mincí z počítania pridáš do limitu jednu.
                    Mince pribúdajú automaticky aj počas prestávky.
                </small>
            </div>
            {visible(w).map((c) => {
                const home = c.id === 'home';
                const plan = lesson(c);
                const { current, next, days, points } = development(c);
                const { parked, reserved, used, capacity } = stationStatus(w, c);
                const route = paths.get(key(c));
                const building = [0, 1, 2, 3].some((d) => {
                    const tile = w.tracks[key(adjacent(c, d))];
                    return tile && ports(tile).includes((d + 2) % 4);
                });
                const recent =
                    profile.progress?.sessionHistory
                        ?.filter((s) => s.express?.region === w.region)
                        .flatMap((s) => s.results.filter((r) => r.problem.schoolTopic === c.id)) ?? [];
                const parkedNames = parked
                    .map(({ train, mission }) => train.name + (mission ? ' 📦' : ''))
                    .join(', ');
                return (
                    <button key={c.id} onClick={() => select(c)} className="station-card">
                        <span className="town-front">
                            <Picture city={c} />
                            <span>
                                <b>{c.name}</b>
                                <small>
                                    {c.id === 'home'
                                        ? 'Domovská stanica'
                                        : SCHOOL_TOPIC_LABELS[c.id] +
                                          (w.enabled.includes(c.id) ? '' : ' · prestávka')}
                                </small>
                                {!home && (
                                    <strong>
                                        {current.label} ·{' '}
                                        <span>
                                            {route
                                                ? duration(route.seconds)
                                                : building
                                                ? 'Rozostavaná trať'
                                                : 'Bez spojenia'}
                                        </span>
                                    </strong>
                                )}
                            </span>
                        </span>
                        {!home && (
                            <>
                                <small>
                                    Správne {c.growth?.correct ?? 0} · Zákazky {c.growth?.deliveries ?? 0} · Dni{' '}
                                    {days}
                                </small>
                                <small>
                                    Úlohy · úroveň {plan.level}/{rules.mastery.levels} · {plan.percent} % odmeny
                                    {plan.percent < 100 && ' 🏅'}
                                </small>
                                {recent.length > 0 && (
                                    <small>
                                        Naposledy {recent.filter((r) => r.correct).length}/{recent.length}{' '}
                                        správne
                                    </small>
                                )}
                                {next ? (
                                    <span className="growth-target">
                                        <span>Ďalej · {next.label}</span>
                                        <progress
                                            value={Math.min(points / next.points, days / next.days, 1)}
                                            max={1}
                                            aria-label={'Rast · ' + c.name}
                                        />
                                        <small>
                                            Body {Math.min(points, next.points)}/{next.points} · Dni učenia{' '}
                                            {Math.min(days, next.days)}/{next.days}
                                        </small>
                                    </span>
                                ) : (
                                    <strong>🏆 Najvyššia úroveň</strong>
                                )}
                            </>
                        )}
                        <span className="platforms">
                            🚂 Miesta {used}/{capacity}
                        </span>
                        {parkedNames && <small>V stanici · {parkedNames}</small>}
                        {reserved.length > 0 && (
                            <small>Rezervované · {reserved.map((s) => s.train.name).join(', ')}</small>
                        )}
                    </button>
                );
            })}
            <small>
                Za správny príklad máš bod. Prvých 30 rôznych príkladov v každom meste dá aj bod navyše. Za
                hotovú zásielku získaš 5 bodov. Počítaj aj v ďalšie dni, aby mesto rástlo.
            </small>
        </section>
    );
}
