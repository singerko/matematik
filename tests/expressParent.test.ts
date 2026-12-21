import { test } from 'node:test';
import assert from 'node:assert/strict';
import { learningSummary } from '../src/lib/express/parent';
import { earnings } from '../src/lib/express/economy';
import { DEFAULT_SETTINGS, type Profile, type TrainingResult } from '../src/lib/types';

const task: TrainingResult = {
    problem: { id: 'a', expression: '3 + 2', result: 5, steps: [], schoolTopic: 'addition' },
    userAnswer: 5, correct: true,
};

test('standard earnings remain the default and incorrect answers never receive a pace bonus', () => {
    const series = [task, { ...task, correct: false }];
    assert.equal(earnings(series), 8);
    assert.equal(earnings(series, 'calm'), 6);
    assert.equal(earnings(series, 'fast'), 12);
});

test('parent results separate worlds, include corrected mistakes and exclude follow-ups', () => {
    const now = new Date(2026, 11, 20, 12).getTime();
    const results = [
        { ...task, correct: false, userAnswer: 4 },
        { ...task, mistakes: 2 },
        { ...task, problem: { ...task.problem, isAdaptiveFollowUp: true } },
    ];
    const session = {
        id: 's', completedAt: new Date(now).toISOString(), results, totalProblems: 3, correctProblems: 2,
        express: { region: 'grade1' as const, coins: 8 },
    };
    const profile: Profile = {
        id: 'p', name: 'Ela', mode: 'school', settings: DEFAULT_SETTINGS,
        progress: { topics: {}, sessionsCompleted: 3, sessionHistory: [
            session,
            { ...session, id: 's2', completedAt: new Date(now - 86400000).toISOString() },
            { ...session, id: 's3', express: { region: 'grade2', coins: 8 } },
        ] },
    };
    const summary = learningSummary(profile, 'grade1', now);
    assert.equal(summary.total, 4);
    assert.equal(summary.correct, 2);
    assert.equal(summary.today, 2);
    assert.deepEqual(summary.errors, [['Sčítanie', 4]]);
});
