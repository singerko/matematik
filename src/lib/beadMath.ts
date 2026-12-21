import type { Problem } from './types';
import { getProblemMetadata } from './problemMetadata';

export type BeadTask = {
    left: number;
    right: number;
    subtract: boolean;
    unknown: 'left' | 'right' | 'result';
};

export function beadTask(problem: Problem): BeadTask | null {
    const m = getProblemMetadata(problem);
    let task: BeadTask;
    switch (m?.type) {
        case 'addition':
        case 'subtraction':
            task = { left: m.left, right: m.right, subtract: m.type === 'subtraction', unknown: 'result' };
            break;
        case 'missing_addition':
            task = { left: m.hideLeft ? problem.result : m.known, right: m.hideLeft ? m.known : problem.result,
                subtract: false, unknown: m.hideLeft ? 'left' : 'right' };
            break;
        case 'missing_subtraction': {
            const first = m.variant === 'minuend';
            task = { left: first ? problem.result : m.known, right: first ? m.known : problem.result,
                subtract: true, unknown: first ? 'left' : 'right' };
            break;
        }
        default: return null;
    }
    const { left, right, subtract } = task;
    return Number.isInteger(left) && Number.isInteger(right) && left >= 0 && right > 0
        && (subtract ? left <= 20 && left >= right : left + right <= 20) ? task : null;
}

export function beadPlan({ left, right, subtract }: BeadTask, swapped = false) {
    const start = swapped && !subtract ? right : left;
    const change = swapped && !subtract ? left : right;
    const end = subtract ? start - change : start + change;
    const distance = Math.abs(start - 10);
    const bridge = (subtract ? start > 10 && end < 10 : start < 10 && end > 10) ? distance : 0;
    return { start, change, end, bridge, rest: change - bridge, capacity: Math.max(start, end) > 10 ? 20 : 10 };
}
