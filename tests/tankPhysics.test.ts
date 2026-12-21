import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain, digCrater, groundAt, tankPose, tankScale, tankShot, trajectory, type Aim } from '../src/lib/tankPhysics';

const terrain = createTerrain();
const low: Aim = {start:15, from:0, wind:0, angle:20, power:65};
const high: Aim = {...low, angle:45, power:70};

test('mirrored tanks and wind follow the same trajectory, preview ends at the impact', () => {
  const aim = {...low, angle:45, power:60, wind:2};
  const shot = tankShot(terrain,aim,0,85);
  const mirror = tankShot(terrain,{...aim, start:85, from:1, wind:-2},0,15);
  assert.ok(Math.abs(shot.impact + mirror.impact - 100) < 1e-8);
  assert.ok(shot.impact > tankShot(terrain,{...aim,wind:-2},0,85).impact);
  const {points} = trajectory(terrain,aim,85);
  assert.deepEqual(points.at(-1), {x:shot.impact,y:shot.height});
  assert.equal(shot.height,groundAt(terrain,shot.impact));
  assert.equal(tankShot(terrain,high,0,85).damage,50);
  // With the smaller tank's lower muzzle, power 60 lands outside the blast radius.
  assert.equal(tankShot(terrain,aim,1,85).damage,0);
  assert.equal(tankShot(terrain,{...aim,power:62},1,85).damage,20);
});

test('the ridge stops low shots and shields a nearby tank from splash until breached', () => {
  const first = tankShot(terrain,low,2,55);
  assert.ok(first.impact < 50 && 55-first.impact < 10);
  assert.equal(first.damage,0);
  const cut = digCrater(terrain,first);
  assert.ok(tankShot(cut,low,2,85).impact > 60);
  assert.equal(tankShot(terrain,high,2,85).damage,100);
});

test('stronger ammo removes a wider and deeper section and a tank can shelter inside', () => {
  const shot = tankShot(terrain,high,2,85);
  let width = 0, depth = 0;
  for (const ammo of [0,1,2] as const) {
    const cut = digCrater(terrain,{...shot,ammo});
    const changed = cut.filter((y,i)=>y<terrain[i]).length;
    const drop = groundAt(terrain,shot.impact)-groundAt(cut,shot.impact);
    assert.ok(changed>width && drop>depth);
    width = changed;
    depth = drop;
  }
  const cover = digCrater(terrain,shot);
  assert.ok(tankPose(cover,85).base+69*tankScale/8 < tankPose(terrain,85).base);
  assert.ok(tankShot(cover,high,2,85).damage < shot.damage);
  assert.deepEqual(terrain,createTerrain());
  assert.equal(Math.min(...digCrater(cover,shot)),1);
});

test('overshooting the field does not cause damage or carve a crater at the edge', () => {
  const shot = tankShot(terrain,{...high,power:100},2,95);
  assert.ok(shot.missedField);
  assert.equal(shot.damage,0);
  assert.deepEqual(digCrater(terrain,shot),terrain);
});
