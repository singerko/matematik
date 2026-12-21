import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    accept,
    arrive,
    cancel,
    claim,
    draftId,
    missionSettings,
    offers,
    sendMission,
    submitMission,
} from '../src/lib/express/missions';
import { createWorld, syncTopics } from '../src/lib/express/world';
import { depart, settle } from '../src/lib/express/journey';
import { build } from '../src/lib/express/network';
import { generateMixedSchoolSeries, generateProblem } from '../src/lib/generator';
import { createDefaultSchoolSettings } from '../src/lib/schoolRules';
import { DEFAULT_SETTINGS, type Profile, type SchoolTopic, type TrainingResult } from '../src/lib/types';

const night = new Date(2026, 1, 1, 23, 59, 57).getTime();
function profile(topic: SchoolTopic): Profile {
    return {
        id: 'p',
        name: 'Ela',
        mode: 'school',
        settings: DEFAULT_SETTINGS,
        schoolSettings: { ...createDefaultSchoolSettings('grade3'), enabledTopics: [topic, 'word_problem'] },
    };
}
function connected(topic: SchoolTopic) {
    const w = createWorld('grade3', [topic], 1);
    const home = w.cities[0];
    build(w, w.revision, { type: 'buy', material: 'wood' }, night);
    w.revision++;
    for (let d = 1; d <= 3; d++) {
        build(
            w,
            w.revision,
            {
                type: 'place',
                point: { x: home.x, y: home.y - d },
                track: { material: 'wood', rotation: 0, shape: 'straight' },
            },
            night
        );
        w.revision++;
    }
    return w;
}

test('offers require reachability and permission, persist across midnight, allow one bonus and return home', () => {
    const w = connected('multiplication');
    const p = profile('multiplication');
    const [order] = offers(w, night);
    assert.equal(order.count, 3);
    assert.throws(() => accept(w, order.id, night + 60000));
    accept(w, order.id, night);
    assert.throws(() => depart(w, order.to, night));
    assert.throws(() => missionSettings(p, w));
    sendMission(w, night);
    assert.equal(w.train.journey!.arrival, night + 12000);
    assert.throws(() => missionSettings(p, w));
    assert.throws(() => cancel(w));
    assert.throws(() => claim(w, night));
    const restored = structuredClone(w);
    settle(restored.train, night + 60000);
    arrive(restored);
    const config = missionSettings(p, restored);
    assert.deepEqual(config.schoolTopics, ['multiplication']);
    const results: TrainingResult[] = generateMixedSchoolSeries(config, 3).map((problem) => ({
        problem,
        userAnswer: problem.result,
        correct: true,
    }));
    const attempt = restored.mission!.attempt;
    const before = restored.wallet.coins;
    results[1].correct = false;
    submitMission(restored, attempt, 0, results, night + 60000);
    assert.equal(restored.cities[1].growth?.correct, 2);
    assert.equal(restored.cities[1].growth?.deliveries, 0);
    assert.equal(restored.mission!.retry?.length, 1);
    assert.throws(() => claim(restored, night + 60000));
    assert.throws(() => submitMission(restored, attempt, 0, results, night + 60000));
    submitMission(restored, attempt, 1, [{ ...results[1], correct: true }], night + 60001);
    assert.equal(restored.cities[1].growth?.correct, 3);
    assert.equal(restored.cities[1].growth?.deliveries, 1);
    const earned = restored.mission!.earned;
    claim(restored, night + 60002);
    assert.throws(() => claim(restored, night + 60003));
    assert.equal(restored.wallet.coins, before + earned + 150);
    const [back] = offers(restored, night + 60003);
    assert.equal(back.to, 'home');
    assert.equal(back.topic, 'multiplication');
    accept(restored, back.id, night + 60003);
    sendMission(restored, night + 60003);
    assert.equal(restored.train.journey!.intro, false);
});

test('disabling a topic prevents departure or exercises and permits cancellation at the station', () => {
    const w = connected('multiplication');
    const p = profile('multiplication');
    accept(w, offers(w, night)[0].id, night);
    syncTopics(w, []);
    assert.throws(() => sendMission(w, night));
    syncTopics(w, ['multiplication']);
    sendMission(w, night);
    syncTopics(w, []);
    settle(w.train, night + 13000);
    arrive(w);
    assert.throws(() => missionSettings(p, w));
    assert.throws(() => submitMission(w, w.mission!.attempt, 0, [], night));
    cancel(w);
    assert.equal(offers(w, night).length, 0);
    depart(w, 'home', night + 30000);
    assert.equal(w.train.journey!.to, 'home');
});

test('ordered tasks match the target including grids and words, separately from ordinary drafts', () => {
    for (const topic of ['indian_multiplication', 'word_problem'] as const) {
        const p = profile(topic);
        const w = connected(topic);
        w.train.hasTravelled = true;
        const [offer] = offers(w, night);
        accept(w, offer.id, night);
        sendMission(w, night);
        assert.equal(w.train.journey?.intro, true);
        settle(w.train, night + 12000);
        arrive(w);
        assert.notEqual(draftId(p.id, w, w.mission!), p.id);
        const config = missionSettings(p, w);
        assert.ok(generateMixedSchoolSeries(config, offer.count).every((t) => t.schoolTopic === topic));
        p.schoolSettings!.enabledTopics = [];
        assert.throws(() => missionSettings(p, w));
    }
});

test('custom profile restricts the order to one permitted operation', () => {
    const w = connected('multiplication');
    w.region = 'custom';
    const p: Profile = {
        id: 'a',
        name: 'Ela',
        mode: 'custom',
        settings: { ...DEFAULT_SETTINGS, allowedOperations: ['+', '*'] },
    };
    accept(w, offers(w, night)[0].id, night);
    sendMission(w, night);
    settle(w.train, night + 12000);
    arrive(w);
    assert.deepEqual(missionSettings(p, w).allowedOperations, ['*']);
    p.settings.allowedOperations = ['+'];
    assert.throws(() => missionSettings(p, w));
});

import { projectOffer, projectReady, changeProject, weekOf } from '../src/lib/express/projects';
import { stationStatus } from '../src/lib/express/growth';
import { manageFleet } from '../src/lib/express/fleet';

function solveStop(w: ReturnType<typeof connected>, time: number) {
    sendMission(w, time);
    const arrival = w.train.journey!.arrival;
    settle(w.train, arrival);
    arrive(w);
    const job = w.mission!;
    const tasks = Array.from({ length: job.count }, (_, i) => ({
        problem: { id: String(i), expression: '5 × 6', result: 30, steps: [], schoolTopic: job.topic },
        correct: true,
        userAnswer: 30,
    }));
    submitMission(w, job.attempt, job.round, tasks, arrival);
    return arrival;
}

test('weekly round trip lasts past Monday, isolates drafts and pays a single bonus', () => {
    const w = connected('multiplication');
    assert.notEqual(weekOf(night), weekOf(night + 60000));
    const tour = offers(w, night).find((o) => o.stops)!;
    assert.deepEqual(
        tour.stops?.map((s) => s.to),
        ['multiplication', 'home']
    );
    accept(w, tour.id, night);
    const first = draftId('child', w, w.mission!);
    const time = solveStop(w, night);
    const saved = structuredClone(w);
    assert.equal(saved.mission?.stage, 1);
    assert.notEqual(first, draftId('child', saved, saved.mission!));
    assert.throws(() => claim(saved, time));
    syncTopics(saved, []);
    assert.throws(() => sendMission(saved, time));
    syncTopics(saved, ['multiplication']);
    const end = solveStop(saved, time);
    const coins = saved.wallet.coins;
    claim(saved, end);
    assert.equal(saved.wallet.coins, coins + tour.bonus);
    assert.throws(() => claim(saved, end));
    assert.equal(saved.cities[1].growth?.deliveries, 2);
    assert.notEqual(offers(saved, end).find((o) => o.stops)?.id, tour.id);
});

function threeCities() {
    const w = connected('multiplication');
    syncTopics(w, ['multiplication', 'division', 'addition']);
    const [home, , left, right] = w.cities.filter((c) => c.revealed);
    for (const [city, sign] of [
        [left, -1],
        [right, 1],
    ] as const) {
        city.x = home.x + sign * 4;
        city.y = home.y;
        for (let i = 1; i <= 3; i++) {
            const x = home.x + i * sign;
            w.tiles[home.y][x] = 'grass';
            w.wallet.stock.wood++;
            build(
                w,
                w.revision,
                {
                    type: 'place',
                    point: { x, y: home.y },
                    track: { shape: 'straight', material: 'wood', rotation: 1 },
                },
                night
            );
        }
    }
    return w;
}

test('multi-city reservations follow a single train and are released on cancellation', () => {
    const w = threeCities();
    const [, , left, right] = w.cities.filter((c) => c.revealed);
    const now = night - 3600000;
    const tour = offers(w, now).find((o) => o.stops)!;
    assert.equal(tour.stops?.length, 3);
    accept(w, tour.id, now);
    assert.equal(stationStatus(w, right).reserved.length, 1);
    w.wallet.coins = 3000;
    const id = manageFleet(w, w.revision, { type: 'purchase', model: 'diesel' }, now);
    manageFleet(w, w.revision, { type: 'select', id }, now);
    assert.ok(!offers(w, now).some((o) => o.stops));
    manageFleet(w, w.revision, { type: 'select', id: 'steam-1' }, now);
    solveStop(w, now);
    assert.equal(w.mission?.topic, left.id);
    cancel(w);
    assert.equal(stationStatus(w, right).reserved.length, 0);
});

test('builder checks the actual connection and specific upgrade and pays once per week', () => {
    const w = createWorld('grade3', ['multiplication'], 1);
    const p = projectOffer(w, night)!;
    const start = { type: 'takeProject', id: p.id } as const;
    const receive = { type: 'claimProject', id: p.id } as const;
    changeProject(w, start, night);
    assert.throws(() => changeProject(w, receive, night));
    const home = w.cities[0];
    w.wallet.stock.wood = 3;
    for (let i = 1; i <= 3; i++)
        build(
            w,
            w.revision,
            {
                type: 'place',
                point: { x: home.x, y: home.y - i },
                track: { material: 'wood', shape: 'straight', rotation: 0 },
            },
            night
        );
    assert.ok(projectReady(w));
    syncTopics(w, []);
    assert.throws(() => changeProject(w, receive, night));
    syncTopics(w, ['multiplication']);
    changeProject(w, receive, night);
    assert.throws(() => changeProject(w, receive, night));
    assert.equal(projectOffer(w, night), undefined);
    const next = projectOffer(w, night + 60000)!;
    changeProject(w, { ...start, id: next.id }, night + 60000);
    const cell = next.upgrade!.cell;
    const other = Object.keys(w.tracks).find((k) => k !== cell)!;
    for (const k of [other, cell]) {
        build(w, w.revision, { type: 'upgrade', point: w.tracks[k], material: 'iron' }, night);
        w.revision++;
        assert.equal(projectReady(w), k === cell);
    }
    changeProject(w, { ...receive, id: next.id }, night + 60000);
    assert.equal(w.wallet.coins, 200 + p.bonus + next.bonus - 200);
});

test('railway story missions use the school generator only for permitted word problems', () => {
    for (const grade of ['grade1', 'grade2', 'grade3', 'grade4', 'grade5'] as const) {
        const p = profile('word_problem');
        p.schoolSettings = { ...createDefaultSchoolSettings(grade), enabledTopics: ['word_problem'] };
        const w = connected('word_problem');
        w.region = grade;
        const story = offers(w, night).find((o) => o.railway)!;
        accept(w, story.id, night);
        sendMission(w, night);
        settle(w.train, night + 20000);
        arrive(w);
        const config = missionSettings(p, w);
        const problems = generateMixedSchoolSeries(config, 20);
        for (const q of problems) {
            assert.equal(q.schoolTopic, 'word_problem');
            assert.match(q.expression, /vlak|vagón|stanici/i);
            assert.equal(q.steps.length, grade === 'grade4' || grade === 'grade5' ? 2 : 1);
            if (grade === 'grade1' || grade === 'grade2') assert.ok(q.result <= config.maxSumResult);
        }
        syncTopics(w, []);
        assert.throws(() => missionSettings(p, w));
    }
    assert.ok(!offers(connected('addition'), night).some((o) => o.railway));
});

test('recommendations prioritise repeated factors, respect school tables and leave longer orders mixed', () => {
    const w = threeCities();
    const p = profile('multiplication');
    p.schoolSettings!.enabledTopics = w.enabled;
    p.schoolSettings!.multiplicationTables = [4, 6, 7];
    p.progress = {
        topics: {},
        sessionsCompleted: 1,
        sessionHistory: [
            {
                id: 'series',
                completedAt: new Date(night).toISOString(),
                totalProblems: 2,
                correctProblems: 0,
                express: { region: 'grade3', coins: 0 },
                results: [4, 6].map((right) => ({
                    problem: {
                        schoolTopic: 'multiplication',
                        id: String(right),
                        expression: '7 * ' + right,
                        result: 7 * right,
                        steps: [],
                        metadata: { type: 'multiplication', left: 7, right },
                    },
                    correct: false,
                    userAnswer: 0,
                })),
            },
        ],
    };
    const [order, long] = offers(w, night, p);
    assert.equal(order.topic, 'multiplication');
    assert.equal(order.tip?.table, 7);
    assert.match(order.tip!.reason, /číslom 7/);
    assert.equal(long.tip, undefined);
    assert.equal(long.topic, 'multiplication');
    assert.equal(order.bonus, 150);
    assert.equal(offers(w, night, p).find((o) => o.stops)?.topic, order.topic);
    const copy = structuredClone(p);
    copy.schoolSettings!.multiplicationTables = [4, 6];
    assert.equal(offers(w, night, copy)[0].tip?.table, undefined);
    copy.progress!.sessionHistory![0].express!.region = 'grade4';
    assert.deepEqual(offers(w, night, copy), offers(w, night, profile('multiplication')));
    accept(w, order.id, night, p);
    sendMission(w, night);
    settle(w.train, night + 60000);
    arrive(w);
    const settings = missionSettings(p, w);
    assert.deepEqual(settings.allowedMultiplicationTables, [7]);
    for (const problem of generateMixedSchoolSeries(settings, 3)) {
        const m = problem.metadata;
        assert.ok(
            (m?.type === 'multiplication' && [m.left, m.right].includes(7)) ||
                (m?.type === 'missing_multiplication' && [m.known, problem.result].includes(7))
        );
    }
    assert.throws(() => missionSettings(copy, w));
});

test('stable daily ties, new lessons and spaced review only rank available towns', () => {
    const w = threeCities();
    const p = profile('multiplication');
    p.schoolSettings!.enabledTopics = w.enabled;
    const initial = offers(w, night, p);
    assert.deepEqual(initial, offers(structuredClone(w), night - 1000, p));
    const city = w.cities.find((c) => c.id === 'division')!;
    city.revealedAt = night;
    assert.equal(offers(w, night, p)[0].topic, 'division');
    for (const c of w.cities) c.growth = { correct: 1, days: ['2026-2-1'], examples: [], deliveries: 0 };
    city.growth!.days = ['2026-1-31'];
    assert.equal(offers(w, night, p)[0].topic, 'division');
    assert.equal(offers(w, night, p)[0].bonus, 150);
    city.growth!.days = ['2026-1-25'];
    assert.equal(offers(w, night, p)[0].bonus, 175);
    syncTopics(w, ['multiplication', 'addition']);
    assert.ok(offers(w, night, p).every((o) => o.topic !== 'division'));
});

test('week-long break gives a single short order bonus that survives reload', () => {
    const w = connected('division');
    const p = profile('division');
    w.cities[1].growth = { correct: 3, days: ['2026-1-25'], examples: [], deliveries: 1 };
    const [order, long] = offers(w, night, p);
    assert.equal(order.bonus, 175);
    assert.equal(long.bonus, 250);
    accept(w, order.id, night, p);
    const other = structuredClone(w);
    other.others = [{ train: w.train, mission: w.mission }];
    other.train.id = 'diesel-1';
    delete other.mission;
    assert.equal(offers(other, night + 60000, p)[0].bonus, 150);
    sendMission(w, night);
    const restored = structuredClone(w);
    settle(restored.train, night + 60000);
    arrive(restored);
    const results = generateMixedSchoolSeries(missionSettings(p, restored), 3).map((problem) => ({
        problem,
        correct: true,
        userAnswer: problem.result,
    }));
    submitMission(restored, restored.mission!.attempt, 0, results, night + 60000);
    const before = restored.wallet.coins;
    claim(restored, night + 60000);
    assert.equal(restored.wallet.coins - before, 175);
    assert.throws(() => claim(restored, night + 60000));
    assert.equal(offers(restored, night + 60000, p)[0].bonus, 150);
});

test('parent pace changes only new exercise payouts and preserves the agreed mission bonus', () => {
    const w = connected('multiplication');
    const order = offers(w, night)[0];
    accept(w, order.id, night);
    sendMission(w, night);
    const results: TrainingResult[] = Array.from({ length: order.count }, (_, i) => ({
        problem: { id: String(i), expression: '3 × 2', result: 6, steps: [] },
        correct: true, userAnswer: 6,
    }));
    for (const [pace, amount] of [['calm', 6], ['standard', 8], ['fast', 12]] as const) {
        const saved = structuredClone(w);
        const before = saved.wallet.coins;
        const now = saved.train.journey!.arrival;
        settle(saved.train, now);
        arrive(saved);
        submitMission(saved, saved.mission!.attempt, 0, results, now, pace);
        assert.equal(saved.wallet.coins, before + amount * results.length);
        claim(saved, now);
        assert.equal(saved.wallet.coins, before + amount * results.length + order.bonus);
        assert.throws(() => claim(saved, now));
    }
});

import { changeEvent, expeditionReady, featured, milestones } from '../src/lib/express/events';
import { grow } from '../src/lib/express/growth';

test('June expedition spans enabled towns, survives breaks and freezes its diploma on first payment', () => {
    const w = threeCities();
    const start = { type: 'startExpedition' } as const;
    const reward = { type: 'award', event: 'june' } as const;
    changeEvent(w, start, night, 'Ela');
    assert.throws(() => changeEvent(w, start, night, 'Ela'));
    accept(w, offers(w, night).find(o => o.stops)!.id, night);
    const arrival = solveStop(w, night);
    const saved = structuredClone(w);
    const topics = [...saved.enabled];
    syncTopics(saved, []);
    assert.throws(() => sendMission(saved, arrival));
    assert.equal(saved.festival!.expedition!.stages, 1);
    assert.throws(() => changeEvent(saved, reward, arrival, 'Ela'));
    syncTopics(saved, topics);
    const end = solveStop(saved, solveStop(saved, arrival + 365 * 86400000));
    assert.equal(expeditionReady(saved), true);
    syncTopics(saved, [...topics, 'subtraction']);
    assert.equal(expeditionReady(saved), false);
    syncTopics(saved, []);
    assert.equal(expeditionReady(saved), false);
    syncTopics(saved, topics);
    const balance = saved.wallet.coins;
    changeEvent(saved, reward, end, 'Ela');
    assert.equal(saved.wallet.coins, balance + 500);
    syncTopics(saved, []);
    const diploma = saved.festival!.expedition!.diploma!;
    assert.equal(diploma.name, 'Ela');
    assert.deepEqual(new Set(diploma.topics), new Set(topics));
    assert.equal(diploma.stages, 3);
    assert.throws(() => changeEvent(saved, reward, end + 1, 'Adam'));
    assert.equal(saved.wallet.coins, balance + 500);
});

test('seasonal milestones are optional, local to a world and never change engine performance', () => {
    const w = connected('multiplication');
    assert.equal(featured(new Date(2026, 11, 1).getTime()), 'christmas');
    assert.equal(featured(new Date(2027, 5, 1).getTime()), 'june');
    const paint = { type: 'paint', train: w.train.id, event: 'winter' } as const;
    assert.throws(() => changeEvent(w, paint, night, 'Ela'));
    for (let day = 0; day < 3; day++) {
        grow(w, Array.from({length: 10}, (_, i) => ({
            topic: 'multiplication' as const, example: i + ' × 4',
        })), night + day * 7 * 86400000);
    }
    assert.deepEqual(milestones(w), { autumn: 30, christmas: 0, winter: 3, easter: 10, spring: 1, june: 0 });
    const award = { type: 'award', event: 'winter' } as const;
    changeEvent(w, award, night + 200 * 86400000, 'Ela');
    const before = structuredClone(w.train);
    changeEvent(w, paint, night + 200 * 86400000, 'Ela');
    assert.deepEqual(w.train, { ...before, theme: 'winter' });
    assert.throws(() => changeEvent(w, award, night, 'Ela'));
    assert.equal(connected('multiplication').festival, undefined);
});

test('a failed attempt does not stamp an expedition until the last correction', () => {
    const w = connected('multiplication');
    changeEvent(w, {type: 'startExpedition'}, night, 'Ela');
    const order = offers(w, night)[0];
    accept(w, order.id, night);
    sendMission(w, night);
    const now = w.train.journey!.arrival;
    settle(w.train, now);
    arrive(w);
    const job = w.mission!;
    const tasks = Array.from({ length: order.count }, (_, i) => ({
        problem: { id: String(i), expression: '5 × 6', result: 30, steps: [], schoolTopic: job.topic },
        correct: i !== 0, userAnswer: i === 0 ? 20 : 30,
    }));
    submitMission(w, job.attempt, 0, tasks, now);
    assert.equal(milestones(w).june, 0);
    submitMission(w, job.attempt, 1, [{...tasks[0], correct: true, userAnswer: 30}], now);
    assert.equal(milestones(w).june, 1);
    assert.deepEqual(w.festival?.expedition?.visited, ['multiplication']);
});

test('the June trophy engine has its own berth even in a full depot and can take a real order', () => {
    const w = connected('multiplication');
    w.wallet.coins = 100000;
    while (!stationStatus(w, w.cities[0]).full) {
        manageFleet(w, w.revision, { type: 'purchase', model: 'steam' }, night);
        w.revision++;
    }
    const before = stationStatus(w, w.cities[0]).capacity;
    w.festival = { awards: {}, expedition: { started: night, visited: ['multiplication'], stages: 3 } };
    changeEvent(w, { type: 'award', event: 'june' }, night, 'Ela');
    const status = stationStatus(w, w.cities[0]);
    assert.equal(status.capacity, before + 1);
    assert.equal(status.used, status.capacity);
    assert.throws(() => manageFleet(w, w.revision, { type: 'purchase', model: 'diesel' }, night));
    manageFleet(w, w.revision, { type: 'select', id: 'festival-june' }, night);
    assert.equal(w.train.name, 'Korunka');
    assert.equal(w.train.theme, 'june');
    accept(w, offers(w, night)[0].id, night);
    solveStop(w, night);
    assert.equal(w.mission?.phase, 'completed');
    assert.equal(w.festival.expedition?.diploma?.stages, 3);
});

test('repeated wrong answers preserve the entire railway and the agreed reward across holidays', () => {
    const w = connected('multiplication');
    grow(w, [{ topic: 'multiplication', example: '3×4' }], night);
    changeEvent(w, { type: 'startExpedition' }, night, 'Ela');
    const order = offers(w, night)[0];
    accept(w, order.id, night);
    sendMission(w, night);
    const arrival = w.train.journey!.arrival;
    settle(w.train, arrival);
    arrive(w);
    const { attempt } = w.mission!;
    const wrong = Array.from({ length: order.count }, (_, i) => ({
        problem: { id: String(i), expression: '5 × 6', result: 30, steps: [], schoolTopic: order.topic },
        correct: false,
        userAnswer: 20,
    }));
    const saved = structuredClone(w);
    // Only the original answers enter the first-attempt accuracy window.
    saved.cities[1].mastery = { level: 1, step: 0, attempts: wrong.length, correct: 0 };
    const later = arrival + 180 * 86400000;
    for (const [round, time] of [arrival, later].entries()) {
        submitMission(w, attempt, round, wrong, time);
        assert.equal(w.report?.coins, 0);
        assert.deepEqual(w.mission, {
            ...saved.mission,
            round: round + 1,
            retry: wrong.map(r => r.problem),
        });
        assert.deepEqual({ ...w, mission: undefined, report: undefined },
            { ...saved, mission: undefined, report: undefined });
    }
    const corrected = wrong.map(r => ({ ...r, correct: true, userAnswer: 30 }));
    submitMission(w, attempt, 2, corrected, later);
    const balance = w.wallet.coins;
    assert.ok(balance > saved.wallet.coins);
    claim(w, later + 90 * 86400000);
    assert.equal(w.wallet.coins, balance + order.bonus);
    assert.throws(() => claim(w, later + 91 * 86400000));
    assert.deepEqual(w.wallet.history.slice(-2).map(e => e.label), ['Príklady zo zákazky', 'Splnená zákazka']);
});

import { assess, lesson } from '../src/lib/express/mastery';

test('town levels require independent work and rewards taper only after sustained mastery', () => {
    const w = threeCities();
    const town = w.cities.find(c => c.id === 'multiplication')!;
    const original = lesson(town);
    assess(town, original, 20, 15);
    assert.deepEqual(lesson(town), original);
    for (const level of [2, 3, 4]) {
        assess(town, lesson(town), 20, 16);
        assert.deepEqual(lesson(town), { level, percent: 100 });
    }
    assess(town, original, 30, 30);
    assert.equal(town.mastery?.attempts, 0);
    assess(town, lesson(town), 30, 26);
    assert.equal(lesson(town).percent, 100);
    for (const percent of [75, 50, 25, 10, 10]) {
        assess(town, lesson(town), 30, 27);
        assert.equal(lesson(town).percent, percent);
    }
    const available = offers(w, night);
    assert.notEqual(available[0].topic, 'multiplication');
    assert.equal(available[0].bonus, 150);
    assert.equal(available.find(o => o.topic === 'multiplication' && !o.stops)?.bonus, 15);
    syncTopics(w, ['addition']);
    syncTopics(w, ['addition', 'multiplication']);
    assert.equal(lesson(structuredClone(w).cities.find(c => c.id === 'multiplication')!).percent, 10);
});

test('accepted terms survive a level change and returns use the same town rate', () => {
    const w = connected('multiplication');
    const town = w.cities[1];
    town.mastery = { level: 4, step: 0, attempts: 27, correct: 24 };
    accept(w, offers(w, night)[0].id, night);
    const end = solveStop(w, night);
    assert.equal(w.report?.coins, 24);
    assert.equal(w.mission?.bonus, 150);
    claim(w, end);
    const back = offers(w, end)[0];
    assert.equal(back.to, 'home');
    assert.equal(back.lesson?.percent, 75);
    assert.equal(back.bonus, 113);
    assert.equal(offers(w, end).find(o => o.stops)?.bonus, 326);
    accept(w, back.id, end);
    assess(town, lesson(town), 30, 30);
    solveStop(w, end);
    assert.equal(w.report?.coins, 18);
    assert.equal(w.mission?.bonus, 113);
    assert.equal(town.mastery.attempts, 0);
});

test('hinted or corrected answers cannot unlock a level and parental bounds still apply', () => {
    const w = connected('addition');
    const p = profile('addition');
    const town = w.cities[1];
    town.mastery = { level: 1, step: 0, attempts: 17, correct: 14 };
    accept(w, offers(w, night)[0].id, night);
    sendMission(w, night);
    settle(w.train, night + 60000);
    arrive(w);
    const job = w.mission!;
    const settings = missionSettings(p, w);
    assert.equal(settings.maxSumResult, 40);
    const tasks = generateMixedSchoolSeries(settings, 3);
    assert.ok(tasks.every(t => t.result <= 40));
    submitMission(w, job.attempt, 0, tasks.map((problem, i) => ({
        problem, correct: true, userAnswer: problem.result,
        mistakes: Number(i === 0), support: i === 1 ? 'hint' : 'independent',
    })), night + 60000);
    assert.equal(lesson(town).level, 1);
    assert.equal(town.mastery.attempts, 0);
});

test('wide addition ranges expand gradually, always capped by school settings', () => {
    const w = connected('addition');
    const p = profile('addition');
    w.region = 'grade4';
    p.schoolSettings = { ...createDefaultSchoolSettings('grade4'), enabledTopics: ['addition'] };
    accept(w, offers(w, night)[0].id, night);
    sendMission(w, night);
    settle(w.train, night + 60000);
    arrive(w);
    for (const [i, cap] of [50, 70, 150, 999].entries()) {
        w.mission!.lesson = { level: i + 1, percent: 100 };
        const settings = missionSettings(p, w);
        assert.equal(settings.maxSumResult, cap);
        assert.equal(settings.expressLevel, i + 1);
        assert.ok(generateMixedSchoolSeries(settings, 5).every(t => t.result <= cap));
    }
    p.schoolSettings.maxValue = 80;
    assert.equal(missionSettings(p, w).maxSumResult, 80);
});

test('custom two-number orders grow from sums up to 20 to the full family limit', () => {
    const w = connected('addition');
    w.region = 'custom';
    const p: Profile = {
        id: 'a',
        name: 'Ela',
        mode: 'custom',
        settings: { ...DEFAULT_SETTINGS, allowedOperations: ['+'], maxSumResult: 500 },
    };
    accept(w, offers(w, night)[0].id, night);
    sendMission(w, night);
    settle(w.train, night + 12000);
    arrive(w);
    for (const [i, cap] of [20, 60, 150, 500].entries()) {
        w.mission!.lesson = { level: i + 1, percent: 100 };
        const settings = missionSettings(p, w);
        assert.equal(settings.maxSumResult, cap);
        assert.ok(generateProblem(settings).result <= cap);
        assert.equal(p.settings.maxSumResult, 500);
    }
});
