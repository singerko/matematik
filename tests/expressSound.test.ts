import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hear, sample } from '../src/components/express/sound';
import { createWorld, key } from '../src/lib/express/world';

test('seven quiet original effects have finite samples and soft boundaries', () => {
    for (const effect of ['wheels', 'bridge', 'whistle', 'bird', 'river', 'falls', 'register'] as const) {
        const data = sample(effect, 44100);
        assert.ok(
            data.every((value) => Math.abs(value) < 0.15),
            effect
        );
        assert.ok(
            data.some((value) => Math.abs(value) > 0.005),
            effect
        );
        assert.ok(Math.abs(data[0]) < 0.001 && Math.abs(data[data.length - 1]) < 0.001, effect);
    }
});

test('water and birds follow the visible area and daylight', () => {
    const w = createWorld('grade1', ['addition'], 4);
    w.tiles[1][1] = 'river';
    w.tiles[1][2] = 'grass';
    const scene = new Map([
        ['1,1', 'falls'],
        ['2,1', 'bird'],
    ] as const);
    const at = (x: number, night = false) => hear(w, scene, { x, y: 1, zoom: 50 }, 40, 40, night, 0);
    assert.deepEqual(at(1), { river: true, falls: true, bird: false });
    assert.deepEqual(at(2), { river: false, falls: false, bird: true });
    assert.equal(at(2, true).bird, false);
    scene.delete('1,1');
    assert.deepEqual(at(1), { river: true, falls: false, bird: false });
});
