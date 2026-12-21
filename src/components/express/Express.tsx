import HallOfFame from './HallOfFame';
import { changeEvent, type EventAction } from '../../lib/express/events';
import { nextIncome } from '../../lib/express/income';
import { tableAvailable } from '../../lib/express/recommendations';
import { changeProject, projectReady, type ProjectAction } from '../../lib/express/projects';
import { Stations, StationLabel } from './Stations';
import { development } from '../../lib/express/growth';
import {
    accept,
    cancel,
    claim,
    draftId,
    missionSettings,
    sendMission,
    submitMission,
} from '../../lib/express/missions';
import { clearDraft } from '../../lib/draft';
import { getProfiles, saveProfile } from '../../lib/storage';
import { forRegion, visitableGrades } from '../../lib/express/grades';
import type { SchoolGrade } from '../../lib/types';
import { permissions } from '../../lib/express/topics';
import { Orders, orderHint, type OrderAction } from './Orders';
import MissionGame from './MissionGame';
import { useCallback, useEffect, useState, useMemo } from 'react';
import {
    crossing,
    structureName,
    build,
    options,
    routes,
    duration,
    type Track,
    type Action,
} from '../../lib/express/network';
import { Workshop, Shop } from './Workshop';
import { ArrowLeft, ChevronLeft, ChevronRight, Pencil, MapPinned, Volume2, VolumeX } from 'lucide-react';
import type { Profile, TrainingResult } from '../../lib/types';
import { SCHOOL_TOPIC_LABELS } from '../../lib/topicLabels';
import { updateWorld as transact } from '../../lib/express/store';
import { trains, key, same, visible, type World, type Point, type City } from '../../lib/express/world';
import { depart, departures } from '../../lib/express/journey';
import Depot from './Depot';
import { manageFleet, type FleetAction } from '../../lib/express/fleet';
import TrainPanel from './TrainPanel';
import MapView from './MapView';
import WalletButton from './WalletButton';
import './express.css';

const tiles = { grass: 'Lúka', forest: 'Les', river: 'Rieka', lake: 'Jazero', mountain: 'Hora' };

export default function Express({
    profile,
    owner,
    onVisit,
    onExit,
    onPractice,
    onProfile,
}: {
    profile: Profile;
    owner: Profile;
    onVisit: (grade: SchoolGrade) => void;
    onExit: () => void;
    onPractice: () => void;
    onProfile: (profile: Profile) => void;
}) {
    const region = permissions(profile).region;
    const available = visitableGrades(owner);
    const updateWorld = useCallback((id: string, change?: Parameters<typeof transact>[1]) =>
        transact(id, change, false, region), [region]);
    const [world, setWorld] = useState<World>();
    const [selected, select] = useState<Point>();
    const [attempt, retry] = useState(0);
    const [error, setError] = useState(false);
    const [editing, edit] = useState(false);
    const [mode, show] = useState<
        'honors' | 'map' | 'build' | 'shop' | 'history' | 'cities' | 'train' | 'orders' | 'tasks' | 'depot'
    >('map');
    const [busy, setBusy] = useState(false);
    const [track, change] = useState<Track>({ shape: 'straight', rotation: 0, material: 'wood' });
    const [notice, announce] = useState('');
    const sounds = profile.expressSounds === true;
    function toggleSounds() {
        // A visited grade is a temporary view. Only update the stored owner's sound preference.
        try {
            const latest = getProfiles().find((p) => p.id === owner.id);
            if (!latest) return onExit();
            const updated = { ...latest, expressSounds: !sounds };
            saveProfile(updated);
            onProfile(updated);
        } catch {
            window.alert('Nastavenie zvukov sa nepodarilo uložiť. Skontroluj voľné miesto.');
        }
    }
    useEffect(() => {
        let cancelled = false;
        let growth: World['growthNews'];
        let discoveries: World['discoveries'] = [];
        updateWorld(profile.id, (w) => {
            if (cancelled) return;
            discoveries = w.discoveries.filter((t) => w.enabled.includes(t));
            w.discoveries = [];
            growth = w.growthNews;
            delete w.growthNews;
        })
            .then((w) => {
                if (!w || cancelled) return;
                setWorld(w);
                const fresh = w.cities.filter((c) => c.id !== 'home' && discoveries.includes(c.id));
                const grown = w.cities.find((c) => c.id !== 'home' && growth?.includes(c.id));
                const first =
                    fresh[0] ??
                    visible(w).find((c) => c.id === (w.train.journey?.to ?? w.train.station)) ??
                    visible(w)[0];
                select({ x: first.x, y: first.y });
                if (grown) {
                    announce('🌟 ' + grown.name + ' · ' + development(grown).current.label + '!');
                } else if (fresh.length) {
                    announce(fresh.length === 1 ? 'Nové mesto!' : 'Nové mestá · ' + fresh.length);
                }
            })
            .catch(() => {
                if (!cancelled) setError(true);
            });
        return () => {
            cancelled = true;
        };
    }, [profile.id, attempt, updateWorld]);
    const [follow, setFollow] = useState(false);
    const [destination, setDestination] = useState<City['id']>();
    const choices = useMemo(() => (world ? departures(world) : []), [world]);
    const job = world?.mission;
    const route = job
        ? choices.find((r) => r.city.id === job.to)
        : choices.find((r) => r.city.id === destination) ?? choices[0];
    const openTrain = useCallback(() => {
        setDestination(choices.find((r) => selected && same(r.city, selected))?.city.id);
        setFollow(false);
        edit(false);
        show('train');
    }, [choices, selected]);
    const journey = world?.train.journey;
    const nextEvent = useMemo(() => world
        ? Math.min(nextIncome(world), ...trains(world).map((t) => t.journey?.arrival ?? Infinity))
        : Infinity, [world]);
    useEffect(() => {
        if (!Number.isFinite(nextEvent) || mode === 'tasks' || mode === 'honors') return;
        let cancelled = false;
        let timer: number;
        const check = () => {
            clearTimeout(timer);
            if (cancelled || document.hidden) return;
            const remaining = nextEvent - Date.now();
            if (remaining > 0) {
                timer = window.setTimeout(check, Math.min(remaining, 60000));
                return;
            }
            updateWorld(profile.id)
                .then((latest) => {
                    if (!latest || cancelled) return;
                    setWorld((current) => (current && current.revision > latest.revision ? current : latest));
                    const stop = journey && latest.cities.find((c) => c.id === journey.to);
                    if (stop && !latest.train.journey) {
                        setFollow(false);
                        select(stop);
                        announce('V cieli · ' + latest.train.name);
                    }
                })
                .catch(() => {
                    if (!cancelled) setError(true);
                });
        };
        check();
        document.addEventListener('visibilitychange', check);
        return () => {
            cancelled = true;
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', check);
        };
    }, [journey, profile.id, nextEvent, mode, updateWorld]);
    const cities = world ? visible(world) : [];
    const index = selected ? cities.findIndex((c) => same(c, selected)) : -1;
    const city = cities[index];
    const pick = useCallback((p: Point) => {
        select(p);
        edit(false);
        announce('');
    }, []);
    const step = (delta: number) => pick(cities[(Math.max(0, index) + delta + cities.length) % cities.length]);
    const connections = world ? routes(world) : undefined;
    const trip = city && connections?.get(key(city));
    function suggest(w: World, piece = track, target?: City) {
        const [home, ...destinations] = visible(w);
        const first =
            target ??
            (city && city.id !== 'home'
                ? city
                : destinations.find((c) => !connections?.has(key(c))) ?? destinations[0]);
        if (!first) return;
        const distance = (p: Point, c: Point) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y);
        const score = (p: Point) => distance(p, home) + distance(p, first) + distance(p, home) * 0.01;
        const next = options(w, piece).sort((a, b) => score(a) - score(b))[0];
        if (next) select(next);
    }
    function buildProject(w: World) {
        const p = w.project;
        if (!p) return;
        const target = w.cities.find((c) => c.id === p.topic);
        const straight: Track = { shape: 'straight', rotation: 0, material: 'wood' };
        change(straight);
        if (p.upgrade) {
            const [x, y] = p.upgrade.cell.split(',').map(Number);
            select({ x, y });
        } else suggest(w, straight, target);
        show('build');
    }
    async function eventAction(action: EventAction) {
        if (!world || busy) return;
        setBusy(true);
        try {
            const result = await updateWorld(profile.id, (w, latest) => {
                if (w.revision !== world.revision) throw Error('Svet sa zmenil.');
                changeEvent(w, action, Date.now(), latest.name);
            });
            if (result) setWorld(result);
        } catch {
            retry(n => n + 1);
            show('map');
            announce('Zmenu sa nepodarilo uložiť. Skontroluj udalosti.');
        } finally {
            setBusy(false);
        }
    }
    async function project(action: ProjectAction) {
        if (!world || busy) return;
        setBusy(true);
        try {
            const result = await updateWorld(profile.id, (w) => {
                if (w.region !== world.region || world.revision !== w.revision) throw Error('Mapa sa zmenila.');
                changeProject(w, action, Date.now());
            });
            if (!result) return;
            setWorld(result);
            if (action.type === 'takeProject') buildProject(result);
            else if (action.type === 'claimProject') {
                announce('Stavba je hotová! +' + world.project!.bonus + ' 🪙');
                show('map');
            }
        } catch {
            retry((n) => n + 1);
            show('map');
            announce('Skontroluj aktuálnu ponuku.');
        } finally {
            setBusy(false);
        }
    }
    async function commit(action: Action | { type: 'depart'; to: City['id']; intro: boolean }) {
        if (!world || busy) return;
        setBusy(true);
        try {
            const result = await updateWorld(profile.id, (w) => {
                if (w.region !== world.region) throw Error('Zmenil sa ročník.');
                if (action.type === 'depart') {
                    if (w.revision !== world.revision) throw Error('Trasa sa zmenila.');
                    depart(w, action.to, Date.now(), action.intro);
                } else build(w, world.revision, action, Date.now());
            });
            if (!result) return;
            setWorld(result);
            announce('');
            if (action.type === 'depart') setFollow(true);
            if (
                (action.type === 'place' || action.type === 'upgrade') &&
                projectReady(result) &&
                !projectReady(world)
            ) {
                show('orders');
                return;
            }
            if (action.type === 'place') {
                const connected = routes(result);
                const destination = visible(result).find(
                    (c) => connected.has(key(c)) && !connections?.has(key(c))
                );
                if (destination) {
                    announce('Hotovo! Máš spojenie.');
                    select(destination);
                    show('map');
                } else
                    suggest(
                        result,
                        track,
                        result.cities.find((c) => c.id === result.project?.topic)
                    );
            }
        } catch {
            const latest = await updateWorld(profile.id).catch(() => undefined);
            if (latest) {
                setWorld(latest);
                announce('Mapa sa zmenila. Skús to znova.');
                show('map');
            } else setError(true);
        } finally {
            setBusy(false);
        }
    }
    async function fleet(action: FleetAction) {
        if (!world || busy) return false;
        setBusy(true);
        try {
            const result = await updateWorld(profile.id, (w) => {
                if (w.region !== world.region) throw Error('Zmenil sa ročník.');
                manageFleet(w, world.revision, action, Date.now());
            });
            if (!result) return false;
            setWorld(result);
            if (action.type === 'select' || action.type === 'assign') {
                setFollow(action.type === 'select');
                setDestination(undefined);
                select(result.cities.find((c) => c.id === result.train.station)!);
                edit(false);
                show('train');
            }
            return true;
        } catch {
            show('map');
            announce('Flotila sa zmenila. Skús to znova.');
            retry((n) => n + 1);
            return false;
        } finally {
            setBusy(false);
        }
    }
    const leaveTasks = useCallback(() => {
        show('orders');
        retry((n) => n + 1);
    }, []);
    async function run(action: OrderAction | { type: 'finish'; results: TrainingResult[] }) {
        if (!world || busy) return;
        setBusy(true);
        try {
            const result = await updateWorld(profile.id, (w, latest) => {
                if (w.region !== world.region || w.train.id !== world.train.id)
                    throw Error('Výber vlaku sa zmenil.');
                if (action.type !== 'accept' && (!job || w.mission?.attempt !== job.attempt))
                    throw Error('Zákazka sa zmenila.');
                switch (action.type) {
                    case 'accept':
                        if (w.revision !== world.revision) throw Error('Ponuka sa zmenila.');
                        accept(w, action.id, Date.now(), latest);
                        break;
                    case 'send':
                        if (w.revision !== world.revision) throw Error('Trasa sa zmenila.');
                        if (!tableAvailable(latest, job?.tip)) throw Error('Táto násobilka má prestávku.');
                        sendMission(w, Date.now());
                        break;
                    case 'start':
                        missionSettings(latest, w);
                        break;
                    case 'cancel':
                        cancel(w);
                        break;
                    case 'finish':
                        submitMission(w, job!.attempt, job!.round, action.results, Date.now(), latest.expressPace);
                        break;
                    case 'claim':
                        claim(w, Date.now());
                        break;
                }
            });
            if (!result) return;
            if (job && (action.type === 'finish' || action.type === 'cancel'))
                clearDraft(draftId(profile.id, world, job));
            if (action.type === 'finish') {
                const latest = getProfiles().find((p) => p.id === profile.id);
                if (latest) onProfile(latest);
            }
            setWorld(result);
            announce('');
            switch (action.type) {
                case 'accept':
                    setFollow(false);
                    show('train');
                    break;
                case 'start':
                    show('tasks');
                    break;
                case 'send':
                    setFollow(true);
                    show('train');
                    break;
                case 'claim':
                    announce('Získavaš +' + job!.bonus + ' 🪙');
                    select(result.cities.find((c) => c.id === result.train.station)!);
                    show('map');
                    break;
                default:
                    show('orders');
            }
        } catch {
            const latest = getProfiles().find((p) => p.id === profile.id);
            if (!latest || latest.expressEnabled === false || !forRegion(latest, world.region)) {
                onExit();
                return;
            }
            onProfile(latest);
            show('map');
            announce('Zákazka sa zmenila. Skontroluj ponuku.');
            retry((n) => n + 1);
        } finally {
            setBusy(false);
        }
    }
    useEffect(() => {
        const refresh = () => {
            const latest = getProfiles().find((p) => p.id === profile.id);
            const effective = latest && forRegion(latest, region);
            if (!latest || !effective || latest.expressEnabled === false ||
                permissions(latest).region !== permissions(owner).region) {
                if (latest) onProfile(latest);
                onExit();
                return;
            }
            if (JSON.stringify(effective.schoolSettings) !== JSON.stringify(profile.schoolSettings) ||
                JSON.stringify(permissions(effective)) !== JSON.stringify(permissions(profile))) {
                show('map');
                onProfile(latest);
                retry((n) => n + 1);
            } else if (latest.expressSounds !== owner.expressSounds) {
                onProfile(latest);
            }
        };
        window.addEventListener('storage', refresh);
        return () => window.removeEventListener('storage', refresh);
    }, [profile, owner, region, onProfile, onExit]);
    if (mode === 'honors') {
        return <HallOfFame profile={owner} initial={region} back={() => show('map')} />;
    }
    if (mode === 'tasks' && world && job?.phase === 'ready' && !error) {
        return (
            <MissionGame
                profile={profile}
                world={world}
                exit={leaveTasks}
                finish={(results) => run({ type: 'finish', results })}
            />
        );
    }
    return (
        <section className="express">
            <header>
                <button onClick={onExit} aria-label="Späť do ponuky">
                    <ArrowLeft />
                </button>
                {available.length > 1 ? (
                    <select className="world-switch" aria-label="Železničný svet" value={region}
                        disabled={busy} onChange={event => onVisit(event.target.value as SchoolGrade)}>
                        {available.map(grade => (
                            <option key={grade} value={grade}>
                                {grade.slice(-1)}. ročník · {grade === owner.schoolSettings?.grade ? 'Teraz' : 'Opakovanie'}
                            </option>
                        ))}
                    </select>
                ) : <strong>Matematický expres</strong>}
                <div className="rail-controls">
                    <button
                        aria-label="Zvuky Expresu"
                        aria-pressed={sounds}
                        title={sounds ? 'Vypnúť zvuky' : 'Zapnúť zvuky'}
                        onClick={toggleSounds}
                    >
                        {sounds ? <Volume2 /> : <VolumeX />}
                    </button>
                    <WalletButton
                        profile={profile}
                        world={world}
                        onClick={() => show(mode === 'history' ? 'map' : 'history')}
                    />
                </div>
            </header>
            {error ? (
                <div role="alert">
                    Svet sa nepodarilo načítať alebo uložiť. Skontroluj voľné miesto.
                    <button
                        onClick={() => {
                            setError(false);
                            retry((n) => n + 1);
                        }}
                    >
                        Skúsiť znova
                    </button>
                </div>
            ) : world && selected ? (
                <>
                    {mode === 'depot' ? (
                        <Depot
                            world={world}
                            act={fleet}
                            close={() => show('map')}
                            busy={busy}
                            practice={onPractice}
                        />
                    ) : mode === 'orders' ? (
                        <Orders
                            profile={profile}
                            world={world}
                            run={run}
                            project={project}
                            eventAction={eventAction}
                            build={() => buildProject(world)}
                            busy={busy}
                            back={() => show('map')}
                            train={openTrain}
                            practice={onPractice}
                            guide={() => {
                                const straight: Track = { shape: 'straight', material: 'wood', rotation: 0 };
                                change(straight);
                                suggest(world, straight);
                                show(!world.occupied.length && world.wallet.stock.wood < 3 ? 'shop' : 'build');
                            }}
                        />
                    ) : mode === 'shop' ? (
                        <Shop
                            practice={onPractice}
                            world={world}
                            track={track}
                            change={change}
                            commit={commit}
                            close={() => show('build')}
                        />
                    ) : mode === 'cities' ? (
                        <Stations
                            world={world}
                            profile={profile}
                            back={() => show('map')}
                            practice={onPractice}
                            select={(c) => {
                                pick(c);
                                show('map');
                            }}
                        />
                    ) : mode === 'history' ? (
                        <div className="rail-shop">
                            <strong>Moje mince</strong>
                            <small>Za správne príklady získaš mince na ďalšiu trať.</small>
                            {world.enabled.length > 0 && (
                                <button className="rail-primary" onClick={onPractice}>
                                    Poďme počítať
                                </button>
                            )}
                            {[...world.wallet.history].reverse().map((entry) => (
                                <div className="rail-row" key={entry.id}>
                                    {entry.label}{' '}
                                    <b>
                                        {entry.amount > 0 ? '+' : ''}
                                        {entry.amount} 🪙
                                    </b>
                                </div>
                            ))}
                            <button onClick={() => show('map')}>Späť na mapu</button>
                        </div>
                    ) : (
                        <>
                            <MapView
                                sounds={sounds}
                                animations={profile.expressAnimations}
                                world={world}
                                selected={selected}
                                onSelect={pick}
                                onHonors={mode === 'map' && !busy ? () => { edit(false); show('honors'); } : undefined}
                                follow={mode === 'train' && follow}
                                onTrain={(id) =>
                                    id === world.train.id ? openTrain() : fleet({ type: 'select', id })
                                }
                                highlight={mode === 'train' ? journey?.segments ?? route?.segments : undefined}
                                track={mode === 'build' ? track : undefined}
                            />
                            <div className="rail-panel">
                                {mode === 'train' ? (
                                    <TrainPanel
                                        tableAllowed={tableAvailable(profile, job?.tip)}
                                        key={world.train.id}
                                        depot={() => show('depot')}
                                        assign={(id) => fleet({ type: 'assign', id })}
                                        world={world}
                                        orders={() => show('orders')}
                                        sendOrder={() => run({ type: 'send' })}
                                        choices={choices}
                                        selected={destination}
                                        choose={(id) => {
                                            setDestination(id);
                                            setFollow(false);
                                        }}
                                        follow={follow}
                                        toggle={() => setFollow(!follow)}
                                        busy={busy}
                                        send={(to, intro) => commit({ type: 'depart', to, intro })}
                                    />
                                ) : mode === 'build' ? (
                                    <Workshop
                                        key={key(selected) + ':' + world.revision}
                                        practice={onPractice}
                                        world={world}
                                        track={track}
                                        change={change}
                                        point={selected}
                                        commit={commit}
                                        shop={() => show('shop')}
                                    />
                                ) : (
                                    <footer>
                                        <button aria-label="Predošlé mesto" onClick={() => step(-1)}>
                                            <ChevronLeft />
                                        </button>
                                        <div aria-live="polite">
                                            {notice && <small>{notice}</small>}
                                            {city ? (
                                                editing ? (
                                                    <form
                                                        onSubmit={async (e) => {
                                                            e.preventDefault();
                                                            const name = String(
                                                                new FormData(e.currentTarget).get('name')
                                                            ).trim();
                                                            if (!name) return;
                                                            try {
                                                                const result = await updateWorld(
                                                                    profile.id,
                                                                    (w) => {
                                                                        const target = w.cities.find(
                                                                            (c) => c.id === city.id
                                                                        );
                                                                        if (target) target.name = name;
                                                                    }
                                                                );
                                                                setWorld(result);
                                                                edit(false);
                                                            } catch {
                                                                setError(true);
                                                            }
                                                        }}
                                                    >
                                                        <input
                                                            aria-label="Názov mesta"
                                                            autoFocus
                                                            required
                                                            maxLength={22}
                                                            name="name"
                                                            defaultValue={city.name}
                                                        />
                                                        <button>Uložiť</button>
                                                    </form>
                                                ) : (
                                                    <>
                                                        <button
                                                            className="express-name"
                                                            aria-label="Premenovať mesto"
                                                            onClick={() => edit(true)}
                                                        >
                                                            {city.name} <Pencil size={15} />
                                                        </button>
                                                        <span>
                                                            {city.id === 'home'
                                                                ? 'Domovská stanica'
                                                                : SCHOOL_TOPIC_LABELS[city.id] +
                                                                  (world.enabled.includes(city.id)
                                                                      ? ''
                                                                      : ' · prestávka')}
                                                        </span>
                                                        <StationLabel world={world} city={city} />
                                                        {city.id !== 'home' && (
                                                            <small>
                                                                {trip
                                                                    ? 'Spojené · ' + duration(trip.seconds)
                                                                    : 'Bez spojenia s domovom'}
                                                            </small>
                                                        )}
                                                    </>
                                                )
                                            ) : (
                                                <strong>
                                                    {world.tracks[key(selected)]?.structure
                                                        ? structureName(world.tracks[key(selected)])
                                                        : world.rocks?.[key(selected)]
                                                        ? 'Skala'
                                                        : tiles[world.tiles[selected.y][selected.x]]}{' '}
                                                    · {selected.x + 1}, {selected.y + 1}
                                                </strong>
                                            )}
                                            <small>
                                                {!world.enabled.length
                                                    ? 'Rodič môže pridať tému v nastaveniach.'
                                                    : index < 0
                                                    ? world.rocks?.[key(selected)]
                                                        ? 'Skalu treba obísť zákrutou.'
                                                        : crossing(world.tiles[selected.y][selected.x]) &&
                                                      !world.tracks[key(selected)]
                                                        ? 'Stavať → rovná koľajnica'
                                                        : 'Šípkami nájdeš mestá'
                                                    : 'Stanica ' + (index + 1) + ' z ' + cities.length}
                                            </small>
                                        </div>
                                        <button aria-label="Ďalšie mesto" onClick={() => step(1)}>
                                            <ChevronRight />
                                        </button>
                                    </footer>
                                )}
                                {mode === 'map' && (
                                    <button className="order-guide" onClick={() => show('orders')}>
                                        <b>📦 Zákazky</b>
                                        <small>{orderHint(world, choices.length > 0)}</small>
                                    </button>
                                )}
                                <div className="rail-row">
                                    <button
                                        onClick={() => {
                                            edit(false);
                                            announce('');
                                            if (mode === 'map') {
                                                show('build');
                                                if (city) suggest(world);
                                            } else show('map');
                                        }}
                                    >
                                        {mode === 'map' ? (
                                            'Stavať'
                                        ) : (
                                            <>
                                                <MapPinned size={18} /> Mapa
                                            </>
                                        )}
                                    </button>
                                    {mode === 'map' && (
                                        <>
                                            <button onClick={openTrain} className="rail-primary">
                                                Vlak
                                            </button>
                                            <button onClick={() => show('depot')}>Depo</button>
                                            <button onClick={() => show('cities')}>Stanice</button>
                                        </>
                                    )}
                                    <button
                                        onClick={() => {
                                            if (city) suggest(world);
                                            show('shop');
                                        }}
                                    >
                                        Obchod
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </>
            ) : (
                <p>Pripravujem krajinu…</p>
            )}
        </section>
    );
}
