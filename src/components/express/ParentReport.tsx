import { useEffect, useState } from 'react';
import { SCHOOL_TOPIC_LABELS } from '../../lib/topicLabels';
import type { Profile } from '../../lib/types';
import { rules } from '../../lib/express/config';
import { learningSummary } from '../../lib/express/parent';
import { recommendations } from '../../lib/express/recommendations';
import { inspectWorld } from '../../lib/express/store';
import { permissions } from '../../lib/express/topics';
import { createWorld, trains, visible, type World } from '../../lib/express/world';
import MapView from './MapView';
import './express.css';

const ignore = () => {};
const date = new Intl.DateTimeFormat('sk-SK', { dateStyle: 'short', timeStyle: 'short' });

function Snapshot({ world }: { world: World }) {
    const [limit, setLimit] = useState(10);
    const entries = world.wallet.history.filter(e => e.amount > 0).reverse();
    return (
        <>
            <h3>Uložená železnica</h3>
            <p>{world.wallet.coins} 🪙 · Mestá {visible(world).length - 1} · Vlaky {trains(world).length} · Dieliky {Object.keys(world.tracks).length}</p>
            <div className="express">
                <MapView animations={false} world={world} selected={world.cities[0]} follow={false} onTrain={ignore} onSelect={ignore} />
            </div>
            <h3>História odmien</h3>
            <div>
                {entries.slice(0, limit).map(entry => (
                    <div className="rail-entry" key={entry.id}>
                        <span>{entry.label}{entry.time > 0 && <small>{date.format(entry.time)}</small>}</span>
                        <b>+{entry.amount} 🪙</b>
                    </div>
                ))}
                {limit < entries.length && <button className="soft" onClick={() => setLimit(limit + 10)}>Staršie odmeny</button>}
            </div>
        </>
    );
}

export default function ParentReport({ profile }: { profile: Profile }) {
    const { region, topics } = permissions(profile);
    const [snapshot, setSnapshot] = useState<World | 'loading' | 'empty' | 'error'>('loading');
    const [now] = useState(Date.now);
    useEffect(() => {
        let cancelled = false;
        inspectWorld(profile.id, region)
            .then(w => { if (!cancelled) setSnapshot(w ?? 'empty'); })
            .catch(() => { if (!cancelled) setSnapshot('error'); });
        return () => { cancelled = true; };
    }, [profile.id, region, profile.schoolSettings, profile.settings]);
    const world = typeof snapshot === 'object' && snapshot.region === region ? snapshot : undefined;
    const { correct, total, today, errors, sessions } = learningSummary(profile, region, now);
    const ranked = recommendations(world ? { ...world, enabled: topics } : createWorld(region, topics, 0), profile, now);
    const suggestions = topics.map(topic => ({ topic })).filter(({topic}) => ranked.tip(topic)).sort(ranked.compare);
    return (
        <div className="rail-report">
            <h3>Výsledky v tomto svete</h3>
            <small>Z posledných 10 sérií profilu vrátane zákaziek. Pomocné príklady sa nezapočítavajú.</small>
            <p>Dnes {today} z odporúčaných {profile.expressDailyGoal ?? rules.dailyGoal} · Správne {correct}/{total}</p>
            {sessions.length > 0 && <details>
                <summary>Výsledky jednotlivých sérií</summary>
                {sessions.map(s => {
                    const tasks = s.results.filter(r => !r.problem.isAdaptiveFollowUp);
                    return <div key={s.id} className="rail-entry">
                        <span>{date.format(Date.parse(s.completedAt))}</span>
                        <b>{tasks.filter(r => r.correct).length}/{tasks.length}</b>
                    </div>;
                })}
            </details>}
            <h3>Najčastejšie chyby</h3>
            {errors.length ? errors.slice(0, 5).map(([label, count]) =>
                <div className="rail-entry" key={label}><span>{label}</span><b>{count}×</b></div>
            ) : <p>{total ? 'V týchto sériách neboli chyby.' : 'Zatiaľ bez výsledkov.'}</p>}
            <h3>Odporúčané témy</h3>
            {suggestions.slice(0, 3).map(({topic}) =>
                <p key={topic}><strong>{SCHOOL_TOPIC_LABELS[topic]}</strong><br/><small>{ranked.tip(topic)?.reason}</small></p>
            )}
            {!suggestions.length && <p>Vyberte témy na precvičovanie.</p>}
            {snapshot === 'loading' && <p>Načítavam mapu…</p>}
            {snapshot === 'empty' && <p>V tomto svete ešte nie je uložená mapa.</p>}
            {snapshot === 'error' && <p role="alert">Mapu sa nepodarilo načítať. Skúste prehľad otvoriť znova.</p>}
            {world && <Snapshot world={world} />}
        </div>
    );
}
