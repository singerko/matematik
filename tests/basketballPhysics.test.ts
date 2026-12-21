import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateThrow, createShot, crossedHoop, stepBall } from '../src/lib/basketballPhysics';

test('stronger headwind shortens an otherwise identical shot', () => {
  const initial = createShot({ angle: 45, power: 80, wind: 1 });
  let weak = initial;
  let strong = initial;
  for (let index = 0; index < 120; index++) {
    weak = stepBall(weak, 1, 1 / 120);
    strong = stepBall(strong, 3, 1 / 120);
  }
  assert.ok(strong.x < weak.x);
});

test('basket only counts while the ball crosses the hoop downwards', () => {
  const above = { x: 650, y: 210, vx: 10, vy: 80, rotation: 0 };
  const below = { x: 651, y: 220, vx: 10, vy: 90, rotation: 0 };
  assert.equal(crossedHoop(above, below, 650, 215), true);
  assert.equal(crossedHoop({ ...below, vy: -90 }, { ...above, vy: -80 }, 650, 215), false);
});


test('every court position and headwind allows scoring with the game sliders', () => {
  for (const startX of [94, 145, 200, 255]) for (const wind of [1,2,3]) {
    let possible = false;
    for (let angle = 28; angle <= 72 && !possible; angle += 2)
      for (let power = 50; power <= 100 && !possible; power += 2)
        possible = simulateThrow({startX, angle, power, wind}).scored;
    assert.ok(possible, JSON.stringify({ startX, wind }));
  }
});
