import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, syncTopics, steamTrain } from '../src/lib/express/world';
import { development, grow, learning, restoreGrowth, stationStatus } from '../src/lib/express/growth';
import { accept, cancel, offers, sendMission } from '../src/lib/express/missions';
import { build } from '../src/lib/express/network';
import { depart, departures, settle } from '../src/lib/express/journey';
import { manageFleet } from '../src/lib/express/fleet';
import { DEFAULT_SETTINGS, type Profile, type TrainingResult } from '../src/lib/types';

const day = (n: number) => new Date(2026, 1, n, 12).getTime();
const tasks = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ topic: 'addition' as const, example: i + '+4' }));
const sample: TrainingResult = {
    problem: { id: '1', expression: '8 + 4', result: 12, steps: [] },
    correct: true,
    userAnswer: 12,
};

test('a topic rewards variety, deliveries and distinct days, never decays or spills into another town', () => {
    const w = createWorld('grade1', ['addition', 'subtraction'], 1);
    const [, city, other] = w.cities;
    assert.equal(development(city).level, 1);
    grow(w, learning([sample, sample, { ...sample, correct: false }]), day(1));
    assert.equal(development(city).points, 3);
    grow(w, tasks(4), day(1), 'addition');
    assert.equal(development(city).points, 16);
    assert.equal(development(city).level, 2);
    grow(w, tasks(200), day(1));
    assert.equal(city.growth?.examples.length, 30);
    assert.equal(development(city).level, 2);
    for (let i = 2; i <= 14; i++) {
        grow(w, tasks(1), day(i));
        assert.equal(development(city).level, i === 14 ? 5 : i >= 7 ? 4 : i >= 3 ? 3 : 2);
    }
    assert.equal(development(city).capacity, 10);
    assert.equal(other.growth, undefined);
    assert.deepEqual(w.growthNews, ['addition']);
    syncTopics(w, []);
    city.name = 'Údolie';
    const saved = structuredClone(w);
    syncTopics(saved, ['addition']);
    grow(saved, [], day(365));
    assert.deepEqual(saved.cities[1], city);
});

test('school topic wins over operators, custom tasks count each operation only once', () => {
    const mixed = { ...sample, problem: { ...sample.problem, expression: '3 × 5 − 3 × 2' } };
    assert.deepEqual(
        learning([mixed]).map((x) => x.topic),
        ['multiplication', 'subtraction']
    );
    assert.deepEqual(
        learning([{ ...mixed, problem: { ...mixed.problem, schoolTopic: 'word_problem' } }]).map(
            (x) => x.topic
        ),
        ['word_problem']
    );
    assert.equal(learning([{ ...sample, problem: { ...sample.problem, isAdaptiveFollowUp: true } }]).length, 0);
});

test('accepted orders and arriving trains book platforms and releasing one reopens the route', () => {
    const w = createWorld('grade1', ['addition'], 1);
    const [home, city] = w.cities;
    w.wallet.stock.wood = 3;
    for (let n = 1; n < 4; n++)
        build(
            w,
            w.revision,
            {
                type: 'place',
                point: { x: home.x, y: home.y - n },
                track: { shape: 'straight', material: 'wood', rotation: 0 },
            },
            0
        );
    w.others = [
        { train: { ...steamTrain(), station: 'addition', id: 'parked' } },
        { train: { ...steamTrain(), id: 'spare' } },
    ];
    const choose = (id: string) => manageFleet(w, w.revision, { type: 'select', id }, 0);
    accept(w, offers(w, 0)[0].id, 0);
    assert.equal(stationStatus(w, city).used, 2);
    choose('spare');
    assert.deepEqual(offers(w, 0), []);
    assert.throws(() => depart(w, city.id, 0));
    choose('steam-1');
    cancel(w);
    assert.equal(stationStatus(w, city).used, 1);
    accept(w, offers(w, 0)[0].id, 0);
    sendMission(w, 0);
    choose('spare');
    assert.equal(departures(w).length, 0);
    settle(w.others!.find((s) => s.train.id === 'steam-1')!.train, 12000);
    assert.equal(stationStatus(w, city).parked.length, 2);
    grow(w, tasks(5), day(1));
    assert.equal(departures(w).length, 1);
    depart(w, city.id, 13000);
    assert.equal(stationStatus(w, city).used, 3);
});

test('older paid sessions and completed orders migrate once without changing the wallet', () => {
    const w = createWorld('custom', ['addition'], 3);
    delete w.growthReady;
    w.wallet.history.push(
        { id: 'practice-paid', time: day(1), amount: 8, label: '' },
        { id: 'order-2026-2-2/home/addition/3', time: day(2), amount: 150, label: '' }
    );
    const wallet = structuredClone(w.wallet);
    const profile: Profile = {
        id: 'a',
        name: 'Ela',
        settings: DEFAULT_SETTINGS,
        progress: {
            topics: {},
            errorDiagnoses: {},
            sessionsCompleted: 2,
            sessionHistory: ['paid', 'pending'].map((id) => ({
                id,
                express: { region: 'custom', coins: 8 },
                completedAt: '',
                totalProblems: 1,
                correctProblems: 1,
                results: [sample],
            })),
        },
    };
    restoreGrowth(w, profile);
    restoreGrowth(w, profile);
    assert.equal(w.cities[1].growth?.correct, 1);
    assert.equal(w.cities[1].growth?.deliveries, 1);
    assert.deepEqual(w.wallet, wallet);
});
