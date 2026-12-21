import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rules } from '../src/lib/express/config';
import { optionsFrom, simulate } from '../tools/express/simulation';

test('seed reproduces the full run independently of earlier simulations', () => {
    const input = optionsFrom({ SEED: '0', DAYS: '30' });
    const first = simulate(input);
    const other = simulate({ ...input, seed: 1 });
    assert.notDeepEqual(first.report.days, other.report.days);
    assert.deepEqual(simulate(input), first);
    assert.equal(first.world.seed, 0);
    assert.equal(first.report.rulesVersion, rules.version);
    assert.equal(first.report.days.length, input.days);
});

test('each simulated daily balance and the final total reconcile with the game ledger', () => {
    for (const pace of Object.keys(rules.paces)) {
        const { report, world } = simulate(optionsFrom({ PACE: pace, TASKS: '5', DAYS: '60' }));
        let balance = report.initialCoins;
        for (const day of report.days) {
            assert.ok(day.correct >= 0 && day.correct <= 5);
            balance += day.income - day.expenses;
            assert.equal(day.balance, balance);
            assert.ok(balance >= 0);
        }
        const entries = world.wallet.history.slice(1);
        assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
        const { totals } = report;
        assert.equal(
            totals.income,
            entries.reduce((sum, e) => sum + Math.max(0, e.amount), 0)
        );
        assert.equal(
            totals.expenses,
            entries.reduce((sum, e) => sum + Math.max(0, -e.amount), 0)
        );
        assert.equal(totals.balance, balance);
        assert.equal(totals.correct, world.successes?.count);
        assert.equal(totals.completed, entries.filter((e) => e.id.startsWith('order-')).length);
        assert.ok(entries.some((e) => e.id.startsWith('network-')));
    }
});

test('perfect answers fund real upgrades and faster deliveries', () => {
    const { report } = simulate(optionsFrom({ ACCURACY: '100', TASKS: '15' }));
    assert.equal(report.days[0].rideSeconds[0], rules.steam.introSeconds);
    assert.equal(report.totals.correct, report.options.tasks * report.options.days);
    assert.equal(report.totals.completed, report.options.days);
    assert.equal(report.totals.connectedTowns, 1);
    assert.equal(report.totals.trains, 1);
    assert.ok(report.totals.upgrades > 0);
    assert.ok(report.days.at(-1)!.rideSeconds[0] < report.days[0].rideSeconds[1]);
});

test('failed deliveries keep the same retry without bonuses or lost stock', () => {
    const { report, world } = simulate(optionsFrom({ ACCURACY: '0' }));
    assert.equal(report.totals.income, 0);
    assert.equal(report.totals.completed, 0);
    assert.equal(report.totals.expenses, rules.materials.wood.price);
    assert.equal(world.mission?.round, report.options.days);
    assert.equal(world.mission?.retry?.length, rules.orders.standard[0]);
    assert.deepEqual(
        report.days.flatMap((d) => d.rideSeconds),
        [rules.steam.introSeconds]
    );
});

test('CLI validates numeric inputs and known paces including uint32 seed boundaries', () => {
    assert.equal(optionsFrom({ SEED: '4294967295' }).seed, 0xffffffff);
    for (const SEED of ['', '-1', '4294967296', '1.5', '12abc', '1e2']) {
        assert.throws(() => optionsFrom({ SEED }), /SEED/);
    }
    assert.throws(() => optionsFrom({ PACE: 'constructor' }), /PACE/);
    assert.throws(() => optionsFrom({ DAYS: '0' }), /DAYS/);
    assert.throws(() => optionsFrom({ ACCURACY: '101' }), /ACCURACY/);
    assert.throws(() => optionsFrom({ TASKS: '1' }), /TASKS/);
});
