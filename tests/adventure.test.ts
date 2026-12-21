import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, adventureStages, approach, leap, newRunner, trail } from '../src/lib/adventure';

test('adventure assigns every exercise once and each trail is passable with single jumps', () => {
    for (const count of [1, 5, 10, 20, 50]) {
        let total = 0;
        for (const stage of adventureStages(count)) {
            assert.equal(stage.offset, total);
            assert.ok(stage.amount > 0 && stage.amount <= 3);
            total += stage.amount;
            for (const seed of [0,1,2]) {
                const path = trail(stage,seed);
                const r = newRunner();
                for (let i=0; i<1200 && r.x<path.finish; i++) {
                    const gap = approach(r,path);
                    if (!r.vy && (r.blocked || (gap && !gap.spring && gap.start-r.x <= 54))) leap(r);
                    advance(r,path,1/30);
                }
                assert.equal(r.retries.size,0,path.name);
                assert.equal(r.x,path.finish,path.name);
                assert.equal(r.collected,stage.amount);
                assert.ok(r.stars.size > 0);
            }
        }
        assert.equal(total, count);
    }
});

test('third jump needs landing, moving back never counts a token twice', () => {
    const path = trail(adventureStages(5)[0]);
    const r = newRunner();
    for (let i = 0; i < 40; i++) advance(r, path, .05);
    assert.ok(r.blocked);
    assert.equal(r.collected, 1);
    r.direction = -1;
    leap(r);
    advance(r, path, .05);
    leap(r);
    advance(r, path, .05);
    const velocity = r.vy;
    leap(r);
    assert.equal(r.vy, velocity);
    for (let i = 0; i < 50; i++) advance(r, path, .05);
    assert.equal(r.collected, 1);
    assert.equal(r.jumps, 0);
});

test('water returns to the bank, a warp returns to the start, both protect the next attempt', () => {
    for (const stage of adventureStages(5)) {
        const path = trail(stage);
        const r = newRunner();
        const pit = path.gaps[0];
        r.x = pit.start-100;
        advance(r,path,.05);
        for (let i=0; i<60 && !r.fall; i++) advance(r,path,.04);
        assert.equal(r.fall, pit);
        const stars = [...r.stars];
        const collected = r.collected;
        const fallingSpeed = r.vy;
        leap(r);
        assert.equal(r.vy,fallingSpeed);
        while (r.fall) advance(r,path,.04);
        const expected = pit.kind === 'warp' ? 65 : pit.start-80;
        assert.ok(Math.abs(r.x-expected)<10);
        assert.equal(r.collected,collected);
        assert.deepEqual([...r.stars],stars);
        for (let i=0;i<100;i++) advance(r,path,.04);
        assert.equal(r.x,pit.start-18);
        assert.ok(r.blocked);
        leap(r);
        for (let i=0;i<25;i++) advance(r,path,.04);
        assert.ok(r.x>pit.end);
        assert.equal(r.fall,null);
    }
});

test('each gate has a different course and the spring carries a runner over a wide lake', () => {
    const paths = adventureStages(50).map(s=>trail(s));
    assert.equal(new Set(paths.map(p=>JSON.stringify([p.logs,p.gaps]))).size,paths.length);
    assert.ok(paths.some(p=>p.finish>4000));
    const path = paths[1];
    const lake = path.gaps.find(g=>g.spring)!;
    const r = newRunner();
    r.x = lake.start-45;
    for (let i=0;i<40;i++) advance(r,path,.04);
    assert.ok(r.x>lake.end);
    assert.equal(r.retries.size,0);
});

test('after missed jumps even a runner who waits for every stop can finish', () => {
    for (const stage of adventureStages(50)) for (const seed of [0,1,2]) {
        const path = trail(stage,seed);
        const r = newRunner();
        for (let i=0; i<1800 && r.x<path.finish; i++) {
            if (r.blocked && !r.vy) leap(r);
            advance(r,path,1/30);
        }
        assert.equal(r.x,path.finish,path.name);
        assert.equal(r.collected,stage.amount);
    }
});
