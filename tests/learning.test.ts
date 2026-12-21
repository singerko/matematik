import { updateProfileProgress, createRecommendedProblemsFromProgress } from '../src/lib/progress';
import { DEFAULT_SETTINGS } from '../src/lib/types';
import test from 'node:test';
import assert from 'node:assert/strict';
import { bridgePractice, describeResult, promptFor, mistakeHint, topicReport, speechPreferences } from '../src/lib/learning';
import { explainProblem } from '../src/lib/explanations';
import type { Problem } from '../src/lib/types';
const p: Problem = { id: 'add', expression: '8 + 5', result: 13, steps: [], kind: 'standard' };

test('simple addition asks a concrete question', () => {
    const simple = { ...p, expression: '5 + 1', result: 6 };
    assert.match(promptFor(simple, '9'), /za číslom 5/);
    assert.doesNotMatch(explainProblem(simple).hints?.[0]?.text ?? '', /desiatky|odhadom/);
});

test('different attempts get different clues', () => {
    assert.match(promptFor(p, '85'), /skupiny/);
    assert.match(promptFor(p, '3'), /plus/);
    assert.match(promptFor(p, '10'), /zostalo/);
    assert.match(promptFor(p, '12'), /osi/);
});

test('crossing ten practice builds up and transfers', () => {
    const steps = bridgePractice(p);
    assert.deepEqual(
        steps.map((s) => s.expression),
        ['8 + 2', '8 + 3', '8 + 4', '8 + 5', '7 + 5']
    );
    assert.deepEqual(
        steps.map((s) => s.result),
        [10, 11, 12, 13, 12]
    );
    assert.deepEqual(bridgePractice({ ...p, expression: '4 + 3', result: 7 }), []);
});

test('the type of help does not revoke a correct answer', () => {
    const r = { problem: p, correct: true, userAnswer: 13 };
    assert.equal(describeResult(r, 0, 0).support, 'independent');
    assert.equal(describeResult(r, 1, 0).support, 'corrected');
    assert.equal(describeResult(r, 0, 2).support, 'hint');
    assert.equal(describeResult(r, 2, 4).support, 'solution');
    assert.equal(describeResult(r, 2, 4).correct, true);
    assert.equal(describeResult({ ...r, correct: false }, 1, 2).support, 'missed');
    assert.equal(describeResult({ ...r, correct: false, diagnosisCode: 'timeout' }, 0, 0).support, 'timeout');
});

test('saved progress remembers badges and requests a similar task after a demonstration', () => {
    const profile = { id: 'old', name: 'Ela', settings: DEFAULT_SETTINGS };
    const result = describeResult({ problem: p, correct: true, userAnswer: 13 }, 2, 4);
    const updated = updateProfileProgress(profile, [result]);
    assert.ok(updated.progress?.badges?.includes('💪 Nevzdávam sa'));
    assert.equal(updated.progress?.sessionHistory?.[0].results[0].support, 'solution');
    assert.equal(createRecommendedProblemsFromProgress(updated.progress)[0].expression, '8 + 2');
    assert.equal(updated.progress?.lastSessionStars, 3);
});

test('hints respond to a likely missed carry, borrow and incorrect operation', () => {
    const add = { ...p, expression: '47 + 38', result: 85 };
    assert.match(mistakeHint(add, '75'), /7 \+ 8/);
    assert.equal(mistakeHint(add, '85'), '');
    assert.match(mistakeHint({ ...p, expression: '52 - 18', result: 34 }, '44'), /Rozmeň/);
    assert.match(mistakeHint({ ...p, expression: '7 * 8', result: 56 }, '15'), /skupín/);
    assert.match(mistakeHint({ ...p, expression: '56 / 8', result: 7 }, '6'), /6 × 8/);
});

test('parent report separates successful retries, guided and missed questions', () => {
    const item = { problem: { ...p, schoolTopic: 'addition' as const }, correct: true, userAnswer: 13 };
    assert.deepEqual(topicReport([describeResult(item, 1, 0), describeResult(item, 0, 2),
        describeResult({ ...item, correct: false }, 1, 0)]),
        [{ title: 'Sčítanie', alone: 1, helped: 1, missed: 1 }]);
});

test('speech preferences preserve old profile choices and allow all four combinations', () => {
    const profile = { id: 'old', name: 'Ela', settings: DEFAULT_SETTINGS };
    for (const voice of [true, false]) {
        assert.deepEqual(speechPreferences({ ...profile, voice }), { readingVoice: voice, praiseVoice: voice });
        for (const readingVoice of [true, false]) {
            assert.equal(speechPreferences({ ...profile, voice, readingVoice }).praiseVoice, voice);
            for (const praiseVoice of [true, false]) {
                assert.deepEqual(speechPreferences({ ...profile, voice, readingVoice, praiseVoice }), { readingVoice, praiseVoice });
            }
        }
    }
});
