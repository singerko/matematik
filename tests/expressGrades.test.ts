import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeGrade, forRegion, visitableGrades } from '../src/lib/express/grades';
import { permissions } from '../src/lib/express/topics';
import { resolveProfileConstraints } from '../src/lib/profileConstraints';
import { createDefaultSchoolSettings } from '../src/lib/schoolRules';
import { DEFAULT_SETTINGS, type Profile } from '../src/lib/types';

const child: Profile = {
    id: 'ela',
    name: 'Ela',
    mode: 'school',
    settings: DEFAULT_SETTINGS,
    schoolSettings: {
        ...createDefaultSchoolSettings('grade3'),
        enabledTopics: ['multiplication'],
        multiplicationTables: [3, 7],
        problemCount: 5,
        challengeTopics: ['multiplication'],
    },
};

test('a visit uses the exact archived curriculum without replacing the parent grade', () => {
    const fifth = changeGrade(child, 'grade5');
    const before = structuredClone(fifth);
    const visit = forRegion(fifth, 'grade3')!;
    assert.deepEqual(visitableGrades(fifth), ['grade3', 'grade5']);
    assert.deepEqual(resolveProfileConstraints(visit), resolveProfileConstraints(child));
    assert.deepEqual(permissions(visit), { region: 'grade3', topics: ['multiplication'] });
    assert.deepEqual(fifth, before);
    assert.ok(permissions(fifth).topics.includes('division'));
    assert.equal(forRegion(fifth, 'grade4'), undefined);
    assert.equal(forRegion(fifth, 'custom'), undefined);
});

test('editing older permissions preserves an empty selection and never exposes a higher grade', () => {
    const fourth = changeGrade(child, 'grade4');
    const third = changeGrade(fourth, 'grade3');
    assert.equal(forRegion(third, 'grade4'), undefined);
    assert.deepEqual(visitableGrades(third), ['grade3']);
    const edited = { ...third, schoolSettings: { ...third.schoolSettings!, enabledTopics: [] } };
    const again = changeGrade(JSON.parse(JSON.stringify(edited)), 'grade4');
    assert.deepEqual(again.schoolSettings, JSON.parse(JSON.stringify(fourth.schoolSettings)));
    assert.deepEqual(permissions(forRegion(again, 'grade3')!).topics, []);
    assert.deepEqual(changeGrade(again, 'grade3').schoolSettings?.enabledTopics, []);
});

test('custom profiles cannot access school worlds through archived settings', () => {
    const custom: Profile = { ...changeGrade(child, 'grade5'), mode: 'custom' };
    assert.deepEqual(visitableGrades(custom), []);
    assert.equal(forRegion(custom, 'grade3'), undefined);
    assert.equal(forRegion(custom, 'custom'), custom);
    assert.equal(changeGrade(custom, 'grade2'), custom);
});
