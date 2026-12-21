import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const gameSessionSource = readFileSync('src/components/GameSession.tsx', 'utf8');
const numericKeypad = readFileSync('src/components/NumericKeypad.tsx', 'utf8');
const lattice = readFileSync('src/components/IndianMultiplicationSession.tsx', 'utf8');

test('game keypad does not render blank placeholder keys', () => {
    for (const source of [gameSessionSource, numericKeypad]) {
        assert.doesNotMatch(source, /key.*blank/i);
        assert.doesNotMatch(source, /opacity:\s*0\.2/);
        assert.doesNotMatch(source, /\?\s*''\s*:\s*['"`]-['"`]/);
    }
});

test('step keypads keep a full action row without gaps', () => {
    assert.match(numericKeypad, /onInput\('DEL'\)[\s\S]*digit\('0'\)[\s\S]*children \?\?/);
    const stepKeys = gameSessionSource.split('<NumericKeypad')[1].split('</NumericKeypad>')[0];
    assert.match(stepKeys, /setLargeMulActiveField/);
    assert.match(stepKeys, /setIndianActiveField/);
    assert.match(stepKeys, /keypad-submit col-span-3/);
});

test('lattice uses the standard numeric keypad with its default submit key', () => {
    assert.match(lattice, /<NumericKeypad/);
    assert.doesNotMatch(lattice, /<\/NumericKeypad>/);
});
