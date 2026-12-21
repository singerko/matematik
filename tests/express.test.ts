import { rules } from '../src/lib/express/config';
import { offers } from '../src/lib/express/missions';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalog, permissions, type Region } from '../src/lib/express/topics';
import { addRocks, createWorld, key, reachable, syncTopics, visible } from '../src/lib/express/world';
import { createDefaultSchoolSettings } from '../src/lib/schoolRules';
import { DEFAULT_SETTINGS, type Profile } from '../src/lib/types';

test('express uses only explicitly enabled topics in the current region', () => {
    const p: Profile = {
        id: 'a',
        name: 'Ela',
        settings: DEFAULT_SETTINGS,
        mode: 'school',
        schoolSettings: { ...createDefaultSchoolSettings('grade1'), enabledTopics: [] },
    };
    assert.deepEqual(permissions(p).topics, []);
    p.schoolSettings!.enabledTopics = ['addition', 'addition', 'indian_multiplication'];
    assert.deepEqual(permissions(p).topics, ['addition']);
    p.mode = 'custom';
    p.settings = { ...DEFAULT_SETTINGS, allowedOperations: ['/', '()', '*'] };
    assert.deepEqual(permissions(p), { region: 'custom', topics: ['multiplication', 'division'] });
});

test('all world reservations are unique, reproducible and reachable over land', () => {
    const regions: Region[] = ['custom', 'grade1', 'grade2', 'grade3', 'grade4', 'grade5'];
    for (const region of regions)
        for (let seed = 0; seed < 20; seed++) {
            const w = createWorld(region, [], seed);
            assert.deepEqual(w, createWorld(region, [], seed));
            assert.equal(visible(w).length, 1);
            assert.equal(new Set(w.cities.map(key)).size, 1 + catalog(region).length);
            const connected = reachable(w);
            assert.ok(Object.keys(w.rocks ?? {}).length > 0);
            assert.ok(Object.keys(w.rocks ?? {}).every(cell => !connected.has(cell)));
            assert.ok(w.cities.every((c) => connected.has(key(c))));
            syncTopics(w, catalog(region));
            assert.equal(visible(w).length, w.cities.length);
            assert.equal(new Set(w.cities.map((c) => c.name)).size, w.cities.length);
        }
});

test('a topic introduced midyear expands a full world without replacing its network', () => {
    const w = createWorld('grade3', ['addition'], 41);
    w.cities = w.cities.filter((c) => c.id !== 'indian_multiplication');
    w.occupied = w.tiles.flatMap((row, y) => row.map((_, x) => key({ x, y })));
    const before = structuredClone(w);
    const [city] = syncTopics(w, ['addition', 'indian_multiplication']);
    assert.ok(w.size > before.size);
    assert.ok(reachable(w).has(key(city)));
    assert.ok(!w.occupied.includes(key(city)));
    assert.deepEqual(w.occupied, before.occupied);
    assert.deepEqual(
        w.tiles.slice(0, before.size).map((row) => row.slice(0, before.size)),
        before.tiles
    );
    city.name = 'Líškovo';
    syncTopics(w, []);
    assert.ok(visible(w).includes(city));
    assert.deepEqual(syncTopics(w, ['indian_multiplication']), []);
    assert.deepEqual(
        w.cities.filter((c) => c.id === 'indian_multiplication'),
        [city]
    );
    assert.equal(city.name, 'Líškovo');
});

import { build, routes, placementError, options, type Track } from '../src/lib/express/network';
import { buy, earnings, post, starter } from '../src/lib/express/economy';
import { updateProfileProgress } from '../src/lib/progress';
import { type TrainingResult } from '../src/lib/types';

const straight: Track = { shape: 'straight', material: 'wood', rotation: 0 };

test('starter purchase, incomplete line, mixed upgrade and permanent loss of removed rails', () => {
    const w = createWorld('grade1', ['addition'], 1);
    const [home, town] = visible(w);
    const cells = [1, 2, 3].map((d) => ({ x: home.x, y: home.y - d }));
    const place = (i: number) => build(w, w.revision, { type: 'place', point: cells[i], track: straight }, 1);
    build(w, w.revision, { type: 'buy', material: 'wood' }, 1);
    w.revision++;
    assert.throws(() => build(w, 0, { type: 'buy', material: 'wood' }, 1));
    assert.equal(w.wallet.coins, 150);
    assert.ok(options(w, straight).some((p) => key(p) === key(cells[0])));
    place(0);
    assert.throws(() => place(0));
    assert.ok(placementError(w, cells[1], { ...straight, rotation: 1 }));
    place(1);
    assert.ok(!routes(w).has(key(town)));
    place(2);
    assert.equal(w.wallet.stock.wood, 0);
    assert.equal(routes(w).get(key(town))?.seconds, 5400);
    build(w, w.revision, { type: 'upgrade', material: 'iron', point: cells[1] }, 1);
    w.revision++;
    assert.equal(w.wallet.coins, 50);
    assert.equal(routes(w).get(key(town))?.seconds, 4500);
    const before = structuredClone(w);
    assert.throws(() => build(w, w.revision, { type: 'upgrade', material: 'steel', point: cells[1] }, 1));
    assert.deepEqual(w, before);
    build(w, w.revision, { type: 'remove', point: cells[1] }, 1);
    assert.ok(!routes(w).has(key(town)));
    assert.deepEqual(w.wallet, before.wallet);
    assert.equal(w.wallet.stock.iron, 0);
    assert.throws(() => place(1), /kúp dielik/);
});

test('crossings have independent paths, bends and branches can turn', () => {
    const w = createWorld('grade1', ['addition'], 2);
    const [home, town] = visible(w);
    const p = { x: home.x, y: home.y - 1 };
    town.x = p.x + 1;
    town.y = p.y;
    w.tracks[key(p)] = { ...p, ...straight, shape: 'cross' };
    assert.ok(!routes(w).has(key(town)));
    w.tracks[key(p)] = { ...p, ...straight, shape: 'branch', rotation: 1 };
    assert.ok(routes(w).has(key(town)));
    w.tracks[key(p)] = { ...p, ...straight, shape: 'bend', rotation: 1 };
    assert.ok(routes(w).has(key(town)));
    w.tracks[key(p)].rotation = 2;
    assert.ok(!routes(w).has(key(town)));
});

test('construction rejects blocked terrain, hidden reservations, detached rails and empty stock', () => {
    const w = createWorld('grade1', [], 43);
    const [home, hidden] = w.cities;
    const p = { x: home.x, y: home.y - 1 };
    assert.ok(placementError(w, hidden, straight));
    assert.ok(placementError(w, { x: home.x, y: home.y - 2 }, straight));
    for (const terrain of ['mountain', 'river', 'lake'] as const) {
        w.tiles[p.y][p.x] = terrain;
        assert.ok(placementError(w, p, straight));
    }
    w.tiles[p.y][p.x] = 'grass';
    assert.throws(() => build(w, 0, { type: 'place', point: p, track: { ...straight, material: 'iron' } }, 1));
    assert.deepEqual(w.occupied, []);
});

test('replaying a receipt or a purchase does not duplicate coins, stock or statistics', () => {
    const wallet = starter();
    const correct: TrainingResult = {
        problem: { id: '1', expression: '2+3', steps: [], result: 5 },
        correct: true,
        userAnswer: 5,
    };
    const hard: TrainingResult = {
        ...correct,
        problem: { ...correct.problem, kind: 'word_problem', steps: ['a', 'b'] },
    };
    const missed = { ...correct, correct: false };
    assert.equal(earnings([missed]), 0);
    assert.ok(earnings([hard]) > earnings([correct]));
    const receipt = { id: 'a', time: 1, amount: earnings([correct, missed]), label: 'Počítanie' };
    assert.ok(post(wallet, receipt));
    assert.ok(!post(wallet, receipt));
    for (let i = 0; i < 2; i++) buy(wallet, 'wood', 'b', 1);
    assert.equal(wallet.stock.wood, 3);
    assert.equal(wallet.coins, 150 + receipt.amount);
    assert.throws(() => buy(wallet, 'fast', 'c', 1));
    const profile = updateProfileProgress({ id: 'a', name: 'Ela', settings: DEFAULT_SETTINGS }, [correct], 's1');
    assert.equal(updateProfileProgress(profile, [correct], 's1'), profile);
});

test('route search chooses a faster detour over the direct wooden track', () => {
    const w = createWorld('grade1', ['addition'], 1);
    const [home, town] = visible(w);
    const add = (dx: number, dy: number, track: Track) => {
        const cell = { x: home.x + dx, y: home.y + dy, ...track };
        w.tracks[key(cell)] = cell;
    };
    for (let i = 1; i <= 3; i++) {
        add(0, -i, straight);
        add(1, -i, { ...straight, material: 'steel' });
    }
    add(1, 0, { shape: 'bend', rotation: 3, material: 'steel' });
    add(1, -4, { shape: 'bend', rotation: 2, material: 'steel' });
    const detour = routes(w).get(key(town));
    assert.equal(detour?.seconds, 1500);
    assert.equal(detour?.cells.length, 5);
    assert.equal(routes(w, town).get(key(home))?.seconds, 1500);
});

test('first wood route fits the starter budget for each single enabled school topic', () => {
    for (const grade of ['grade1', 'grade2', 'grade3', 'grade4', 'grade5'] as const) {
        for (const topic of catalog(grade)) {
            const w = createWorld(grade, [topic], 19);
            const [home, town] = visible(w);
            build(w, w.revision, { type: 'buy', material: 'wood' }, 0);
            w.revision++;
            for (let d = 1; d < 4; d++) {
                build(w, w.revision, { type: 'place', point: { x: home.x, y: home.y - d }, track: straight }, 0);
                w.revision++;
            }
            assert.ok(routes(w).has(key(town)), topic);
        }
    }
});

test('extend the existing railway to a new topic outside the original map', () => {
    const w = createWorld('grade3', [], 42);
    // Compact legacy board. All interior cells are within four fields of home.
    const edge = 7;
    w.size = edge;
    w.tiles = Array.from({ length: edge }, () => Array(edge).fill('grass'));
    const home = { ...w.cities[0], x: 3, y: 3 };
    w.cities = [home];
    const horizontal = { ...straight, rotation: 1 };
    w.wallet.stock.wood = 100;
    const place = (x: number) => {
        build(w, w.revision, { type: 'place', point: { x, y: home.y }, track: horizontal }, 1);
        w.revision++;
    };
    place(home.x + 1);
    const original = structuredClone(w.tracks);
    const [city] = syncTopics(w, ['indian_multiplication']);
    assert.ok(!routes(w).has(key(city)));
    assert.equal(city.x, edge);
    assert.equal(city.y, home.y);
    for (let x = home.x + 2; x < city.x; x++) place(x);
    assert.ok(routes(w).has(key(city)));
    assert.equal(offers(w, 0)[0].topic, 'indian_multiplication');
    for (const [k, t] of Object.entries(original)) assert.deepEqual(w.tracks[k], t);
    city.mastery = { level: 2, step: 0, correct: 7, attempts: 8 };
    syncTopics(w, []);
    assert.deepEqual(offers(w, 0), []);
    const restored = JSON.parse(JSON.stringify(w));
    syncTopics(restored, ['indian_multiplication']);
    assert.deepEqual(visible(restored), [home, city]);
    assert.deepEqual(restored.tracks, w.tracks);
    assert.equal(offers(restored, 0)[0].lesson?.level, 2);
});

import { depart, position } from '../src/lib/express/journey';
import { structureName } from '../src/lib/express/network';

test('bridge and tunnel use matching terrain, charge once, route, lock and return to stock', () => {
    const w = createWorld('grade1', ['addition'], 41);
    const [home, town] = visible(w);
    const point = (n: number) => ({ x: home.x, y: home.y - n });
    const river = point(1),
        mountain = point(2);
    w.tiles[river.y][river.x] = 'river';
    w.tiles[mountain.y][mountain.x] = 'mountain';
    const bridge: Track = { ...straight, structure: 'bridge' };
    const tunnel: Track = { ...straight, structure: 'tunnel' };
    const place = (p: typeof river, track: Track) =>
        build(w, w.revision, { type: 'place', point: p, track }, 1);
    assert.ok(options(w, straight).some((p) => key(p) === key(river)));
    assert.throws(() => place(river, tunnel));
    assert.throws(() => place(river, { ...bridge, shape: 'bend' }));
    assert.throws(() => place(point(3), bridge));
    place(river, bridge);
    w.revision++;
    assert.equal(w.wallet.coins, 50);
    assert.throws(() => place(mountain, tunnel));
    assert.equal(w.wallet.stock.wood, 1);
    w.wallet.coins += 250;
    place(mountain, tunnel);
    w.revision++;
    assert.equal(w.wallet.coins, 0);
    build(w, w.revision, { type: 'remove', point: mountain }, 1);
    assert.equal(w.structures?.tunnel, 1);
    assert.equal(w.wallet.stock.wood, 0);
    assert.throws(() => place(mountain, tunnel), /kúp dielik/);
    w.wallet.stock.wood++;
    w.revision++;
    place(mountain, tunnel);
    assert.equal(w.structures?.tunnel, 0);
    w.wallet.stock.wood++;
    place(point(3), straight);
    assert.equal(routes(w).get(key(town))?.seconds, 5400);
    depart(w, town.id, 0, true);
    const saved = JSON.parse(JSON.stringify(w));
    assert.equal(position(saved.train.journey, 6000).engine.y, mountain.y);
    for (const p of [river, mountain])
        assert.throws(() => build(w, w.revision, { type: 'remove', point: p }, 6000), /vlak/);
    w.wallet.coins = rules.materials.fast.price - rules.materials.wood.price;
    for (const [material, label] of [
        ['iron', 'Kamenný most'],
        ['steel', 'Oceľový most'],
        ['modern', 'Viadukt'],
        ['fast', 'Viadukt'],
    ] as const) {
        w.revision++;
        build(w, w.revision, { type: 'upgrade', point: river, material }, 13000);
        assert.equal(structureName(w.tracks[key(river)]), label);
    }
    assert.equal(w.wallet.coins, 0);
    assert.equal(routes(w).get(key(town))?.seconds, 3630);
});

test('rocks require a real detour and cannot consume coins, rails, bridges or tunnels', () => {
    const w = createWorld('grade3', ['addition'], 42);
    const [home, town] = visible(w);
    const at = (dx: number, dy: number) => ({ x: home.x + dx, y: home.y + dy });
    Object.assign(town, at(0, 4));
    const rock = at(0, 2);
    assert.ok(w.rocks?.[key(rock)]);
    w.wallet.stock.wood = 5;
    const before = structuredClone(w);
    for (const structure of [undefined, 'bridge', 'tunnel'] as const) {
        const track = { ...straight, structure };
        assert.throws(() => build(w, w.revision, { type: 'place', point: rock, track }, 1), /Skalu/);
    }
    assert.match(placementError(w, at(0, 1), straight), /skaly/);
    assert.deepEqual(w, before);
    // Head east at the last free cell, then turn back towards the destination.
    for (const [dx, dy, rotation] of [[0, 1, 0], [1, 1, 2], [1, 2, -1], [1, 3, 3], [0, 3, 1]]) {
        const track: Track = rotation < 0 ? straight : { ...straight, shape: 'bend', rotation };
        build(w, w.revision, { type: 'place', point: at(dx, dy), track }, 2);
        w.revision++;
    }
    depart(w, town.id, 1000);
    const path = w.train.journey!.segments.map(s => s.cell);
    assert.equal(path.length, 5);
    assert.ok(!path.includes(key(rock)));
});

test('older maps gain rocks once without overwriting tracks or their approaches', () => {
    const w = createWorld('grade1', ['addition'], 14);
    delete w.rocks;
    const home = w.cities[0];
    const point = { x: home.x, y: home.y + 1 };
    build(w, w.revision, { type: 'place', point, track: straight }, 0);
    const before = structuredClone(w);
    assert.equal(addRocks(w), true);
    assert.ok(Object.keys(w.rocks ?? {}).length > 0);
    assert.ok(!w.rocks?.[key({ x: home.x, y: home.y + 2 })]);
    assert.deepEqual(w, { ...before, rocks: w.rocks });
    const saved = structuredClone(w);
    assert.equal(addRocks(w), false);
    assert.deepEqual(w, saved);
});
