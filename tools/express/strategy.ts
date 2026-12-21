import { materials, rules } from '../../src/lib/express/config';
import { manageFleet } from '../../src/lib/express/fleet';
import {
    adjacent,
    crossing,
    locked,
    routes,
    structureCost,
    upgradeCost,
    type Track,
} from '../../src/lib/express/network';
import { fleetLimit, key, land, trains, visible, type World, type Point } from '../../src/lib/express/world';
import { construct } from './simulation';

export const strategies = ['lines', 'upgrades', 'fleet'] as const;
export type Strategy = (typeof strategies)[number];

type Step = { point: Point; track: Track };

// Search outwards from every connected station. Join stations with separate
// tracks, without demolishing existing branches or using hidden town sites.
export function extension(w: World): Step[] | undefined {
    const connected = routes(w);
    const targets = new Set(
        visible(w)
            .map(key)
            .filter((k) => !connected.has(k))
    );
    if (!targets.size) return;
    const stations = new Set(w.cities.map(key));
    const queue = visible(w)
        .filter((c) => connected.has(key(c)))
        .map((point) => ({
            point: point as Point,
            incoming: -1,
            path: [] as Step[],
        }));
    const seen = new Set<string>();
    for (const { point, incoming, path } of queue) {
        const structure = crossing(w.tiles[point.y][point.x]);
        for (let d = 0; d < 4; d++) {
            if (structure && d !== incoming) continue;
            const next = adjacent(point, d);
            const cell = key(next);
            const tile = w.tiles[next.y]?.[next.x];
            if (w.rocks?.[cell] || w.tracks[cell] || (!land(tile) && !crossing(tile))) continue;
            if (stations.has(cell) && !targets.has(cell)) continue;
            const state = crossing(tile) ? cell + ':' + d : cell;
            if (seen.has(state)) continue;
            seen.add(state);
            let steps = path;
            if (incoming !== -1) {
                const entry = (incoming + 2) % 4;
                const straight = incoming === d;
                const rotation = straight ? d % 2 : (entry + 1) % 4 === d ? entry : d;
                const track: Track = {
                    material: 'wood',
                    shape: straight ? 'straight' : 'bend',
                    rotation,
                    structure,
                };
                steps = [...path, { point, track }];
            }
            if (targets.has(cell)) return steps;
            queue.push({ point: next, incoming: d, path: steps });
        }
    }
}

function extend(w: World, time: number) {
    const line = extension(w);
    if (!line) return false;
    const pieces = Math.max(0, line.length - w.wallet.stock.wood);
    const price = line.reduce(
        (n, step) => n + structureCost(w, step.track.structure),
        pieces * rules.materials.wood.price
    );
    if (w.wallet.coins < price) return true; // save for the entire project
    for (let i = 0; i < pieces; i++) construct(w, time, { type: 'buy', material: 'wood' });
    for (const step of line) construct(w, time, { type: 'place', ...step });
    return true;
}

function upgrade(w: World, time: number, limit: number) {
    for (const material of materials.slice(0, limit)) {
        const point = Object.values(w.tracks).find(
            (t) => t.material === material && !locked(w, key(t), time)
        );
        if (!point) continue;
        const next = materials[materials.indexOf(material) + 1];
        if (w.wallet.coins >= upgradeCost(material, next))
            construct(w, time, { type: 'upgrade', point, material: next });
        return true;
    }
    return false;
}

function purchase(w: World, time: number, limit: number) {
    if (trains(w).length >= Math.min(limit, fleetLimit(w))) return false;
    if (w.wallet.coins >= rules.trains.diesel.price) {
        manageFleet(w, w.revision, { type: 'purchase', model: 'diesel' }, time);
        w.revision++;
    }
    return true;
}

// One investment decision per visit. A selected but unaffordable goal
// reserves the budget until the next session.
export function invest(w: World, time: number, strategy: Strategy) {
    if (strategy === 'fleet' && purchase(w, time, 4)) return;
    if (strategy === 'upgrades' && upgrade(w, time, materials.indexOf('steel'))) return;
    if (extend(w, time)) return;
    if (strategy === 'lines' && purchase(w, time, 2)) return;
    if (upgrade(w, time, materials.length - 1)) return;
    purchase(w, time, fleetLimit(w));
}
