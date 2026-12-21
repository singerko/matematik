import { materials, rules } from './config';
import { post } from './economy';
import { development } from './growth';
import { routes } from './network';
import { key, visible, type World } from './world';

const day = 86_400_000;
const config = rules.income;

export function dailyIncome(w: World, paths = routes(w)) {
    let rate = 0;
    const used = new Set<string>();
    for (const city of visible(w)) {
        const path = paths.get(key(city));
        if (city.id === 'home' || !path) continue;
        const extra = development(city).capacity - rules.growth.levels[0].capacity;
        rate += config.perStation + extra * config.perPlatform;
        for (const cell of path.cells) used.add(cell);
    }
    for (const cell of used) rate += materials.indexOf(w.tracks[cell].material) * config.perUpgrade;
    return Math.min(rate, config.dailyCap);
}

export function reserve(w: World) {
    return Math.floor((w.wallet.income?.credit ?? 0) / config.cost);
}

export function nextIncome(w: World) {
    const state = w.wallet.income;
    if (!state || !reserve(w)) return Infinity;
    const rate = dailyIncome(w);
    return rate ? state.since + Math.ceil((day - state.fraction) / rate) : Infinity;
}

// Carry fractions in coin-milliseconds. Idle time cannot be banked for future practice.
export function settleIncome(w: World, now: number) {
    const state = w.wallet.income ??= { since: now, fraction: 0, credit: 0 };
    if (now <= state.since) return 0;
    const elapsed = now - state.since;
    state.since = now;
    const available = reserve(w);
    if (!available) return 0;
    const rate = dailyIncome(w);
    const total = state.fraction + Math.min(elapsed, day * config.reserveCap) * rate;
    const amount = Math.min(available, Math.floor(total / day));
    state.fraction = amount === available ? 0 : total % day;
    if (amount) {
        post(w.wallet, { id: 'network-' + now, amount, time: now, label: 'Príjem zo siete' });
        state.credit -= amount * config.cost;
    }
    return amount;
}
