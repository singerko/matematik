import test from 'node:test';
import assert from 'node:assert/strict';
import { beadPlan, beadTask } from '../src/lib/beadMath';
import { generateMixedSchoolSeries } from '../src/lib/generator';
import { createDefaultSchoolSettings } from '../src/lib/schoolRules';
import { resolveProfileConstraints } from '../src/lib/profileConstraints';
import { DEFAULT_SETTINGS } from '../src/lib/types';

test('swapping colored addends changes the route but keeps the whole', () => {
    const task = { left: 3, right: 4, subtract: false, unknown: 'result' } as const;
    assert.equal(beadPlan(task).end, 7);
    assert.equal(beadPlan(task, true).start, 4);
    assert.equal(beadPlan(task, true).end, 7);
    assert.equal(beadPlan(task).bridge, 0);
    assert.equal(beadPlan({ ...task, left: 6 }).bridge, 0);
    const bridge = { ...task, left: 8, right: 5 };
    assert.deepEqual(beadPlan(bridge), { start: 8, change: 5, end: 13, bridge: 2, rest: 3, capacity: 20 });
    assert.deepEqual(beadPlan(bridge, true), { start: 5, change: 8, end: 13, bridge: 5, rest: 3, capacity: 20 });
    const reverse = { ...bridge, left: 13, subtract: true };
    assert.deepEqual(beadPlan(reverse), { start: 13, change: 5, end: 8, bridge: 3, rest: 2, capacity: 20 });
    assert.deepEqual(beadPlan(reverse), beadPlan(reverse, true));
});

test('first grade crosses ten in both directions within parent limits, including missing operands', () => {
    for (const problemFormat of ['standard', 'missing'] as const) {
        for (const maxValue of [11, 15, 20]) {
            for (const maxSecondOperand of [2, 5, 9]) {
                const settings = resolveProfileConstraints({
                    id: 'one', name: 'Ela', mode: 'school', settings: DEFAULT_SETTINGS,
                    schoolSettings: { ...createDefaultSchoolSettings('grade1'), problemFormat, maxValue,
                        enabledTopics: ['addition', 'subtraction'], crossingTensMode: 'crossing', maxSecondOperand },
                });
                for (const problem of generateMixedSchoolSeries(settings, 20)) {
                    const task = beadTask(problem);
                    assert.ok(task);
                    assert.equal(task.unknown === 'result', problemFormat === 'standard');
                    assert.ok(task.right <= maxSecondOperand);
                    const { start, bridge, rest, end } = beadPlan(task);
                    assert.ok(bridge > 0 && rest > 0);
                    assert.equal(task.subtract ? start - bridge : start + bridge, 10);
                    assert.equal(task.subtract ? 10 - rest : 10 + rest, end);
                    assert.ok(Math.max(start, end) <= maxValue);
                    assert.equal(task.unknown === 'result' ? end : task[task.unknown], problem.result);
                }
            }
        }
    }
});
