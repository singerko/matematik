import { trains, key, land, same, visible, type World, type Point, type Terrain } from './world';
import { post, buy } from './economy';
import { rules, materials, type Material } from './config';

export const shapes = {
    straight: { label: 'Rovná', ports: [0, 2] },
    bend: { label: 'Zákruta', ports: [0, 1] },
    branch: { label: 'Odbočka', ports: [0, 1, 3] },
    cross: { label: 'Križovatka', ports: [0, 1, 2, 3] },
};
export type Shape = keyof typeof shapes;
export type Structure = keyof typeof rules.structures;
export const crossing = (tile?: Terrain): Structure | undefined =>
    tile === 'river' ? 'bridge' : tile === 'mountain' ? 'tunnel' : undefined;
export type Track = {
    structure?: Structure;
    shape: Shape;
    rotation: number;
    material: Material;
};
export const ports = (track: Track) => shapes[track.shape].ports.map((p) => (p + track.rotation) % 4);
export const directions = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
];
export const adjacent = (p: Point, d: number) => ({ x: p.x + directions[d].x, y: p.y + directions[d].y });
const reverse = (d: number) => (d + 2) % 4;

export function structureName(track: Track) {
    if (track.structure === 'tunnel') return 'Tunel';
    if (track.structure !== 'bridge') return shapes[track.shape].label;
    return {
        wood: 'Drevený most',
        iron: 'Kamenný most',
        steel: 'Oceľový most',
        modern: 'Viadukt',
        fast: 'Viadukt',
    }[track.material];
}

export function structureCost(w: World, structure?: Structure) {
    return structure && !w.structures?.[structure] ? rules.structures[structure].price : 0;
}

export function placementError(w: World, p: Point, track: Track) {
    if (w.rocks?.[key(p)]) return 'Skalu treba obísť zákrutou.';
    const tile = w.tiles[p.y]?.[p.x];
    const required = crossing(tile);
    if (!required && !land(tile)) return tile === 'lake' ? 'Obíď jazero.' : 'Tu je okraj mapy.';
    if (required !== track.structure)
        return required
            ? 'Tu treba ' + rules.structures[required].label.toLowerCase() + '.'
            : 'Tu stačí koľajnica.';
    if (required && track.shape !== 'straight') return 'Vyber rovný dielik.';
    if (w.cities.some((c) => same(c, p))) return 'Tu je miesto pre stanicu.';
    if (w.occupied.includes(key(p))) return 'Tu už je trať.';
    const exits = ports(track);
    let joined = false;
    for (let d = 0; d < 4; d++) {
        const near = adjacent(p, d);
        const other = w.tracks[key(near)];
        if (other && ports(other).includes(reverse(d)) !== exits.includes(d))
            return 'Otoč dielik alebo zmeň jeho tvar.';
        if (!exits.includes(d)) continue;
        if (w.rocks?.[key(near)]) return 'Trať smeruje do skaly. Skús zákrutu.';
        if (!w.tiles[near.y]?.[near.x]) return 'Trať by viedla mimo mapy.';
        if (other || w.cities.some((c) => c.revealed && same(near, c))) joined = true;
    }
    return joined ? '' : 'Začni pri stanici alebo nadviaž na trať.';
}

export function options(w: World, track: Track) {
    const candidates = new Map<string, Point>();
    for (const p of [...visible(w), ...Object.values(w.tracks)]) {
        for (let d = 0; d < 4; d++) {
            const next = adjacent(p, d);
            if (
                !placementError(w, next, {
                    ...track,
                    structure: crossing(w.tiles[next.y]?.[next.x]),
                })
            )
                candidates.set(key(next), next);
        }
    }
    return [...candidates.values()];
}

export function upgradeCost(old: Material, next: Material) {
    return rules.materials[next].price - rules.materials[old].price;
}

export type Action =
    | { type: 'buy'; material: Material }
    | { type: 'place'; point: Point; track: Track }
    | { type: 'upgrade'; point: Point; material: Material }
    | { type: 'remove'; point: Point };

export function build(w: World, revision: number, action: Action, time: number) {
    if (w.revision !== revision) throw new Error('Mapa sa zmenila. Skontroluj nový stav.');
    const wallet = w.wallet;
    const id = 'build-' + revision;
    if (action.type === 'buy') {
        buy(wallet, action.material, id, time);
        return;
    }
    const p = action.point;
    const k = key(p);
    const old = w.tracks[k];
    if (action.type === 'place') {
        const error = placementError(w, p, action.track);
        if (error) throw new Error(error);
        const { material } = action.track;
        if (!wallet.stock[material]) throw new Error('Najprv kúp dielik.');
        const structure = action.track.structure;
        if (structure) {
            const price = structureCost(w, structure);
            if (price) {
                if (
                    !post(wallet, {
                        id,
                        time,
                        amount: -price,
                        label: structureName(action.track),
                    })
                )
                    throw Error('Stavba už bola zaplatená.');
            } else w.structures![structure]--;
        }
        wallet.stock[material]--;
        w.tracks[k] = { ...action.track, x: p.x, y: p.y };
        w.occupied.push(k);
        return;
    }
    if (!old) throw new Error('Vyber koľajnicu.');
    if (locked(w, k, time)) throw new Error('Po tejto trati práve ide vlak.');
    if (action.type === 'remove') {
        if (old.structure) {
            w.structures ??= { bridge: 0, tunnel: 0 };
            w.structures[old.structure]++;
        }
        // Rails are consumed permanently. Only the supporting structure survives.
        delete w.tracks[k];
        w.occupied = w.occupied.filter((cell) => cell !== k);
        return;
    }
    const cost = upgradeCost(old.material, action.material);
    if (cost <= 0 || !materials.includes(action.material)) throw new Error('Vyber lepší materiál.');
    if (
        post(wallet, {
            id,
            time,
            amount: -cost,
            kind: 'trackUpgrade',
            label: 'Vylepšenie · ' + rules.materials[action.material].label,
        })
    )
        old.material = action.material;
}

export function locked(w: World, cell: string, time: number) {
    return trains(w).some(
        ({ journey }) => journey && time < journey.arrival && journey.segments.some((s) => s.cell === cell)
    );
}

// One paid tile represents one unit of track, including on bends.
export function travelSeconds(track: Track, tilesPerHour: number) {
    return Math.max(rules.materials[track.material].seconds, 3600 / tilesPerHour);
}

// Dijkstra states include the entry port: a crossing only permits going straight.
export function routes(w: World, from: Point = w.cities[0], tilesPerHour = Infinity) {
    const towns = new Set(visible(w).map(key));
    type Path = {
        point: Point;
        entry: number;
        seconds: number;
        cells: string[];
        nodes: Point[];
    };
    const queue: Path[] = [{ point: from, entry: -1, seconds: 0, cells: [], nodes: [from] }];
    const seen = new Set<string>();
    const result = new Map<string, Path>();
    while (queue.length) {
        queue.sort((a, b) => b.seconds - a.seconds);
        const path = queue.pop()!;
        const k = key(path.point);
        const state = k + ':' + path.entry;
        if (seen.has(state)) continue;
        seen.add(state);
        if (towns.has(k) && !result.has(k)) result.set(k, path);
        const track = w.tracks[k];
        const exits = track ? (track.shape === 'cross' ? [reverse(path.entry)] : ports(track)) : [0, 1, 2, 3];
        for (const d of exits) {
            if (d === path.entry) continue;
            const point = adjacent(path.point, d);
            const next = w.tracks[key(point)];
            const entry = reverse(d);
            if (next ? !ports(next).includes(entry) : !towns.has(key(point))) continue;
            queue.push({
                point,
                entry,
                seconds: path.seconds + (next ? travelSeconds(next, tilesPerHour) : 0),
                nodes: [...path.nodes, point],
                cells: next ? [...path.cells, key(point)] : path.cells,
            });
        }
    }
    return result;
}

export function duration(seconds: number) {
    const min = Math.floor(seconds / 60);
    return (
        [min ? min + ' min' : '', seconds % 60 ? (seconds % 60) + ' s' : ''].filter(Boolean).join(' ') || '0 s'
    );
}
