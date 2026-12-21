import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Trophy } from 'lucide-react';
import type { Profile } from '../../lib/types';
import { rules } from '../../lib/express/config';
import { visitableGrades } from '../../lib/express/grades';
import { diplomaMap, honors } from '../../lib/express/honors';
import { inspectWorld } from '../../lib/express/store';
import { permissions, type Region } from '../../lib/express/topics';
import type { World } from '../../lib/express/world';
import { Diploma } from './Events';
import { Model } from './Depot';
import MapView from './MapView';
import './express.css';
import './HallOfFame.css';

const ignore = () => {};
const title = (region: Region) => (region === 'custom' ? 'Vlastný svet' : region.slice(-1) + '. ročník');

function Collection({ world }: { world: World }) {
    const stats = useMemo(() => honors(world), [world]);
    const memory = useMemo(() => diplomaMap(world), [world]);
    const [historical, toggle] = useState(false);
    const map = historical && memory ? memory : world;
    const trip = world.festival?.expedition;
    return (
        <>
            <h3>
                {title(world.region)} · {stats.finished ? '🏆 Expedícia hotová' : 'Moja železnica'}
            </h3>
            <dl className="honor-stats">
                <div>
                    <dt>Správne príklady</dt>
                    <dd>
                        {stats.correct.partial && 'aspoň '}
                        {stats.correct.count}
                    </dd>
                </div>
                <div>
                    <dt>Prepojené mestá</dt>
                    <dd>
                        {stats.connected} z {stats.towns.length}
                    </dd>
                </div>
                <div>
                    <dt>Dieliky siete</dt>
                    <dd>{stats.length}</dd>
                </div>
                <div>
                    <dt>Modernizácie tratí</dt>
                    <dd>{stats.upgrades}</dd>
                </div>
                <div>
                    <dt>Hotové zákazky</dt>
                    <dd>{stats.orders}</dd>
                </div>
                <div>
                    <dt>Získané vlaky</dt>
                    <dd>{stats.fleet.length}</dd>
                </div>
            </dl>
            {stats.correct.partial && <small>Zo starších záznamov poznáme iba časť výsledkov.</small>}
            <small>
                Železné alebo lepšie dieliky · {stats.upgraded} z {stats.length}
            </small>
            {memory ? (
                <div className="rail-row">
                    <button aria-pressed={!historical} onClick={() => toggle(false)}>
                        Uložená mapa
                    </button>
                    <button aria-pressed={historical} onClick={() => toggle(true)}>
                        Mapa pri diplome
                    </button>
                </div>
            ) : (
                <h3>Uložená mapa</h3>
            )}
            <MapView
                key={String(historical)}
                world={map}
                selected={map.cities[0]}
                follow={false}
                frozenAt={historical ? world.festival?.awards.june : undefined}
                onSelect={ignore}
                onTrain={ignore}
            />
            <small>
                {historical
                    ? 'Takto vyzerala železnica pri prevzatí diplomu.'
                    : 'Mapu si môžeš posúvať a približovať.'}
            </small>
            <section>
                <h3>Mestá a ich úrovne</h3>
                {!stats.towns.length && <small>Zatiaľ tu stojí domovská stanica.</small>}
                {stats.towns.map(({ city, level, connected }) => (
                    <div className="honor-line" key={city.id}>
                        <span>
                            {city.name}
                            <small>{connected ? 'Spojené s domovom' : 'Bez spojenia s domovom'}</small>
                        </span>
                        <strong>{level}</strong>
                    </div>
                ))}
            </section>
            <section>
                <h3>Moje vlaky</h3>
                {stats.fleet.map((train) => (
                    <div className="honor-line" key={train.id}>
                        <Model type={train.type} theme={train.theme} />
                        <span>
                            {train.name}
                            <small>
                                {rules.trains[train.type].label} vlak · Úroveň {train.level ?? 1}
                            </small>
                        </span>
                    </div>
                ))}
            </section>
            <section>
                <h3>Expedície a udalosti</h3>
                {!stats.finished && (
                    <p>
                        {trip
                            ? 'Júnová expedícia · Hotové etapy ' + trip.stages
                            : 'Júnová expedícia čaká v udalostiach.'}
                    </p>
                )}
                {stats.awards.map((award) => (
                    <div className="honor-line" key={award.id}>
                        <span>🏅 {award.title}</span>
                        <small>{new Date(award.time).toLocaleDateString('sk-SK')}</small>
                    </div>
                ))}
                {stats.finished && <Diploma w={world} />}
            </section>
        </>
    );
}

type RecordPage = { region: Region; world?: World; failed?: boolean };

export default function HallOfFame({
    profile,
    initial,
    back,
}: {
    profile: Profile;
    initial?: Region;
    back: () => void;
}) {
    const active = permissions(profile).region;
    const [selected, select] = useState(initial ?? active);
    const [pages, setPages] = useState<RecordPage[]>();
    const [attempt, retry] = useState(0);
    useEffect(() => {
        let cancelled = false;
        const regions: Region[] = active === 'custom' ? [active] : visitableGrades(profile).reverse();
        Promise.all(
            regions.map(async (region): Promise<RecordPage> => {
                try {
                    return { region, world: await inspectWorld(profile.id, region) };
                } catch {
                    return { region, failed: true };
                }
            })
        ).then((result) => {
            if (!cancelled) setPages(result);
        });
        return () => {
            cancelled = true;
        };
    }, [profile, active, attempt]);
    const page = pages?.find((p) => p.region === selected);
    return (
        <div className="express glory">
            <section className="rail-shop">
                <div className="honor-heading">
                    <button aria-label="Späť zo siene slávy" onClick={back}>
                        <ArrowLeft />
                    </button>
                    <div>
                        <h2>Sieň slávy</h2>
                        <strong>{profile.name}</strong>
                    </div>
                    <Trophy size={34} aria-hidden />
                </div>
                {!pages ? (
                    <p>Načítavam úspechy…</p>
                ) : (
                    <>
                        {active !== 'custom' && (
                            <>
                                <small>
                                    Ročníky s diplomom ·{' '}
                                    {pages.filter((p) => p.world?.festival?.expedition?.diploma).length}
                                </small>
                                <nav aria-label="Ročníky v sieni slávy">
                                    {pages.map((p) => (
                                        <button
                                            key={p.region}
                                            aria-pressed={selected === p.region}
                                            onClick={() => select(p.region)}
                                        >
                                            {title(p.region)}
                                            {p.world?.festival?.expedition?.diploma && ' 🏆'}
                                        </button>
                                    ))}
                                </nav>
                            </>
                        )}
                        {page?.failed ? (
                            <div role="alert">
                                Mapu sa nepodarilo načítať.
                                <button onClick={() => retry((n) => n + 1)}>Skúsiť znova</button>
                            </div>
                        ) : page?.world ? (
                            <Collection key={page.region} world={page.world} />
                        ) : (
                            <p>
                                Tu ešte nemáš uloženú mapu. Otvor Matematický expres a začni svoju železnicu.
                            </p>
                        )}
                    </>
                )}
            </section>
        </div>
    );
}
