export type Ammo = 0 | 1 | 2;
export const ammoTypes = [
  { name: 'Iskra', price: 20, direct: 50, splash: 15, radius: 7, craterWidth: 11, depth: 3.5, color: '#69eaff' },
  { name: 'Blesk', price: 40, direct: 75, splash: 20, radius: 12, craterWidth: 16, depth: 6, color: '#ffcf4f' },
  { name: 'Kométa', price: 60, direct: 100, splash: 30, radius: 18, craterWidth: 22, depth: 9, color: '#ff8ae8' },
] as const;

export interface Shot {
  from: 0 | 1;
  start: number;
  impact: number;
  height: number;
  ammo: Ammo;
  angle: number;
  power: number;
  wind: number;
  damage: number;
  missedField: boolean;
}

// One world unit is 1% of the field width. Sample every half unit.
export const tankScale = .48;
// Dimensions in the Rover drawing, converted to field units.
const unit = tankScale / 8;
const halfTrack = 30 * unit;
export const moveLimits = [{ min: 3, max: 47 }, { min: 53, max: 97 }] as const;
const clampX = (x: number) => Math.min(100, Math.max(0, x));

// Both players start with the same cover. Leave room below the valleys for craters.
export function createTerrain() {
  const anchors = [[0, 7], [8, 12], [15, 10], [26, 4], [36, 12], [41, 9], [50, 19]];
  return Array.from({length: 201}, (_, i) => {
    const x = Math.min(i, 200-i) / 2;
    const j = anchors.findIndex(([end]) => x <= end);
    if (!j) return anchors[0][1];
    const [left, start] = anchors[j-1];
    const [right, end] = anchors[j];
    const blend = (1 - Math.cos(Math.PI * (x-left) / (right-left))) / 2;
    return Math.round((start + (end-start)*blend) * 100) / 100;
  });
}

export function groundAt(terrain: number[], x: number) {
  const at = clampX(x)*2;
  const i = Math.floor(at);
  return terrain[i] + (terrain[Math.ceil(at)] - terrain[i]) * (at-i);
}

export function tankPose(terrain: number[], x: number) {
  const left = groundAt(terrain, x-halfTrack);
  const right = groundAt(terrain, x+halfTrack);
  const slope = Math.atan2(right-left, 2*halfTrack);
  const base = Math.max(groundAt(terrain,x), (left+right)/2);
  return { base, slope };
}

export function digCrater(terrain: number[], shot: Shot) {
  if (shot.missedField) return terrain;
  const { craterWidth, depth } = ammoTypes[shot.ammo];
  return terrain.map((y,i) => {
    const distance = Math.abs(i - 2*shot.impact) / craterWidth;
    if (distance >= 1) return y;
    const cut = depth * (1 + Math.cos(distance*Math.PI)) / 2;
    return Math.max(1, Math.round((y-cut)*100)/100);
  });
}

export interface Aim {
  start: number;
  from: 0 | 1;
  angle: number;
  power: number;
  wind: number;
}

export function trajectory(terrain: number[], aim: Aim, target: number) {
  const {start, from, angle, power, wind} = aim;
  const direction = from === 0 ? 1 : -1;
  const rad = angle * Math.PI / 180;
  const {base, slope} = tankPose(terrain, start);
  const enemy = tankPose(terrain, target);
  // Pivot follows the chassis, while the barrel angle is relative to the horizon.
  const cos = Math.cos(enemy.slope), sin = Math.sin(enemy.slope);
  const pivotX = start + (direction*8*Math.cos(slope) - 49*Math.sin(slope))*unit;
  const pivotY = base + (direction*8*Math.sin(slope) + 49*Math.cos(slope))*unit;
  const x0 = pivotX + direction * 57*unit*Math.cos(rad);
  const y0 = pivotY + 57*unit*Math.sin(rad);
  const vx = direction*Math.cos(rad)*power*.356;
  const vy = Math.sin(rad)*power*.356;
  const points = [];
  // Also check the barrel so a tank cannot fire through the wall of its own crater.
  for (let i = -20; i < 1200; i++) {
    const t = i/100;
    const x = i < 0 ? x0+(x0-pivotX)*i/20 : x0 + vx*t + wind*.018*t*t;
    const y = i < 0 ? y0+(y0-pivotY)*i/20 : y0 + vy*t - 4.8*t*t;
    const floor = groundAt(terrain,x);
    const missedField = x < 0 || x > 100;
    // Rotate back into the target's local coordinates. The flag is not a hit.
    const dx = x-target, dy = y-enemy.base;
    const across = Math.abs(dx*cos + dy*sin) / unit;
    const up = (dy*cos - dx*sin) / unit;
    const direct = !missedField && y > floor && up >= 0
      && ((up <= 40 && across <= 40) || (up <= 69 && across <= 24));
    const point = {x: clampX(x), y: Math.max(floor,y)};
    if (i >= 0 || direct || y <= floor || missedField) points.push(point);
    if (direct || y <= floor || missedField) return { points, direct, missedField, impact: point };
  }
  throw new Error('Unfinished trajectory');
}

function blocked(terrain: number[], impact: {x:number; y:number}, target: number, height: number) {
  const steps = Math.ceil(Math.abs(target-impact.x)*4);
  for (let i=1; i<steps; i++) {
    const f = i/steps;
    if (groundAt(terrain, impact.x + (target-impact.x)*f) > impact.y + 1 + (height-impact.y-1)*f) return true;
  }
  return false;
}

export function tankShot(terrain: number[], aim: Aim, ammo: Ammo, target: number): Shot {
  const {impact, direct, missedField} = trajectory(terrain, aim, target);
  const type = ammoTypes[ammo];
  const height = tankPose(terrain,target).base + 36*unit;
  const distance = Math.hypot(target-impact.x, height-impact.y);
  const splash = !missedField && distance <= type.radius && !blocked(terrain,impact,target,height);
  const damage = direct ? type.direct : splash ? type.splash : 0;
  return { ...aim, ammo, impact: impact.x, height: impact.y, damage, missedField };
}
