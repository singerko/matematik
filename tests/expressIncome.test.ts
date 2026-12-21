import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, key } from '../src/lib/express/world';
import { dailyIncome, nextIncome, reserve, settleIncome } from '../src/lib/express/income';
import { post, postPractice } from '../src/lib/express/economy';

const hour = 3600000;
const practice = { id: 'practice-1', amount: 80, time: 0, label: 'Počítanie' };

function line() {
    const w = createWorld('grade1', ['addition'], 1);
    const home = w.cities[0];
    for (let i = 1; i <= 3; i++) {
        const point = { x: home.x, y: home.y - i };
        w.tracks[key(point)] = { ...point, material: 'wood', shape: 'straight', rotation: 0 };
    }
    return w;
}

test('income follows working routes and changes only for the time after an upgrade', () => {
    const w = line();
    postPractice(w.wallet, practice);
    const track = Object.values(w.tracks)[0];
    track.rotation = 1;
    assert.equal(nextIncome(w), Infinity);
    assert.equal(settleIncome(w, 24 * hour), 0);
    track.rotation = 0;
    assert.equal(dailyIncome(w), 3);
    assert.equal(settleIncome(w, 28 * hour), 0);
    track.material = 'steel';
    w.cities[1].growth = { correct: 10, days: ['today'], deliveries: 0, examples: [] };
    assert.equal(dailyIncome(w), 6);
    assert.equal(nextIncome(w), 30 * hour);
    assert.equal(settleIncome(w, 30 * hour), 1);
});

test('fractional income survives reloads, frequent visits and clock rollback', () => {
    const w = line();
    postPractice(w.wallet, practice);
    for (let i = 1; i < 8; i++) assert.equal(settleIncome(w, i * hour), 0);
    const saved = structuredClone(w);
    assert.equal(settleIncome(saved, hour), 0);
    assert.equal(settleIncome(saved, 8 * hour), 1);
    assert.equal(settleIncome(saved, 8 * hour), 0);
    assert.equal(reserve(saved), 9);
    assert.equal(saved.wallet.coins, 281);
});

test('waiting and bonuses cannot replenish the reserve or bank time for later', () => {
    const w = line();
    post(w.wallet, { ...practice, id: 'order-1' });
    assert.equal(settleIncome(w, hour), 0);
    assert.equal(reserve(w), 0);
    postPractice(w.wallet, { ...practice, amount: 800 });
    assert.equal(reserve(w), 48);
    const vacation = 2000 * hour;
    assert.equal(settleIncome(w, vacation), 48);
    assert.equal(postPractice(w.wallet, practice), false);
    assert.equal(settleIncome(w, 2 * vacation), 0);
    assert.equal(nextIncome(w), Infinity);
    postPractice(w.wallet, { ...practice, id: 'express:2', amount: 8 });
    assert.equal(nextIncome(w), 2 * vacation + 8 * hour);
});
