import { useState } from 'react';
import { RotateCw, ShoppingCart, Trash2 } from 'lucide-react';
import { materials, rules } from '../../lib/express/config';
import {
    crossing,
    structureName,
    structureCost,
    locked,
    duration,
    placementError,
    routes,
    shapes,
    upgradeCost,
    type Action,
    type Shape,
    type Track,
} from '../../lib/express/network';
import { key, visible, type World, type Point } from '../../lib/express/world';

type Props = {
    world: World;
    point: Point;
    track: Track;
    change: (track: Track) => void;
    commit: (action: Action) => void;
    shop: () => void;
    practice: () => void;
};
const icons = { straight: '┃', bend: '┗', branch: '┻', cross: '╋' };

export function Workshop({ world: w, point, track, change, commit, shop, practice }: Props) {
    const [confirming, confirm] = useState(false);
    const old = w.tracks[key(point)];
    const { coins, stock } = w.wallet;
    if (old && locked(w, key(point), Date.now()))
        return <div className="workshop">🚂 Po tejto trati ide vlak. Dielik môžeš zmeniť po príchode.</div>;
    if (old && confirming) {
        return (
            <div className="workshop">
                <strong>Odstrániť koľajnicu?</strong>
                <small>
                    Tento dielik sa zničí. Na opravu budeš potrebovať nový.
                    {old.structure && ' ' + rules.structures[old.structure].label + ' ti zostane.'}
                </small>
                <div className="rail-row">
                    <button className="rail-primary" onClick={() => confirm(false)}>
                        Nechať na mieste
                    </button>
                    <button className="rail-danger" onClick={() => commit({ type: 'remove', point })}>
                        Zničiť dielik
                    </button>
                </div>
            </div>
        );
    }
    if (old) {
        const next = materials[materials.indexOf(old.material) + 1];
        const price = next ? upgradeCost(old.material, next) : 0;
        const path = routes(w);
        const city = visible(w).find((c) => path.get(key(c))?.cells.includes(key(point)));
        const seconds = rules.materials[old.material].seconds;
        const saving = next ? seconds - rules.materials[next].seconds : 0;
        return (
            <div className="workshop">
                <strong>
                    {structureName(old)} · {rules.materials[old.material].label} · {duration(seconds)}
                </strong>
                {next && (
                    <small>
                        {city ? 'Domov → ' + city.name : 'Na tomto dieliku'} · ušetríš {duration(saving)}
                    </small>
                )}
                <div className="rail-row">
                    <button onClick={() => confirm(true)}>
                        <Trash2 size={17} /> Odstrániť
                    </button>
                    {next && (
                        <button
                            className="rail-primary"
                            disabled={coins < price}
                            onClick={() => commit({ type: 'upgrade', point, material: next })}
                        >
                            {rules.materials[next].label} · {price} 🪙
                        </button>
                    )}
                </div>
                {price > coins && <small>Na vylepšenie ti chýba {price - coins} 🪙.</small>}
            </div>
        );
    }
    const structure = crossing(w.tiles[point.y][point.x]);
    const piece = { ...track, structure };
    const price = structureCost(w, structure);
    const error = placementError(w, point, piece);
    const count = stock[track.material];
    return (
        <div className="workshop">
            <div className="rail-row">
                {(Object.keys(shapes) as Shape[]).map((shape) => (
                    <button
                        key={shape}
                        aria-label={shapes[shape].label}
                        aria-pressed={track.shape === shape}
                        onClick={() => change({ ...track, shape })}
                    >
                        <span style={{ transform: 'rotate(' + track.rotation * 90 + 'deg)' }}>
                            {icons[shape]}
                        </span>
                    </button>
                ))}
                <button
                    aria-label="Otočiť"
                    onClick={() => change({ ...track, rotation: (track.rotation + 1) % 4 })}
                >
                    <RotateCw size={20} />
                </button>
            </div>
            <small>
                {structure && <b>{structureName(piece)} · </b>}
                {error ||
                    (structure && count
                        ? price > coins
                            ? 'Chýba ti ' + (price - coins) + ' 🪙.'
                            : price
                            ? 'Použi dielik zo zásob a dokúp konštrukciu.'
                            : 'Oboje máš v zásobách.'
                        : '') ||
                    (count
                        ? !w.train.hasTravelled && w.occupied.length < 3 && track.shape === 'straight'
                            ? 'Polož dielik do žltého rámika · 0 🪙'
                            : 'Dielik zo zásob · 0 🪙'
                        : coins < rules.materials[track.material].price && w.enabled.length > 0
                        ? 'Za správne odpovede získaš mince na ďalší dielik.'
                        : 'Doplň zásoby v obchode.')}
            </small>
            <div className="rail-row">
                <button onClick={shop}>
                    <ShoppingCart size={18} />
                    {rules.materials[track.material].label} × {count}
                </button>
                {!count && coins < rules.materials[track.material].price && w.enabled.length > 0 ? (
                    <button className="rail-primary" onClick={practice}>
                        Počítať za mince
                    </button>
                ) : count ? (
                    <button
                        className="rail-primary"
                        disabled={!!error || coins < price}
                        onClick={() => commit({ type: 'place', point, track: piece })}
                    >
                        {structure
                            ? price
                                ? 'Postaviť · ' + price + ' 🪙'
                                : 'Postaviť zo zásob'
                            : 'Položiť'}
                    </button>
                ) : (
                    <button className="rail-primary" onClick={shop}>
                        Do obchodu
                    </button>
                )}
            </div>
        </div>
    );
}

export function Shop({
    world,
    track,
    change,
    commit,
    close,
    practice,
}: Omit<Props, 'point' | 'shop'> & { close: () => void }) {
    const { coins, stock } = world.wallet;
    const item = rules.materials[track.material];
    return (
        <div className="rail-shop">
            <strong>Obchod s koľajnicami</strong>
            <small>
                {!world.train.hasTravelled && !world.occupied.length && world.enabled.length
                    ? stock.wood < 3
                        ? 'Na prvú trať potrebuješ 3 dieliky. Kúp drevený dielik.'
                        : 'Máš dosť dreva! Vráť sa na trať a polož 3 dieliky.'
                    : 'Vyber materiál. Každý dielik môžeš otočiť aj ohnúť.'}
            </small>
            <small>
                Na rieke postavíš most ({rules.structures.bridge.price} 🪙), v hore tunel (
                {rules.structures.tunnel.price} 🪙). Vyber rovnú koľajnicu.
            </small>
            {!!(world.structures?.bridge || world.structures?.tunnel) && (
                <small>
                    V zásobe · mosty {world.structures.bridge} · tunely {world.structures.tunnel}
                </small>
            )}
            {materials.map((material) => {
                const info = rules.materials[material];
                return (
                    <button
                        key={material}
                        aria-pressed={material === track.material}
                        onClick={() => change({ ...track, material })}
                    >
                        <span>
                            {info.label} × {stock[material]}
                        </span>
                        <small>{duration(info.seconds)}</small>
                        <b>{info.price} 🪙</b>
                    </button>
                );
            })}
            <button
                className="rail-primary"
                disabled={coins < item.price}
                onClick={(event) => {
                    if (event.detail <= 1) commit({ type: 'buy', material: track.material });
                }}
            >
                {coins < item.price
                    ? 'Chýba ti ' + (item.price - coins) + ' 🪙'
                    : 'Kúpiť 1 dielik za ' + item.price + ' 🪙'}
            </button>
            {coins < item.price && world.enabled.length > 0 && (
                <button className="rail-primary" onClick={practice}>
                    Počítať za mince
                </button>
            )}
            <button onClick={close}>Späť na trať</button>
        </div>
    );
}
