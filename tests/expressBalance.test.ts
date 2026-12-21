import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rules } from '../src/lib/express/config';
import { upgradeCost } from '../src/lib/express/network';
import { catalog } from '../src/lib/express/topics';
import { createWorld, syncTopics } from '../src/lib/express/world';
import { balance, targets } from '../tools/express/balance';
import { networkState } from '../tools/express/reports';
import { firstLine } from '../tools/express/simulation';
import { simulateYear, yearOptions } from '../tools/express/year';

test('route goals include future towns and require the material along the entire path', () => {
    const w = createWorld('grade3', ['addition'], 42);
    assert.equal(networkState(w).totalGoals, 50);
    assert.equal(networkState(w).goalPercent, 0);
    firstLine(w, 0);
    const [first, ...rest] = Object.values(w.tracks);
    assert.ok(rest.length > 0);
    for (const track of rest) track.material = 'fast';
    assert.equal(networkState(w).routeGoals, 1);
    first.material = 'iron';
    assert.equal(networkState(w).routeGoals, 2);
    first.material = 'fast';
    assert.equal(networkState(w).goalPercent, 10);
    syncTopics(w, catalog('grade3'));
    assert.equal(networkState(w).goalPercent, 10);
});

test('standard player follows monthly benchmarks and finishes in June on map 42', () => {
    assert.equal(upgradeCost('modern', 'fast'), 800);
    const { report } = simulateYear(yearOptions({ SEED: '42' }));
    assert.equal(report.months.length, targets.length);
    const errors = report.months.map((month, i) => Math.abs(month.goalPercent - targets[i]));
    assert.ok(Math.max(...errors) <= 8);
    assert.ok(errors.reduce((sum, e) => sum + e, 0) / errors.length <= 5);
    assert.equal(report.totals.goalPercent, 100);
    assert.match(report.milestones.fullyModernized?.date ?? '', /^2027-06-/);
});

test('price experiments validate input, deduplicate maps and restore the game price', () => {
    const options = yearOptions({ SEED: '0', PLAYER: 'inactive' });
    const price = rules.materials.fast.price;
    for (const invalid of ['1000', '1200.5', 'oops']) {
        assert.throws(() => balance(options, invalid), /FAST_PRICE/);
    }
    const result = balance(options, '2500');
    assert.equal(result.fastPrice, 2500);
    assert.equal(rules.materials.fast.price, price);
    assert.equal(result.runs.length, 11);
    assert.equal(result.finished, 0);
    assert.ok(result.runs.every((run) => run.months.every((m) => m.actual === 0)));
});
