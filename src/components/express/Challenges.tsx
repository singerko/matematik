import { SCHOOL_TOPIC_LABELS } from '../../lib/topicLabels';
import { projectOffer, projectReady, type ProjectAction } from '../../lib/express/projects';
import type { World } from '../../lib/express/world';
import type { Mission, Offer, Stop } from '../../lib/express/missions';
import { materials, rules } from '../../lib/express/config';

export function LessonInfo({ stop }: { stop: Stop }) {
    const plan = stop.lesson;
    if (!plan) return null;
    return (
        <small>
            Úlohy · úroveň {plan.level}/{rules.mastery.levels}
            {plan.percent < 100 && <> · 🏅 Zvládnuté · {plan.percent} % odmeny</>}
        </small>
    );
}

export function Stages({ w, offer, active }: { w: World; offer: Offer; active?: Mission }) {
    if (!offer.stops) return null;
    const index = active?.phase === 'completed' ? offer.stops.length : active?.stage ?? 0;
    return (
        <div className="tour">
            <strong>🚂 Týždenná výprava</strong>
            <small>
                {active
                    ? 'Hotové etapy · ' + index + ' z ' + offer.stops.length
                    : 'Jedna odmena za celú cestu. Dokonči ju vlastným tempom.'}
            </small>
            <ol>
                {offer.stops.map((stop, i) => (
                    <li key={i} aria-current={active && i === index ? 'step' : undefined}>
                        <b>{i < index ? '✓' : i + 1}</b>
                        <span>
                            {w.cities.find((c) => c.id === stop.to)?.name}
                            <small>
                                {SCHOOL_TOPIC_LABELS[stop.topic]} · {stop.count} úlohy
                                {!w.enabled.includes(stop.topic) && ' · prestávka'}
                            </small>
                            <LessonInfo stop={stop} />
                        </span>
                    </li>
                ))}
            </ol>
        </div>
    );
}

export function Construction({
    w,
    now,
    run,
    busy,
    build,
}: {
    w: World;
    now: number;
    run: (a: ProjectAction) => void;
    busy: boolean;
    build: () => void;
}) {
    const p = w.project ?? projectOffer(w, now);
    if (!p) return null;
    const city = w.cities.find((c) => c.id === p.topic);
    const upgrade = p.upgrade;
    const done = projectReady(w);
    const enabled = w.enabled.includes(p.topic);
    return (
        <div className="order-card construction">
            <strong>🛠️ Staviteľ týždňa</strong>
            <b>Domov → {city?.name}</b>
            <span>
                {upgrade ? 'Vylepši označený dielik na tejto trati.' : 'Spoj tieto stanice koľajnicami.'}
            </span>
            {upgrade && (
                <small>
                    {rules.materials[upgrade.material].label} →{' '}
                    {rules.materials[materials[materials.indexOf(upgrade.material) + 1]].label} alebo lepšia
                    trať
                </small>
            )}
            {!w.project ? (
                <button
                    disabled={busy}
                    className="rail-primary"
                    onClick={() => run({ type: 'takeProject', id: p.id })}
                >
                    Prijať stavbu · +{p.bonus} 🪙
                </button>
            ) : done ? (
                <button
                    disabled={busy}
                    className="rail-primary"
                    onClick={() => run({ type: 'claimProject', id: p.id })}
                >
                    Prevziať za stavbu · {p.bonus} 🪙
                </button>
            ) : (
                <>
                    {enabled ? (
                        <button className="rail-primary" onClick={build}>
                            {upgrade ? 'Ukázať dielik' : 'Začať stavať'}
                        </button>
                    ) : (
                        <small>Téma má prestávku. Stavba zostane uložená.</small>
                    )}
                    <button disabled={busy} onClick={() => run({ type: 'dropProject', id: p.id })}>
                        Odložiť stavbu
                    </button>
                </>
            )}
            <small>Stavať môžeš aj počas jazdy vlaku.</small>
        </div>
    );
}
