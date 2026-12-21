import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendar } from '../tools/express/calendar';
import { simulateYear, yearOptions } from '../tools/express/year';
import { catalog } from '../src/lib/express/topics';
import { stationStatus } from '../src/lib/express/growth';
import { visible } from '../src/lib/express/world';

test('school calendar covers each local date including breaks and both daylight-saving changes', () => {
    const days = calendar(42, 'regular');
    assert.equal(days.length, 303);
    assert.equal(new Set(days.map((d) => d.date)).size, 303);
    assert.equal(days[0].date, '2026-09-01');
    assert.equal(days.at(-1)?.date, '2027-06-30');
    assert.equal(days.filter((d) => d.status === 'active').length, 180);
    assert.equal(days.find((d) => d.date === '2026-12-24')?.status, 'holiday');
    const irregular = calendar(42, 'irregular');
    assert.deepEqual(irregular, calendar(42, 'irregular'));
    assert.ok(irregular.some((d) => d.status === 'missed'));
    for (const [i, day] of irregular.entries()) {
        assert.equal(new Date(day.start).getHours(), 16);
        if (day.status === 'active') {
            assert.ok(day.minutes >= 10 && day.minutes <= 15);
            assert.equal(day.minutes, days[i].minutes);
        } else assert.equal(day.minutes, 0);
        if (days[i].status !== 'active') assert.equal(day.status, days[i].status);
    }
});

test('three spending strategies share attempts, with genuine parallel deliveries and balanced ledgers', () => {
    const runs = ['lines', 'upgrades', 'fleet'].map((STRATEGY) => simulateYear(yearOptions({ STRATEGY })));
    const [lines, upgrades, fleet] = runs.map((r) => r.report);
    for (const { report, world } of runs) {
        const { days, totals } = report;
        assert.equal(totals.attempts, 180 * 15);
        assert.equal(totals.correct, lines.totals.correct);
        assert.equal(totals.correct, world.successes?.count);
        assert.equal(totals.connectedTowns, catalog('grade3').length);
        assert.equal(totals.completed, world.wallet.history.filter((e) => e.id.startsWith('order-')).length);
        assert.equal(new Set(world.wallet.history.map((e) => e.id)).size, world.wallet.history.length);
        assert.ok(
            visible(world).every((c) => stationStatus(world, c).used <= stationStatus(world, c).capacity)
        );
        let balance = report.initialCoins;
        for (const d of days) {
            balance += d.income - d.expenses;
            assert.equal(d.balance, balance);
            if (!d.minutes)
                assert.deepEqual(
                    [d.correct, d.completed, d.income, d.expenses, d.rides.length],
                    [0, 0, 0, 0, 0]
                );
        }
        assert.equal(balance, totals.balance);
    }
    assert.ok(fleet.days.some((d) => new Set(d.rides.map((r) => r.train)).size >= 3));
    assert.ok(fleet.totals.completed > lines.totals.completed);
    assert.ok(fleet.totals.income > lines.totals.income);
    assert.ok(upgrades.days[0].expenses > lines.days[0].expenses);
    assert.equal(lines.days.find((d) => d.date === '2026-10-01')?.topics, 2);
});

test('irregular attendance, early unlock and limited attempts survive a reproducible year', () => {
    const input = yearOptions({
        SEED: '0',
        TASKS: '5',
        STRATEGY: 'fleet',
        PACE: 'calm',
        ATTENDANCE: 'irregular',
        UNLOCK: 'early',
    });
    const { report } = simulateYear(input);
    assert.deepEqual(simulateYear(input).report, report);
    const { visits, missed, attempts } = report.totals;
    assert.ok(missed > 0);
    assert.equal(visits + missed, 180);
    assert.equal(attempts, visits * 5);
    assert.equal(report.days.find((d) => d.date === '2026-10-01')?.topics, 3);
    assert.equal(report.days.find((d) => d.date === '2027-02-01')?.topics, catalog('grade3').length);
});

test('invalid annual options are rejected instead of silently changing the scenario', () => {
    for (const name of ['DAYS', 'ATTENDANCE', 'STRATEGY', 'UNLOCK'])
        assert.throws(() => yearOptions({ [name]: 'invalid' }), new RegExp(name));
});
