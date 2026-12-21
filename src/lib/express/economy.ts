import type { Profile, TrainingResult } from '../types';
import { rules, type Material } from './config';

export type Entry = { kind?: 'trackUpgrade'; id: string; amount: number; label: string; time: number };
export function starter() {
    return {
        coins: rules.initialCoins as number,
        stock: { wood: Number(rules.initialWood), iron: 0, steel: 0, modern: 0, fast: 0 },
        history: [{ id: 'start', amount: rules.initialCoins, label: 'Štartovací balík', time: 0 }] as Entry[],
    };
}
export type Wallet = ReturnType<typeof starter> & {
    income?: { since: number; fraction: number; credit: number };
};

export function postPractice(wallet: Wallet, entry: Entry) {
    if (!post(wallet, entry)) return false;
    const state = wallet.income ??= { since: entry.time, fraction: 0, credit: 0 };
    const { reserveCap, cost } = rules.income;
    state.credit = Math.min(reserveCap * cost, state.credit + entry.amount);
    return true;
}

export function post(wallet: Wallet, entry: Entry) {
    if (wallet.history.some((item) => item.id === entry.id)) return false;
    const balance = wallet.coins + entry.amount;
    if (!Number.isSafeInteger(balance) || balance < 0) throw new Error('Chýbajú mince.');
    wallet.coins = balance;
    wallet.history.push(entry);
    return true;
}

export function buy(wallet: Wallet, material: Material, id: string, time: number) {
    const { price, label } = rules.materials[material];
    if (post(wallet, { id, amount: -price, label: 'Nákup · ' + label, time })) wallet.stock[material]++;
}

// A receipt covers the complete series, including corrections. Position in
// the series distinguishes identical examples generated on purpose.
export function earnings(results: TrainingResult[], pace: Profile['expressPace'] = 'standard') {
    const base = rules.paces[pace]?.base ?? rules.paces.standard.base;
    const { complex, extraStep, maxExtraSteps } = rules.reward;
    return results.reduce((sum, { correct, problem: p }) => {
        if (!correct) return sum;
        const hard =
            [
                'word_problem',
                'indian_multiplication',
                'long_division',
                'large_multiplication',
                'indian_division',
            ].includes(p.kind ?? '') || Math.abs(p.result) >= 100;
        return (
            sum +
            base +
            (hard ? complex : 0) +
            Math.min(maxExtraSteps, Math.max(0, p.steps.length - 1)) * extraStep
        );
    }, 0);
}
