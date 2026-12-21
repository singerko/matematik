import { rules } from '../../src/lib/express/config';
import { simulateYear } from './year';

// Reporting benchmarks only. Gameplay and the simulated player never read these.
export const targets = [5, 12, 22, 32, 43, 55, 67, 79, 90, 100] as const;

type Options = Parameters<typeof simulateYear>[0];

function measure(options: Options) {
    const { report } = simulateYear(options);
    const months = report.months.map((row, index) => {
        const target = targets[index];
        return {
            month: row.month,
            target,
            actual: row.goalPercent,
            difference: Math.round((row.goalPercent - target) * 100) / 100,
            connected: row.connectedTowns,
            upgrades: row.upgrades,
            income: row.income,
            expenses: row.expenses,
            balance: row.balance,
        };
    });
    const error = months.reduce((n, m) => n + Math.abs(m.difference), 0) / months.length;
    return {
        seed: options.seed,
        months,
        meanAbsoluteError: Math.round(error * 100) / 100,
        totals: report.totals,
        milestones: report.milestones,
    };
}

export function balance(options: Options, override?: string) {
    const original = rules.materials.fast.price;
    const price = override === undefined ? original : Number(override);
    if (
        (override !== undefined && !/^\d+$/.test(override)) ||
        !Number.isSafeInteger(price) ||
        price <= rules.materials.modern.price
    )
        throw Error('FAST_PRICE musí byť celé číslo vyššie ako cena modernej trate.');
    // The CLI runs synchronously in its own Node process. Restore even if a run fails.
    try {
        Object.assign(rules.materials.fast, { price });
        const seeds = [...new Set([options.seed, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 123])];
        const runs = seeds.map((seed) => measure({ ...options, seed }));
        return {
            scenario: 'balance-v1',
            rulesVersion: rules.version,
            fastPrice: price,
            options,
            finished: runs.filter((r) => r.milestones.fullyModernized).length,
            meanAbsoluteError:
                Math.round((runs.reduce((n, r) => n + r.meanAbsoluteError, 0) * 100) / runs.length) / 100,
            runs,
        };
    } finally {
        Object.assign(rules.materials.fast, { price: original });
    }
}
