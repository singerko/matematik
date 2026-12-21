import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rules, materials } from '../src/lib/express/config';
import { catalog } from '../src/lib/express/topics';
import { compare, simulateYear, yearOptions } from '../tools/express/year';

test('monthly flows reconcile with daily data, final states and the game ledger', () => {
    const { report, world } = simulateYear(yearOptions({ STRATEGY: 'fleet', TASKS: '30', UNLOCK: 'early' }));
    assert.equal(report.months.length, 10);
    let balance = report.initialCoins;
    for (const month of report.months) {
        const days = report.days.filter((d) => d.date.startsWith(month.month));
        for (const field of [
            'attempts',
            'correct',
            'minutes',
            'income',
            'networkIncome',
            'expenses',
            'purchasedRails',
            'upgrades',
            'completed',
            'rideCount',
            'travelSeconds',
        ] as const) {
            assert.equal(
                month[field],
                days.reduce((n, d) => n + d[field], 0),
                field
            );
            for (const day of days) assert.ok(day[field] >= 0);
        }
        const last = days.at(-1)!;
        for (const field of [
            'balance',
            'topics',
            'connectedTowns',
            'trains',
            'rails',
            'upgradedRails',
            'modernizationPercent',
        ] as const)
            assert.equal(month[field], last[field], field);
        balance += month.income - month.expenses;
        assert.equal(month.balance, balance);
        const durations = days.flatMap((day) => day.rides.map((ride) => ride.seconds));
        assert.equal(month.rideCount, durations.length);
        const mean = durations.reduce((n, v) => n + v, 0) / durations.length;
        assert.equal(month.averageRideSeconds, Math.round(mean * 100) / 100);
    }
    const { totals, milestones } = report;
    assert.equal(totals.balance, balance);
    assert.equal(
        totals.purchasedRails,
        world.wallet.history.filter((e) => e.label.startsWith('Nákup · ')).length
    );
    assert.equal(totals.rails, totals.purchasedRails + rules.initialWood);
    assert.equal(totals.upgrades, world.wallet.history.filter((e) => e.kind === 'trackUpgrade').length);
    assert.equal(
        totals.networkIncome,
        world.wallet.history.filter((e) => e.id.startsWith('network-')).reduce((n, e) => n + e.amount, 0)
    );
    assert.ok(milestones.allConnected && milestones.fullyModernized);
    assert.equal(
        milestones.allConnected.date,
        report.days.find((d) => d.connectedTowns === catalog('grade3').length)?.date
    );
    const finished = milestones.fullyModernized;
    const throughFinish = report.days.slice(0, finished.calendarDays);
    assert.equal(throughFinish.at(-1)?.date, finished.date);
    assert.equal(finished.visits, throughFinish.filter((d) => d.minutes > 0).length);
    assert.equal(
        finished.minutes,
        throughFinish.reduce((n, d) => n + d.minutes, 0)
    );
    assert.equal(totals.upgrades, totals.rails * (materials.length - 1));
    assert.equal(totals.modernizationPercent, 100);
});

test('same practice budget across profiles, no progress from inactivity or waiting alone', () => {
    const { results } = compare(yearOptions({}));
    const find = (name: string) => results.find((r) => r.options.player === name)!;
    const inactive = find('inactive');
    assert.equal(inactive.totals.balance, inactive.initialCoins);
    assert.equal(inactive.totals.averageRideSeconds, null);
    assert.equal(inactive.totals.purchasedRails, 0);
    assert.equal(inactive.totals.modernizationPercent, 0);
    assert.deepEqual(inactive.milestones, { allConnected: null, fullyModernized: null });
    assert.ok(inactive.months.every((m) => !m.attempts && !m.income && !m.expenses && !m.visits));
    const paused = find('paused');
    const september = paused.months[0];
    assert.deepEqual(september, find('mixed').months[0]);
    assert.ok(
        paused.months
            .slice(1)
            .every((m) => m.income === m.networkIncome && !m.visits && !m.expenses && !m.attempts)
    );
    const passive = paused.totals.balance - september.balance;
    assert.ok(passive > 0 && passive <= rules.income.reserveCap);
    assert.equal(paused.totals.connectedTowns, september.connectedTowns);
    for (const profile of ['easy', 'addition']) {
        const { totals } = find(profile);
        assert.equal(totals.attempts, find('mixed').totals.attempts);
        assert.equal(totals.correct, find('mixed').totals.correct);
    }
    assert.ok(find('easy').totals.income <= find('addition').totals.income);
    assert.ok(find('easy').totals.income <= find('mixed').totals.income);
    assert.throws(() => yearOptions({ PLAYER: 'bad' }), /PLAYER/);
});

test('easy exercises stay in addition even for missions, retries and later topic releases', () => {
    const { world, report } = simulateYear(yearOptions({ PLAYER: 'easy', ACCURACY: '100', TASKS: '5' }));
    assert.equal(world.successes?.count, report.totals.attempts);
    assert.deepEqual(world.cities.find((c) => c.id === 'addition')?.growth?.examples, ['1+1']);
    assert.ok(world.cities.filter((c) => c.id !== 'addition').every((c) => !c.growth?.correct));
    assert.ok(report.totals.completed > 0);
    assert.equal(report.days[0].purchasedRails, 1);
    assert.equal(report.days[0].rails, 3);
    assert.equal(report.days.find((d) => d.status === 'weekend')?.averageRideSeconds, null);
});
