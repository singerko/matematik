import type { QualityChoice } from './quality';
import { development } from '../../lib/express/growth';
import { key, noise, visible, type World } from '../../lib/express/world';

export const seasons = { spring: 'Jar', summer: 'Leto', autumn: 'Jeseň', winter: 'Zima' };
export type Season = keyof typeof seasons;
export type View = { season: Season; night: boolean; christmas?: 'trees' | 'eve' };
export type Preference = { quality?: QualityChoice; season: Season | 'auto'; light: 'day' | 'night' | 'auto' };
export const standardView: Preference = { season: 'auto', light: 'day' };

export function viewAt(time: number, preference = standardView): View {
    const date = new Date(time);
    const month = date.getMonth();
    const day = date.getDate();
    const season =
        month < 2 || month === 11 ? 'winter' : month < 5 ? 'spring' : month < 8 ? 'summer' : 'autumn';
    return {
        ...(month === 11 && day >= 21 && day <= 27 ? { christmas: day === 24 ? 'eve' : 'trees' } : {}),
        season: preference.season === 'auto' ? season : preference.season,
        night:
            preference.light === 'night' ||
            (preference.light === 'auto' && (date.getHours() < 7 || date.getHours() >= 20)),
    };
}

export const colors = {
    spring: {
        ground: ['#9bcf77', '#a8da74', '#a2d96d', '#a6d88c'],
        grass: '#77b852',
        crown: '#ffabc2',
        leaf: '#ffdaeb',
        water: '#2fb8d5',
    },
    summer: {
        ground: ['#89c869', '#9cd45c', '#a8d968', '#b5db67'],
        grass: '#77b449',
        crown: '#329854',
        leaf: '#84d445',
        water: '#22b8d4',
    },
    autumn: {
        ground: ['#b2bf68', '#dbc761', '#d2c664', '#e4bb61'],
        grass: '#ad983b',
        crown: '#d95527',
        leaf: '#ffac28',
        water: '#39aeca',
    },
    winter: {
        ground: ['#c5deef', '#dbedfb', '#e4f4ff', '#d2e7fa'],
        grass: '#a5c9e2',
        crown: '#93bed7',
        leaf: '#ffffff',
        water: '#5dadd7',
    },
};

export type Wildlife = 'cow' | 'sheep' | 'horse' | 'deer' | 'rabbit' | 'butterfly' | 'duck' | 'fish' | 'bird';
export type Scene = Wildlife | 'barn' | 'field' | 'falls' | 'park' | 'mill' | 'street';

// Diagonal joins round off a corner of both neighboring land cells.
export function bankCorner(w: World, x: number, y: number) {
    for (const dy of [-1, 1]) {
        const water = w.tiles[y + dy]?.[x];
        if (
            (water === 'lake' || water === 'river') &&
            (w.tiles[y][x - 1] === water || w.tiles[y][x + 1] === water)
        )
            return true;
    }
    return false;
}

// Each ornament owns one free cell. The layout is derived once per map revision,
// independently from the camera, frame rate or date.
export function planScenery(w: World) {
    const plan = new Map<string, Scene>();
    const towns = visible(w);
    const blocked = new Set([...Object.keys(w.tracks), ...Object.keys(w.rocks ?? {}), ...towns.map(key)]);
    for (const city of towns) blocked.add(key({ x: city.x, y: city.y - 1 }));
    const place = (x: number, y: number, scene: Scene) => {
        const cell = key({ x, y });
        if (blocked.has(cell) || plan.has(cell)) return false;
        plan.set(cell, scene);
        return true;
    };
    for (const city of towns) {
        const level = development(city).level;
        const extras: Scene[] = city.id === 'home' ? ['barn', 'cow', 'field', 'butterfly'] : [];
        if (level >= 2) extras.push('mill');
        if (level >= 3) extras.push('park');
        if (level >= 4) extras.push('street');
        if (level >= 5) extras.push('street');
        for (const [dx, dy] of [
            [1, -1],
            [-1, -1],
            [2, -1],
            [-2, -1],
            [1, 1],
            [-1, 1],
            [2, 0],
            [-2, 0],
        ]) {
            if (!extras.length) break;
            const x = city.x + dx,
                y = city.y + dy;
            if (w.tiles[y]?.[x] === 'grass' && !bankCorner(w, x, y) && place(x, y, extras[0])) extras.shift();
        }
    }
    const pasture: Wildlife[] = ['horse', 'sheep', 'rabbit', 'butterfly', 'cow', 'bird'];
    const meadow: { x: number; y: number; order: number }[] = [];
    let forest = 0,
        water = 0,
        river = 0;
    for (let y = 0; y < w.size; y++)
        for (let x = 0; x < w.size; x++) {
            const n = noise(w.seed + 45, x, y);
            switch (w.tiles[y][x]) {
                case 'river':
                    if (river++ % 9 === 1) place(x, y, 'falls');
                    else if (n < 0.24) place(x, y, 'fish');
                    break;
                case 'lake':
                    if (water++ % 3 === 0) place(x, y, water % 2 ? 'duck' : 'fish');
                    break;
                case 'forest':
                    if (!bankCorner(w, x, y) && forest++ % 7 === 0) place(x, y, 'deer');
                    break;
                case 'grass':
                    if (bankCorner(w, x, y)) break;
                    if (x > w.size * 0.6 && y < w.size * 0.55 && n < 0.32)
                        place(x, y, n < 0.045 ? 'barn' : 'field');
                    else meadow.push({ x, y, order: noise(w.seed + 147, x, y) });
            }
        }
    // Rotate species across separate pastures even on small maps.
    // Sort before skipping occupied cells so building a rail cannot move distant herds.
    meadow.sort((a, b) => a.order - b.order);
    const spacing = Math.max(1, Math.min(7, Math.floor(meadow.length / pasture.length)));
    for (let i = 0; i < meadow.length; i += spacing)
        place(meadow[i].x, meadow[i].y, pasture[(i / spacing) % pasture.length]);
    return plan;
}

export function wildlifePose(animal: Wildlife, t: number) {
    const swim = animal === 'fish' || animal === 'duck';
    const flight = animal === 'butterfly' || animal === 'bird';
    const phase = t * (flight ? 0.85 : swim ? 0.64 : 0.36);
    const stride = Math.sin(phase * 11);
    return {
        x: Math.sin(phase) * (flight ? 16 : swim ? 10 : 9),
        y: flight
            ? Math.sin(phase * 2) * 9
            : swim
            ? Math.cos(phase) * 4
            : animal === 'deer'
            ? 16
            : animal === 'rabbit'
            ? 9 - Math.max(0, stride) * 5
            : 6,
        direction: Math.cos(phase) >= 0 ? 1 : -1,
        step: stride * Math.cos(phase),
    };
}
