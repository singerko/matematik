import type { Mastery } from './mastery';
import type { EventId } from './config';
import type { Festival } from './events';
import type { Project } from './projects';
import type { Growth } from './growth';
import type { Mission, MissionReport } from './missions';
import type { Journey } from './journey';
import { rules, type TrainType } from './config';
import { starter, type Wallet } from './economy';
import type { Track } from './network';
import type { SchoolTopic } from '../types';
import { catalog, cityName, type Region } from './topics';

export type Point = { x: number; y: number };
export type City = Point & {
    id: SchoolTopic | 'home';
    name: string;
    revealed: boolean;
    revealedAt?: number;
    growth?: Growth;
    mastery?: Mastery;
};
export type Terrain = 'grass' | 'forest' | 'river' | 'lake' | 'mountain';
export type Train = {
    theme?: EventId;
    id: string;
    name: string;
    type: TrainType;
    level?: number;
    capacity: number;
    tilesPerHour: number;
    station: City['id'];
    hasTravelled: boolean;
    journey?: Journey;
};

export function steamTrain(): Train {
    return {
        id: 'steam-1',
        name: rules.trains.steam.name,
        type: 'steam',
        capacity: rules.trains.steam.cars,
        tilesPerHour: rules.trains.steam.speed,
        station: 'home',
        hasTravelled: false,
    };
}

export function fleetLimit(w: World) {
    return rules.maxTrains + (w.festival?.expedition?.diploma ? 1 : 0);
}

export function trains(w: World) {
    return [w.train, ...(w.others ?? []).map((s) => s.train)];
}

export interface World {
    festival?: Festival;
    project?: Project;
    successes?: { count: number; partial: boolean };
    growthReady?: boolean;
    growthNews?: SchoolTopic[];
    others?: { train: Train; mission?: Mission }[];
    mission?: Mission;
    report?: MissionReport;
    introMissionUsed?: boolean;
    train: Train;
    schema: 1;
    mapVersion: 1;
    region: Region;
    seed: number;
    revision: number;
    discoveries: SchoolTopic[];
    size: number;
    tiles: Terrain[][];
    rocks?: Record<string, true>;
    cities: City[];
    enabled: SchoolTopic[];
    // Keep occupied cells separate from terrain when extending an existing map.
    occupied: string[];
    tracks: Record<string, Track & Point>;
    structures?: { bridge: number; tunnel: number };
    wallet: Wallet;
}

export const key = ({ x, y }: Point) => x + ',' + y;
export const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
export const visible = (w: World) => w.cities.filter((c) => c.id === 'home' || c.revealed);
export const land = (tile?: Terrain) => tile === 'grass' || tile === 'forest';

export function noise(seed: number, x: number, y: number) {
    let n = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function terrain(seed: number, x: number, y: number, size: number): Terrain {
    const mid = Math.floor(size / 2);
    const river = Math.round(mid - 4 + 1.4 * Math.sin(y * 0.55 + (seed % 7)));
    if (x === river && y % 7 !== 3 && y !== mid) return 'river';
    if ((x - mid - 4) ** 2 + (y - mid - 3) ** 2 < 5) return 'lake';
    if (y < 3 && noise(seed, x, y) < 0.55) return 'mountain';
    return noise(seed, x, y) < 0.24 ? 'forest' : 'grass';
}

// Only add once, after reserving stations. A free ring of eight land cells
// provides a four-direction detour even on a previously built map.
export function addRocks(w: World) {
    if (w.rocks) return false;
    const rocks: Record<string, true> = {};
    const blocked = new Set([...w.occupied, ...Object.keys(w.tracks), ...w.cities.map(key)]);
    const home = w.cities[0];
    const candidates: (Point & { order: number })[] = [];
    for (let y = 1; y < w.size - 1; y++) {
        for (let x = 1; x < w.size - 1; x++) {
            const dx = x - home.x, dy = y - home.y;
            // Keep the introductory northern line and eastward expansion open.
            if ((dx === 0 && dy <= 0) || (dy === 0 && dx >= 0)) continue;
            const order = dx === 0 && dy === 2 ? -2 : dx === 2 && dy === -2 ? -1 : noise(w.seed + 67, x, y);
            candidates.push({ x, y, order });
        }
    }
    const limit = Math.ceil(w.size * w.size / 42);
    let count = 0;
    for (const point of candidates.sort((a, b) => a.order - b.order)) {
        const { x, y } = point;
        if (blocked.has(key(point))) continue;
        let clear = true;
        for (let j = y - 1; j <= y + 1; j++) {
            for (let i = x - 1; i <= x + 1; i++) {
                if (!land(w.tiles[j][i]) || blocked.has(key({ x: i, y: j }))) clear = false;
            }
        }
        if (!clear) continue;
        rocks[key(point)] = true;
        for (let j = y - 1; j <= y + 1; j++)
            for (let i = x - 1; i <= x + 1; i++) blocked.add(key({ x: i, y: j }));
        if (++count === limit) break;
    }
    w.rocks = rocks;
    return true;
}

// A flood from home checks every destination, including reserved future towns.
export function reachable(world: World) {
    const start = world.cities[0];
    const seen = new Set([key(start)]);
    const queue: Point[] = [start];
    for (const { x, y } of queue) {
        for (const p of [
            { x: x + 1, y },
            { x: x - 1, y },
            { x, y: y + 1 },
            { x, y: y - 1 },
        ]) {
            if (land(world.tiles[p.y]?.[p.x]) && !world.rocks?.[key(p)] && !seen.has(key(p))) {
                seen.add(key(p));
                queue.push(p);
            }
        }
    }
    return seen;
}

function slots(w: World) {
    const home = w.cities[0];
    const occupied = new Set([...w.occupied, ...Object.keys(w.rocks ?? {})]);
    const points: Point[] = [];
    for (let y = 1; y < w.size - 1; y++) {
        for (let x = 1; x < w.size - 1; x++) {
            if (land(w.tiles[y][x]) && !occupied.has(key({ x, y }))) points.push({ x, y });
        }
    }
    const distance = (p: Point) => Math.hypot(p.x - home.x, p.y - home.y);
    return points.sort((a, b) => distance(a) - distance(b));
}

function reserve(w: World, topics: SchoolTopic[]) {
    const missing = topics.filter((t) => !w.cities.some((c) => c.id === t));
    if (!missing.length) return;
    let connected = reachable(w);
    let points = slots(w);
    for (const id of missing) {
        const free = (p: Point) =>
            connected.has(key(p)) && w.cities.every((c) => Math.hypot(c.x - p.x, c.y - p.y) >= 4);
        let point = points.find(free);
        if (!point) {
            // Append rows and columns only. The original eastward land corridor stays open.
            const size = w.size + 5;
            for (const row of w.tiles) while (row.length < size) row.push('grass');
            while (w.tiles.length < size) w.tiles.push(Array<Terrain>(size).fill('grass'));
            w.size = size;
            connected = reachable(w);
            points = slots(w);
            point = points.find(free);
        }
        if (!point) throw new Error('Chýba prístup na okraj mapy.');
        // A station overlays the tile. Removing it never changes the underlying terrain.
        w.cities.push({ ...point, id, name: cityName(id), revealed: false });
    }
}

// Operates on a private transaction snapshot. Unknown topics are never auto-enabled.
export function syncTopics(w: World, topics: SchoolTopic[], now?: number) {
    reserve(w, topics);
    w.enabled = [...topics];
    const added = w.cities.filter((c) => c.id !== 'home' && topics.includes(c.id) && !c.revealed);
    for (const city of added) {
        city.revealed = true;
        if (now !== undefined) city.revealedAt = now;
        if (city.id !== 'home') w.discoveries.push(city.id);
    }
    return added;
}

export function createWorld(region: Region, topics: SchoolTopic[], seed: number): World {
    const size = rules.baseSize + rules.sizePerGrade * (region === 'custom' ? 1 : Number(region.slice(-1)));
    const mid = Math.floor(size / 2);
    const tiles = Array.from({ length: size }, (_, y) =>
        Array.from({ length: size }, (_, x) => terrain(seed, x, y, size))
    );
    // A guaranteed corridor for the first trip and later map extensions.
    tiles[mid].fill('grass', mid);
    const w: World = {
        schema: 1,
        growthReady: true,
        successes: { count: 0, partial: false },
        train: steamTrain(),
        mapVersion: 1,
        region,
        seed,
        revision: 0,
        discoveries: [],
        size,
        tiles,
        enabled: [],
        occupied: [],
        tracks: {},
        wallet: starter(),
        cities: [{ id: 'home', name: 'Domov', x: mid, y: mid, revealed: true }],
    };
    reserve(w, [...new Set([...topics, ...catalog(region)])]);
    syncTopics(w, topics);
    addRocks(w);
    return w;
}
