import { isAnswerCorrect } from '../src/lib/explanations';
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateProblem, adjustPractice, generateMixedSchoolSeries, taskKey, revisitTopic } from '../src/lib/generator';
import { suitableProblem } from '../src/lib/difficulty';
import { generateGridPuzzle, getGridPuzzleProblem } from '../src/lib/gridPuzzle';
import { createDefaultSchoolSettings, getGradeCapabilities } from '../src/lib/schoolRules';
import { resolveProfileConstraints } from '../src/lib/profileConstraints';
import { DEFAULT_SETTINGS, type SchoolGrade, type SchoolTopic } from '../src/lib/types';
import { getWordProblemOperation } from '../src/lib/wordProblemFlow';

function config(grade: SchoolGrade, topic: SchoolTopic) {
    return resolveProfileConstraints({
        id: 'p',
        name: 'P',
        mode: 'school',
        settings: DEFAULT_SETTINGS,
        schoolSettings: { ...createDefaultSchoolSettings(grade), enabledTopics: [topic] },
    });
}

for (const grade of ['grade1', 'grade2', 'grade3', 'grade4', 'grade5'] as const) {
    test(grade + ' generates appropriate problems in each available topic', () => {
        for (const topic of getGradeCapabilities(grade).availableTopics) {
            const settings = config(grade, topic);
            for (let i = 0; i < 2000; i++) {
                const problem = generateProblem({ ...settings, challengeTopics: i < 1000 ? [] : [topic],
                    missingOperandMode: i % 2 ? 'only' : 'off' });
                assert.ok(Number.isFinite(problem.result), topic);
                assert.ok(suitableProblem(problem, grade), JSON.stringify({ grade, topic, problem }));
            }
        }
    });
}

test('third grade applies minimums to known and hidden parts, including practice', () => {
    for (const topic of ['addition', 'subtraction'] as const) {
        const settings = config('grade3', topic);
        for (const crossingTensMode of ['crossing', 'non_crossing'] as const) {
            for (const missingOperandMode of ['off', 'only'] as const) {
                for (let i = 0; i < 150; i++) {
                    const p = generateProblem({ ...settings, crossingTensMode, missingOperandMode });
                    const [a, b] = p.expression
                        .replace('?', String(p.result))
                        .split(/ [+-] | = /)
                        .map(Number);
                    const total = topic === 'addition' ? a + b : a;
                    const first = topic === 'addition' ? a : a - b;
                    assert.ok(first >= 10 && b >= 10 && total <= 100, p.expression);
                    assert.equal((first % 10) + (b % 10) >= 10, crossingTensMode === 'crossing', p.expression);
                }
            }
        }
        for (const expression of ['9 + 1', '21 + 0', '1 + 34', '38 - 37', '15 + ? = 16']) {
            const old = { id: 'old', expression, result: 1, steps: [] };
            const next = adjustPractice(old, settings);
            assert.notEqual(next.expression, expression);
            assert.ok(suitableProblem(next, 'grade3'));
        }
    }
});

test('grade five excludes easy factors, divisors and quotients even in missing-number tasks', () => {
    for (const topic of ['multiplication', 'division'] as const) {
        const settings = config('grade5', topic);
        for (let i = 0; i < 500; i++) {
            const p = generateProblem({ ...settings, missingOperandMode: i % 2 ? 'only' : 'off' });
            const [a, b] = p.expression
                .replace('?', String(p.result))
                .split(/ [*/] | = /)
                .map(Number);
            const other = topic === 'multiplication' ? a : a / b;
            assert.ok(
                [3, 4, 6, 7, 8, 9].includes(other) && [3, 4, 6, 7, 8, 9].includes(b) && b * other >= 24,
                p.expression
            );
        }
        for (let i = 0; i < 6; i++) {
            const grid = generateGridPuzzle(settings);
            for (const blank of grid.blanks)
                assert.ok(suitableProblem(getGridPuzzleProblem(grid, blank), 'grade5'));
        }
    }
});

test('older children solve multi-step stories and division is recognized', () => {
    for (let i = 0; i < 100; i++) {
        const p = generateProblem(config('grade5', 'word_problem'));
        assert.ok(p.steps.length >= 2);
        assert.ok(getWordProblemOperation(p));
    }
    assert.equal(
        getWordProblemOperation({
            id: 'q',
            kind: 'word_problem',
            expression: 'Obvod',
            result: 18,
            steps: ['72 : 4 = 18'],
            metadata: { type: 'word_problem', baseTopic: 'units' },
        }),
        '/'
    );
});

test('explicit small limits do not reintroduce zero or one in grade three', () => {
    for (const topic of ['addition', 'subtraction'] as const) {
        for (const maxSumResult of [10, 20, 30, 100]) {
            for (const maxSecondOperand of [2, 5, 10]) {
                for (const crossingTensMode of ['crossing', 'non_crossing'] as const) {
                    const p = generateProblem({
                        ...config('grade3', topic),
                        maxSumResult,
                        maxSecondOperand,
                        crossingTensMode,
                    });
                    const [a, b] = p.expression.split(/ [+-] /).map(Number);
                    assert.ok(
                        Math.min(a, b, p.result) >= 2 &&
                            b <= maxSecondOperand &&
                            Math.max(a, p.result) <= maxSumResult,
                        p.expression
                    );
                }
            }
        }
    }
});

test('grade five asks for a proper divisor, preserving older questions', () => {
    const old = {
        id: 'old',
        expression: 'Deliteľ',
        result: 6,
        steps: [],
        metadata: { type: 'divisor_request' as const, number: 42 },
    };
    assert.ok(isAnswerCorrect(old, 42));
    const proper = { ...old, metadata: { ...old.metadata, proper: true } };
    assert.ok(!isAnswerCorrect(proper, 42));
    assert.ok(isAnswerCorrect(proper, 7));
});

test('school series balance all topics and revisit without adding tasks', () => {
    const settings = { ...config('grade3', 'addition'), schoolTopics: ['addition', 'subtraction', 'word_problem'] as SchoolTopic[], allowedOperations: ['+', '-'] as const };
    const limits = { ...settings, allowedOperations: [...settings.allowedOperations] };
    const series = generateMixedSchoolSeries(limits, 30);
    for (const topic of limits.schoolTopics) assert.equal(series.filter(p => p.schoolTopic === topic).length, 10);
    const next = revisitTopic(series, 0, limits);
    assert.equal(next[3].schoolTopic, series[0].schoolTopic);
    assert.deepEqual(next.map(p => p.id).sort(), series.map(p => p.id).sort());
});

test('swapped factors share one key and higher level respects grade limits', () => {
    const settings = config('grade5', 'multiplication');
    const series = generateMixedSchoolSeries(settings, 10);
    assert.equal(new Set(series.map(taskKey)).size, 10);
    const a = series[0];
    const m = a.metadata;
    assert.ok(m?.type === 'multiplication');
    assert.equal(taskKey(a), taskKey({ ...a, metadata: { ...m, left: m.right, right: m.left } }));
});

for (const grade of ['grade1', 'grade2', 'grade3', 'grade4', 'grade5'] as const) {
    test(grade + ' can combine all topics without changing selection', () => {
        const enabledTopics = getGradeCapabilities(grade).availableTopics;
        const settings = resolveProfileConstraints({
            id: 'all', name: 'Ela', mode: 'school', settings: DEFAULT_SETTINGS,
            schoolSettings: { ...createDefaultSchoolSettings(grade), enabledTopics, challengeTopics: enabledTopics },
        });
        for (let i = 0; i < 10; i++) {
            const tasks = generateMixedSchoolSeries(settings, enabledTopics.length);
            assert.deepEqual(tasks.map(t => t.schoolTopic).sort(), [...enabledTopics].sort());
            for (const task of tasks) assert.ok(suitableProblem(task, grade), task.expression);
        }
    });
}
