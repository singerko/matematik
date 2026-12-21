import { hear } from '../src/components/express/sound';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, visible, key } from '../src/lib/express/world';
import { build, routes, type Track } from '../src/lib/express/network';
import { departures, depart, position, settle, onSegment } from '../src/lib/express/journey';

function line() {
    const w = createWorld('grade1', ['addition'], 4);
    const home = w.cities[0];
    w.wallet.stock.wood = 3;
    for (let i = 1; i <= 3; i++) {
        build(
            w,
            w.revision,
            {
                type: 'place',
                point: { x: home.x, y: home.y - i },
                track: { shape: 'straight', rotation: 0, material: 'wood' },
            },
            0
        );
        w.revision++;
    }
    return w;
}

test('departure requires a complete route, locks work, restores once and returns from the destination', () => {
    const empty = createWorld('grade1', ['addition'], 4);
    assert.throws(() => depart(empty, 'addition', 0));
    const w = line();
    const [home, city] = visible(w);
    const point = { x: home.x, y: home.y - 2 };
    w.tracks[key(point)].material = 'iron';
    assert.throws(() => depart(w, 'home', 0));
    depart(w, 'addition', 1000);
    const trip = w.train.journey!;
    assert.equal(trip.arrival, 4501000);
    assert.equal(position(trip, 0).progress, 0);
    assert.equal(position(trip, 1801000).index, 1);
    assert.throws(() => depart(w, 'addition', 1002));
    assert.throws(() => build(w, w.revision, { type: 'remove', point }, 5000));
    assert.throws(() => build(w, w.revision, { type: 'upgrade', point, material: 'steel' }, 5000));
    const saved = JSON.parse(JSON.stringify(w));
    const half = position(saved.train.journey, 2251000);
    assert.equal(half.engine.y, point.y);
    assert.equal(half.remaining, 2250000);
    assert.deepEqual(half.engine, position(trip, 2251000).engine);
    assert.ok(!settle(saved.train, trip.arrival - 1));
    assert.ok(settle(saved.train, trip.arrival));
    assert.equal(saved.train.station, city.id);
    assert.ok(!settle(saved.train, 0));
    assert.deepEqual(
        departures(saved).map((r) => r.city.id),
        ['home']
    );
    depart(saved, 'home', 5000000);
    assert.equal(saved.train.journey.from, city.id);
    assert.equal(position(saved.train.journey, 5000000).engine.y, city.y);
});

test('one short introductory trip uses the same path and cannot be replayed', () => {
    const w = line();
    depart(w, 'addition', 0, true);
    assert.equal(w.train.journey?.arrival, 12000);
    assert.equal(position(w.train.journey!, 6000).progress, 0.5);
    settle(w.train, 12000);
    assert.throws(() => depart(w, 'home', 13000, true));
    depart(w, 'home', 13000);
    assert.equal(w.train.journey!.arrival, 5413000);
});

test('speed limit changes optimal route, and carriages follow the radius of a bend in either direction', () => {
    const w = line();
    const [home, town] = visible(w);
    function add(y: number, shape: Track['shape'], rotation: number) {
        const p = { x: home.x + 1, y: home.y - y };
        w.tracks[key(p)] = { ...p, shape, rotation, material: 'fast' };
    }
    add(0, 'bend', 3);
    for (let n = 1; n < 4; n++) add(n, 'straight', 0);
    add(4, 'bend', 2);
    assert.equal(routes(w).get(key(town))?.seconds, 150);
    assert.equal(departures(w)[0].seconds, 1500);
    w.train.tilesPerHour = 2;
    assert.equal(departures(w)[0].seconds, 5400);
    w.train.tilesPerHour = 12;
    for (const to of ['addition', 'home'] as const) {
        depart(w, to, 0);
        const trip = w.train.journey!;
        const turn = trip.segments[0];
        const at = position(trip, 300000 * 0.85);
        for (const p of [at.engine, at.car(0.25)!]) {
            assert.ok(Math.abs(Math.hypot(p.x - turn.center!.x, p.y - turn.center!.y) - 0.5) < 1e-8);
        }
        for (const s of trip.segments) {
            const end = onSegment(s, s.length);
            assert.ok(Math.hypot(end.x - s.end.x, end.y - s.end.y) < 1e-8);
        }
        settle(w.train, trip.arrival);
    }
});

import { manageFleet, nextLevel } from '../src/lib/express/fleet';
import { accept, offers, sendMission, arrive } from '../src/lib/express/missions';
import { rules, type TrainType } from '../src/lib/express/config';
import { trains } from '../src/lib/express/world';

test('buy, upgrade and select engines without moving or reissuing earlier purchases', () => {
    const w = line();
    const buy = (model: TrainType) => manageFleet(w, w.revision, { type: 'purchase', model }, 0);
    assert.throws(() => buy('diesel'));
    assert.equal(trains(w).length, 1);
    w.wallet.coins = 200000;
    for (const model of Object.keys(rules.trains) as TrainType[]) {
        const before = w.wallet.coins;
        const id = buy(model);
        assert.equal(before - w.wallet.coins, rules.trains[model].price);
        assert.throws(() => buy(model));
        w.revision++;
        manageFleet(w, w.revision, { type: 'select', id }, 0);
        const t = w.train;
        assert.equal(t.station, 'home');
        assert.equal(t.type, model);
        const price = nextLevel(t)!.price;
        manageFleet(w, w.revision, { type: 'improve', id }, 0);
        assert.equal(t.capacity, rules.trains[model].cars + 1);
        assert.equal(t.tilesPerHour, rules.trains[model].speed + rules.trains[model].step);
        assert.equal(before - w.wallet.coins, rules.trains[model].price + price);
        assert.equal(departures(w)[0].seconds, 5400);
        w.revision++;
        manageFleet(w, w.revision, { type: 'improve', id }, 0);
        assert.equal(nextLevel(t), undefined);
        assert.throws(() => manageFleet(w, w.revision, { type: 'improve', id }, 0));
        w.revision++;
    }
    while (trains(w).length < rules.maxTrains) {
        buy('steam');
        w.revision++;
    }
    assert.equal(new Set(trains(w).map((t) => t.id)).size, rules.maxTrains);
    assert.throws(() => buy('steam'));
    assert.throws(() => manageFleet(w, w.revision - 1, { type: 'select', id: 'steam-1' }, 0));
});

test('two trains keep their own orders, travel times and shared locks across selection and reload', () => {
    const w = line();
    for (const tile of Object.values(w.tracks)) tile.material = 'fast';
    w.wallet.coins = rules.trains.bullet.price;
    const first = offers(w, 0)[0];
    accept(w, first.id, 0);
    w.introMissionUsed = true;
    sendMission(w, 0);
    const id = manageFleet(w, w.revision, { type: 'purchase', model: 'bullet' }, 1);
    w.revision++;
    manageFleet(w, w.revision, { type: 'select', id }, 1);
    assert.equal(w.mission, undefined);
    assert.throws(() => accept(w, first.id, 1));
    assert.throws(() => manageFleet(w, w.revision, { type: 'improve', id: 'steam-1' }, 1));
    assert.throws(() => build(w, w.revision, { type: 'remove', point: Object.values(w.tracks)[0] }, 1));
    const second = offers(w, 1)[0];
    accept(w, second.id, 1);
    sendMission(w, 1);
    assert.equal(w.train.journey!.arrival, 120001);
    const restored = structuredClone(w);
    manageFleet(restored, w.revision, { type: 'select', id: 'steam-1' }, 2);
    assert.equal(restored.train.journey!.arrival, 900000);
    assert.equal(restored.mission?.id, first.id);
    const slot = restored.others![0];
    assert.ok(settle(slot.train, 120001));
    arrive(slot);
    assert.equal(slot.mission?.phase, 'ready');
    assert.equal(slot.mission?.id, second.id);
    assert.equal(restored.mission?.phase, 'travelling');
    assert.equal(restored.train.station, 'home');
});

test('only a free engine at the same station can take over before dispatch', () => {
    const w = line();
    w.wallet.coins = rules.trains.diesel.price;
    const id = manageFleet(w, w.revision, { type: 'purchase', model: 'diesel' }, 0);
    w.revision++;
    const assign = () => manageFleet(w, w.revision, { type: 'assign', id }, 0);
    assert.throws(assign);
    const job = offers(w, 0)[0];
    accept(w, job.id, 0);
    const other = w.others![0];
    other.train.station = 'addition';
    assert.throws(assign);
    other.train.station = 'home';
    assign();
    assert.equal(w.train.id, id);
    assert.equal(w.mission?.id, job.id);
    assert.equal(other.mission, undefined);
    sendMission(w, 0);
    assert.throws(() => manageFleet(w, w.revision, { type: 'assign', id: 'steam-1' }, 0));
});

import { earnings, post } from '../src/lib/express/economy';
import { claim, submitMission } from '../src/lib/express/missions';
import type { TrainingResult } from '../src/lib/types';

test('saving for the first faster engine takes seven ordinary days including one three-task delivery daily', () => {
    const w = line();
    // line() lays three tiles. Account for the one missing from the starter pack.
    w.wallet.coins -= (3 - rules.initialWood) * rules.materials.wood.price;
    const daily: TrainingResult[] = Array.from({ length: 15 }, (_, i) => ({
        problem: { id: String(i), expression: '8 + 4', result: 12, steps: [], schoolTopic: 'addition' },
        correct: true,
        userAnswer: 12,
    }));
    const first = Math.min(
        ...Object.values(rules.trains)
            .filter((t) => t.speed > w.train.tilesPerHour)
            .map((t) => t.price)
    );
    assert.equal(first, rules.trains.diesel.price);
    for (let day = 1; day <= 7; day++) {
        const now = new Date(2026, 8, day, 9).getTime();
        const job = offers(w, now).find((o) => o.count === 3)!;
        post(w.wallet, {
            id: 'routine-' + day,
            time: now,
            label: 'Počítanie',
            amount: earnings(daily.slice(job.count)),
        });
        accept(w, job.id, now);
        sendMission(w, now);
        const arrival = w.train.journey!.arrival;
        settle(w.train, arrival);
        arrive(w);
        submitMission(w, w.mission!.attempt, 0, daily.slice(0, job.count), arrival);
        claim(w, arrival);
        assert.equal(w.wallet.coins >= first, day === 7);
        w.revision++;
    }
    manageFleet(w, w.revision, { type: 'purchase', model: 'diesel' }, 0);
    assert.equal(w.wallet.coins, 40);
});

test('only a visible train in transit sounds, with resonance on a bridge and silence in tunnels', () => {
    const w = line();
    depart(w, 'addition', 1000);
    const trip = w.train.journey!;
    const cam = { ...w.cities[0], zoom: 40 };
    const at = (now: number) => hear(w, new Map(), cam, 400, 400, false, now);
    assert.equal(at(999).departure, undefined);
    assert.equal(at(1000).bridge, false);
    const track = w.tracks[trip.segments[0].cell];
    track.structure = 'bridge';
    assert.equal(at(1000).bridge, true);
    track.structure = 'tunnel';
    assert.equal(at(1000).departure, undefined);
    assert.equal(at(trip.arrival - 1).departure, 1000);
    assert.equal(at(trip.arrival).departure, undefined);
    cam.x += 10;
    assert.equal(at(trip.arrival - 1).departure, undefined);
});

test('same steam engine completes the same regular route faster after one upgrade', () => {
    const w = line();
    const [home, town] = visible(w);
    const engine = w.train.id;
    function trip(to: typeof home.id, start: number) {
        depart(w, to, start);
        const journey = w.train.journey!;
        assert.equal(journey.trainId, engine);
        assert.equal(journey.intro, false);
        assert.equal(settle(w.train, journey.arrival), true);
        return journey;
    }
    const before = trip(town.id, 0);
    const back = trip('home', before.arrival);
    const point = { x: home.x, y: home.y - 2 };
    build(w, w.revision, { type: 'upgrade', point, material: 'iron' }, back.arrival);
    const after = trip(town.id, back.arrival);
    assert.deepEqual(after.segments.map(s => s.cell), before.segments.map(s => s.cell));
    assert.equal(before.arrival - before.departure, 90 * 60000);
    assert.equal(after.arrival - after.departure, 75 * 60000);
});
