import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
    buildLattice, checkLattice, createLatticeProblem, editLatticeField,
    generateLatticeProblems, INDIAN_MULTIPLICATION_TOPIC, latticeKeyboardDigit, latticePairKey,
} from '../src/lib/indianMultiplication';
import { generateMixedSchoolSeries, generateProblem } from '../src/lib/generator';
import { createFollowUpProblem } from '../src/lib/adaptivePractice';
import { createRecommendedProblemsForTopic, updateProfileProgress } from '../src/lib/progress';
import { resolveProfileConstraints } from '../src/lib/profileConstraints';
import { getGradeCapabilities } from '../src/lib/schoolRules';
import { getTutorialCatalogForGrade } from '../src/lib/tutorials/catalog';
import { buildIndianMultiplicationTutorial } from '../src/lib/tutorials/buildIndianMultiplicationTutorial';
import { DEFAULT_SETTINGS, DEFAULT_SCHOOL_SETTINGS, type Profile } from '../src/lib/types';

test('lattice place values and carries match the reference examples', () => {
    for (const [left, right, expected] of [
        [12, 13, 156], [21, 13, 273], [23, 16, 368], [24, 23, 552], [25, 32, 800],
        [28, 35, 980], [36, 27, 972], [99, 10, 990], [25, 40, 1000],
    ]) {
        assert.equal(buildLattice(left, right).result, expected);
        assert.equal(buildLattice(right, left).result, expected);
    }
    const example = buildLattice(24, 23);
    assert.deepEqual(example.products, [4, 8, 6, 12]);
    assert.deepEqual(example.digits, [0, 4, 0, 8, 0, 6, 1, 2]);
    assert.deepEqual(example.diagonals.map(diagonal => diagonal.sum), [2, 15, 5, 0]);
    assert.deepEqual(example.diagonals.map(diagonal => diagonal.carryOut), [0, 1, 0, 0]);
});

test('sets are unique, bounded, and progress through the three available levels', () => {
    for (const count of [5, 10, 20, 50, 1000]) {
        const problems = generateLatticeProblems(count);
        assert.equal(problems.length, Math.min(758, count));
        const pairs = new Set();
        const levels = problems.map(problem => {
            assert.equal(problem.metadata?.type, 'indian_multiplication');
            if (problem.metadata?.type !== 'indian_multiplication') throw new Error('Missing factors');
            const { left, right } = problem.metadata;
            assert.ok(left >= 10 && left <= 99 && right >= 10 && right <= 99);
            assert.ok(problem.result <= 1000);
            assert.equal(problem.result, left * right);
            pairs.add(latticePairKey(left, right));
            const lattice = buildLattice(left, right);
            assert.ok(lattice.diagonals.filter(diagonal => diagonal.carryOut).length <= 1);
            return lattice.difficulty;
        });
        assert.equal(pairs.size, problems.length);
        assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
        assert.deepEqual([...new Set(levels)], [0, 1, 2]);
    }
    assert.equal(generateLatticeProblems().length, 20);
});

test('blank tens may stand for zero, and correct results still require correct cells', () => {
    const example = buildLattice(24, 23);
    assert.ok(checkLattice(example, ['', '4', '', '8', '', '6', '1', '2', '552']).every(Boolean));
    const wrong = checkLattice(example, ['', '4', '', '8', '', '6', '', '2', '552']);
    assert.equal(wrong[6], false);
    assert.equal(wrong[8], true);
    assert.equal(checkLattice(example, ['', '4', '', '8', '', '6', '1', '2', ''])[8], false);
    const zeroOnes = buildLattice(25, 40);
    assert.equal(checkLattice(zeroOnes, ['0', '8', '2', '', '', '0', '', '0', '1000'])[3], false);
    assert.ok(checkLattice(zeroOnes, ['0', '8', '2', '0', '', '0', '', '0', '1000']).every(Boolean));
});

test('digit edits advance, allow independent corrections, and handle Slovak and Czech keyboard keys', () => {
    let values = Array<string>(9).fill('');
    let active = 0;
    for (const digit of '04080612552') ({ values, active } = editLatticeField(values, active, digit));
    assert.deepEqual(values, ['0', '4', '0', '8', '0', '6', '1', '2', '552']);
    assert.equal(active, 8);
    assert.equal(editLatticeField(values, 8, 'Backspace').values[8], '55');
    assert.equal(editLatticeField(values, 8, 'Delete').values[8], '');
    assert.equal(editLatticeField(values, 1, '5').values[1], '5');
    assert.equal(values[1], '4');
    assert.equal(latticeKeyboardDigit('ľ', 'Digit2'), '2');
    assert.equal(latticeKeyboardDigit('ě', 'Digit2'), '2');
    assert.equal(latticeKeyboardDigit('ř', 'Digit5'), '5');
    assert.equal(latticeKeyboardDigit('é', 'Digit0'), '0');
    assert.equal(latticeKeyboardDigit('3', 'Numpad3'), '3');
    assert.equal(latticeKeyboardDigit('ArrowLeft', 'Numpad4'), undefined);
});

test('grade three settings, tutorial, progress and adaptive practice keep the lattice format', () => {
    const profile: Profile = {
        id: 'test', name: 'Test', mode: 'school', settings: DEFAULT_SETTINGS,
        schoolSettings: { ...DEFAULT_SCHOOL_SETTINGS, grade: 'grade3', enabledTopics: ['indian_multiplication'] },
    };
    assert.ok(getGradeCapabilities('grade3').availableTopics.includes('indian_multiplication'));
    assert.ok(!getGradeCapabilities('grade4').availableTopics.includes('indian_multiplication'));
    assert.ok(getTutorialCatalogForGrade('grade3').flatMap(category => category.items)
        .some(item => item.id === 'grade3_indian_multiplication_intro'));
    assert.equal(buildIndianMultiplicationTutorial().steps.length, 6);
    const constraints = resolveProfileConstraints(profile);
    assert.equal(constraints.problemCount, 20);
    assert.equal(generateProblem(constraints).kind, 'indian_multiplication');
    const problem = createLatticeProblem(24, 23);
    const updated = updateProfileProgress(profile, [{ problem, userAnswer: '552', correct: false }]);
    assert.equal(updated.progress?.topics[INDIAN_MULTIPLICATION_TOPIC].correct, 0);
    assert.equal(updated.progress?.hardProblems?.[0].kind, 'indian_multiplication');
    assert.equal(createFollowUpProblem(problem)?.kind, 'indian_multiplication');
    assert.ok(createRecommendedProblemsForTopic(INDIAN_MULTIPLICATION_TOPIC).every(item => item.kind === 'indian_multiplication'));
    const fixed = updateProfileProgress(updated, [{ problem: createLatticeProblem(23, 24), userAnswer: '552', correct: true }]);
    assert.equal(fixed.progress?.hardProblems?.length, 0);
});

test('grade three preserves all selected topics and the shared training length', () => {
    for (const latticeMode of ['guided', 'solo', 'test'] as const) {
        const profile: Profile = {
            id: 'parent', name: 'Ela', mode: 'school', settings: DEFAULT_SETTINGS,
            schoolSettings: {
                ...DEFAULT_SCHOOL_SETTINGS, grade: 'grade3', enabledTopics: ['addition', 'indian_multiplication'],
                practiceStyle: 'grid_puzzle', trainingMode: 'lightning', problemCount: 10,
                latticeMode, indianMultiplicationCount: 5,
            },
        };
        const config = resolveProfileConstraints(profile);
        assert.deepEqual(config.schoolTopics, ['addition', 'indian_multiplication']);
        assert.equal(config.problemCount, 10);
        assert.equal(config.latticeMode, latticeMode);
        assert.equal(config.practiceStyle, 'classic');
        assert.equal(config.trainingMode, 'lightning');

        const ordinary = resolveProfileConstraints({
            ...profile, schoolSettings: { ...profile.schoolSettings!, grade: 'grade4' },
        });
        assert.deepEqual(ordinary.schoolTopics, ['addition']);
        assert.equal(ordinary.problemCount, 10);
        assert.equal(ordinary.latticeMode, undefined);
        assert.equal(ordinary.practiceStyle, 'grid_puzzle');
        assert.equal(ordinary.trainingMode, 'lightning');
    }
});

test('mixed practice draws only selected topics and counts a whole grid as one task', () => {
    const settings = resolveProfileConstraints({
        id: 'mix', name: 'Ela', mode: 'school', settings: DEFAULT_SETTINGS,
        schoolSettings: { ...DEFAULT_SCHOOL_SETTINGS, grade: 'grade3',
            enabledTopics: ['word_problem', 'indian_multiplication'], problemCount: 50 },
    });
    const tasks = generateMixedSchoolSeries(settings, 50);
    assert.equal(tasks.length, 50);
    const pairs = new Set<string>();
    for (let i = 0; i < tasks.length; i += 2) {
        const round = tasks.slice(i, i + 2);
        assert.deepEqual(round.map(task => task.kind).sort(), ['indian_multiplication', 'word_problem']);
        for (const { metadata } of round) {
            if (metadata?.type === 'indian_multiplication') pairs.add(latticePairKey(metadata.left, metadata.right));
        }
    }
    assert.equal(pairs.size, 25);
});
