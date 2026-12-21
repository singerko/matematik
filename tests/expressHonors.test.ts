import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeEvent } from '../src/lib/express/events';
import { correctCount, grow, learning } from '../src/lib/express/growth';
import { diplomaMap, honors } from '../src/lib/express/honors';
import { build } from '../src/lib/express/network';
import { createWorld, key, syncTopics } from '../src/lib/express/world';
import type { TrainingResult } from '../src/lib/types';

function line() {
    const w = createWorld('grade1', ['addition'], 42);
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
            1
        );
    return w;
}

test('honors keep completed work but report connectivity and quality of the current network', () => {
    const w = line();
    const point = { x: w.cities[0].x, y: w.cities[0].y - 2 };
    build(w, w.revision, { type: 'upgrade', material: 'iron', point }, 2);
    w.wallet.history.push(
        { id: 'order-week-1', amount: 400, label: 'Výprava', time: 3 },
        { id: 'project-1', amount: 50, label: 'Stavba', time: 4 },
        { id: 'fleet-10', amount: -50, label: 'Vylepšenie · Vlak', time: 5 }
    );
    syncTopics(w, []);
    const stats = honors(w);
    assert.equal(stats.connected, 1);
    assert.equal(stats.towns.length, 1);
    assert.equal(stats.length, 3);
    assert.equal(stats.upgraded, 1);
    assert.equal(stats.upgrades, 1);
    assert.equal(stats.orders, 2);
    build(w, w.revision, { type: 'remove', point }, 6);
    assert.equal(honors(w).connected, 0);
    assert.equal(honors(w).upgraded, 0);
    assert.equal(honors(w).upgrades, 1);
});

test('the diploma map preserves names, decoration, trains and track after further play', () => {
    const w = line();
    w.festival = {
        awards: { autumn: 2 },
        decoration: 'autumn',
        expedition: { started: 1, visited: ['addition'], stages: 3 },
    };
    changeEvent(w, { type: 'award', event: 'june' }, 9, 'Ela');
    const old = w.cities[1].name;
    const point = { x: w.cities[0].x, y: w.cities[0].y - 2 };
    build(w, w.revision, { type: 'remove', point }, 10);
    w.train.name = 'Nové meno';
    w.cities[1].name = 'Iné mesto';
    delete w.festival.decoration;
    const saved = structuredClone(w);
    const archive = diplomaMap(saved)!;
    assert.equal(archive.cities[1].name, old);
    assert.equal(archive.festival?.decoration, 'autumn');
    assert.equal(archive.train.name, 'Iskrička');
    assert.equal(archive.others?.[0].train.name, 'Korunka');
    assert.equal(archive.tracks[key(point)].material, 'wood');
    assert.equal(honors(saved).finished, true);
    assert.deepEqual(
        honors(saved).awards.map((a) => a.id),
        ['june', 'autumn']
    );
    assert.deepEqual(saved, w);
    delete saved.festival!.expedition!.map;
    assert.equal(diplomaMap(saved), undefined);
    assert.equal(honors(saved).finished, true);
});

test('the long-term count includes repeated exercises once each, with no double credit for operations or hints', () => {
    const w = createWorld('custom', ['multiplication', 'addition'], 2);
    const task: TrainingResult = {
        problem: { id: 'a', expression: '2 × 3 + 4', result: 10, steps: [] },
        userAnswer: 10,
        correct: true,
    };
    const results = [
        task,
        task,
        { ...task, correct: false },
        { ...task, problem: { ...task.problem, isAdaptiveFollowUp: true } },
    ];
    for (let i = 0; i < 12; i++) grow(w, learning(results), i, undefined, correctCount(results));
    assert.deepEqual(honors(w).correct, { count: 24, partial: false });
    delete w.successes;
    assert.deepEqual(honors(w).correct, { count: 24, partial: true });
    grow(w, learning([task]), 100, undefined, 1);
    assert.deepEqual(honors(w).correct, { count: 25, partial: true });
});
