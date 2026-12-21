import { sleighPose } from '../src/components/express/christmas';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, key, visible } from '../src/lib/express/world';
import {
    bankCorner,
    planScenery,
    viewAt,
    wildlifePose,
    type Wildlife,
} from '../src/components/express/scenery';

test('local dates change the palette, with optional night and manual overrides', () => {
    const date = (month: number, hour: number) => new Date(2026, month - 1, 15, hour).getTime();
    const auto = { season: 'auto', light: 'auto' } as const;
    for (const [month, season] of [
        [1, 'winter'],
        [3, 'spring'],
        [6, 'summer'],
        [9, 'autumn'],
        [12, 'winter'],
    ] as const) {
        assert.deepEqual(viewAt(date(month, 23)), { season, night: false });
        for (const hour of [6, 7, 19, 20])
            assert.deepEqual(viewAt(date(month, hour), auto), { season, night: hour < 7 || hour >= 20 });
    }
    assert.deepEqual(viewAt(date(12, 12), { season: 'summer', light: 'night' }), {
        season: 'summer',
        night: true,
    });
});

test('scenery respects banks, terrain, buildings and rail construction without moving distant animals', () => {
    for (let seed = 0; seed < 32; seed++) {
        const w = createWorld('grade1', ['addition'], seed);
        const snapshot = structuredClone(w);
        const plan = planScenery(w);
        assert.deepEqual(w, snapshot);
        assert.deepEqual(planScenery(w), plan);
        for (const city of visible(w)) assert.equal(plan.has(key(city)), false);
        for (const [cell, feature] of plan) {
            const [x, y] = cell.split(',').map(Number);
            const terrain = w.tiles[y][x];
            if (feature === 'falls') assert.equal(terrain, 'river');
            else if (feature === 'fish' || feature === 'duck')
                assert.ok(terrain === 'lake' || terrain === 'river');
            else {
                assert.equal(bankCorner(w, x, y), false);
                assert.equal(terrain, feature === 'deer' ? 'forest' : 'grass');
            }
        }
        const cell = [...plan].find(([, feature]) => feature === 'horse')![0];
        const [x, y] = cell.split(',').map(Number);
        w.tracks[cell] = { x, y, material: 'wood', shape: 'straight', rotation: 0 };
        plan.delete(cell);
        assert.deepEqual(planScenery(w), plan);
    }
});

test('animal paths stay within a single cell, swimmers within the water and deer in the clearing', () => {
    const animals: Wildlife[] = [
        'horse',
        'cow',
        'sheep',
        'deer',
        'rabbit',
        'duck',
        'fish',
        'butterfly',
        'bird',
    ];
    for (const animal of animals) {
        const first = wildlifePose(animal, 0);
        assert.notDeepEqual(first, wildlifePose(animal, 1));
        for (let i = 0; i < 600; i++) {
            const { x, y } = wildlifePose(animal, i / 10);
            assert.ok(Math.abs(x) < 18 && Math.abs(y) < 18);
            if (animal === 'duck' || animal === 'fish') assert.ok(Math.hypot(x, y) <= 10.01);
            if (animal === 'deer') assert.ok(y >= 15);
        }
    }
});

test('a growing town gains a mill, a park and streets only on unused ground', () => {
    const w = createWorld('grade3', ['addition'], 41);
    const town = w.cities[1];
    const count = () => [...planScenery(w).values()].filter((k) => ['mill', 'park', 'street'].includes(k));
    assert.deepEqual(count(), []);
    town.growth = { correct: 200, days: ['1'], examples: [], deliveries: 0 };
    assert.deepEqual(count(), ['mill']);
    town.growth.days = ['1', '2', '3'];
    assert.deepEqual(count(), ['mill', 'park']);
    town.growth.days = Array.from({ length: 14 }, (_, i) => String(i));
    assert.deepEqual(count(), ['mill', 'park', 'street', 'street']);
});

test('Christmas follows local midnight every year, independent of the selected season', () => {
    for (const year of [2026, 2027, 2028]) {
        const at = (day: number) => new Date(year, 11, day).getTime();
        const holiday = (time: number) => viewAt(time, { season: 'summer', light: 'night' }).christmas;
        assert.equal(holiday(at(21) - 1), undefined);
        assert.equal(holiday(at(21)), 'trees');
        assert.equal(holiday(at(24) - 1), 'trees');
        assert.equal(holiday(at(24)), 'eve');
        assert.equal(holiday(at(25) - 1), 'eve');
        assert.equal(holiday(at(25)), 'trees');
        assert.equal(holiday(at(28) - 1), 'trees');
        assert.equal(holiday(at(28)), undefined);
        assert.equal(holiday(new Date(year, 10, 24).getTime()), undefined);
    }
});

test('sleigh rests in view and turns beyond the map edges', () => {
    for (const width of [320, 740, 1280]) {
        const pose = (t: number) => sleighPose(t, width, 240);
        assert.equal(pose(0).x, width / 2);
        assert.ok(pose(1).x > pose(0).x && pose(1).y !== pose(0).y);
        let turns = 0;
        for (let t = 1; t <= 60; t++) {
            if (pose(t).direction === pose(t - 1).direction) continue;
            assert.ok(pose(t).x < 0 || pose(t).x > width);
            turns++;
        }
        assert.ok(turns >= 2);
    }
});

import { adaptiveQuality, nextFrame, qualities, qualityChoice } from '../src/components/express/quality';

test('map quality validates storage and steps down only on sustained slow rendering', () => {
    for (const value of [undefined, null, 'ultra', 'constructor', 1]) assert.equal(qualityChoice(value), 'auto');
    for (const value of Object.keys(qualities)) assert.equal(qualityChoice(value), value);
    assert.equal(adaptiveQuality('high', 48), 'high');
    assert.equal(adaptiveQuality('high', 31), 'medium');
    assert.equal(adaptiveQuality('medium', 30), 'medium');
    assert.equal(adaptiveQuality('medium', 24), 'low');
    assert.equal(adaptiveQuality('low', 12), 'low');
});

test('frame deadlines preserve target rates on 60, 90, 120 and 144 Hz displays without catch-up bursts', () => {
    for (const hz of [60, 90, 120, 144]) {
        for (const { fps } of Object.values(qualities)) {
            let count = 0, deadline = -Infinity;
            for (let i = 0; i < hz * 5; i++) {
                const time = i * 1000 / hz;
                if (time < deadline - 1) continue;
                count++;
                deadline = nextFrame(deadline, time, fps);
            }
            assert.equal(count, 5 * fps);
            assert.equal(nextFrame(deadline, 10000, fps), 10000 + 1000 / fps);
        }
    }
});
