import { rules } from './config';
import type { City } from './world';

export type Mastery = { level: number; step: number; attempts: number; correct: number };
export type Lesson = { level: number; percent: number };

const limits = rules.mastery;

export function lesson(city: City): Lesson {
    const { level = 1, step = 0 } = city.mastery ?? {};
    return { level, percent: limits.rates[step] };
}

export function reward(amount: number, plan?: Lesson) {
    return amount ? Math.max(1, Math.round((amount * (plan?.percent ?? 100)) / 100)) : 0;
}

// A second train may arrive with an older level or price. It keeps its
// contract, but cannot demonstrate mastery of a level it never practised.
export function assess(city: City, plan: Lesson, attempts: number, correct: number) {
    const current = lesson(city);
    if (plan.level !== current.level || plan.percent !== current.percent) return;
    const state = (city.mastery ??= { level: 1, step: 0, attempts: 0, correct: 0 });
    if (state.step === limits.rates.length - 1) return;
    const top = state.level === limits.levels;
    state.attempts += attempts;
    state.correct += correct;
    if (state.attempts < (top ? limits.topWindow : limits.window)) return;
    if (state.correct * 100 >= state.attempts * (top ? limits.topAccuracy : limits.accuracy)) {
        if (top) state.step++;
        else state.level++;
    }
    state.attempts = state.correct = 0;
}
