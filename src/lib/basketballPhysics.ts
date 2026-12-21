export interface BallState { x: number; y: number; vx: number; vy: number; rotation: number; }
export interface ShotConfig { angle: number; power: number; wind: number; startX?: number; }
export interface BasketballProgress { balls: number; shots: number; baskets: number; bonusRounds: number; }

export const createShot = ({ angle, power, startX = 76 }: ShotConfig): BallState => {
  const radians = angle * Math.PI / 180;
  const speed = 250 + power * 4.7;
  return { x: startX, y: 340, vx: Math.cos(radians) * speed, vy: -Math.sin(radians) * speed, rotation: 0 };
};

export const stepBall = (ball: BallState, wind: number, dt: number): BallState => {
  const relativeVx = ball.vx + wind * 34;
  const dragX = -0.00038 * Math.abs(relativeVx) * relativeVx;
  const dragY = -0.00012 * Math.abs(ball.vy) * ball.vy;
  const vx = ball.vx + dragX * dt;
  const vy = ball.vy + (510 + dragY) * dt;
  return {
    x: ball.x + vx * dt,
    y: ball.y + vy * dt,
    vx,
    vy,
    rotation: ball.rotation + vx * dt * 0.018,
  };
};

export const crossedHoop = (before: BallState, after: BallState, hoopX: number, hoopY: number) => {
  if (before.y > hoopY || after.y < hoopY || after.vy <= 0) return false;
  const t = (hoopY - before.y) / Math.max(0.0001, after.y - before.y);
  const crossingX = before.x + (after.x - before.x) * t;
  return crossingX > hoopX - 22 && crossingX < hoopX + 22;
};

export const hoop = { x: 650, y: 215 };
const radius = 13;
export const shotRate = 120;

// Preview, replay and scoring all use the same fixed time steps.
export function simulateThrow(config: ShotConfig) {
  let ball = createShot(config);
  const frames = [ball];
  let scored = false;
  let board = false;
  let rim = false;
  let high = ball.y;
  for (let i = 0; i < shotRate * 5; i++) {
    let next = stepBall(ball, config.wind, 1 / shotRate);
    high = Math.min(high, next.y);
    if (next.x + radius >= 684 && ball.x + radius < 684 && next.y > 135 && next.y < 240) {
      next = { ...next, x: 684 - radius, vx: -Math.abs(next.vx) * .62, rotation: next.rotation + .8 };
      board = true;
    }
    for (const x of [hoop.x - 28, hoop.x + 28]) {
      const dx = next.x - x, dy = next.y - hoop.y;
      const d = Math.hypot(dx, dy);
      if (d <= 0 || d >= radius + 5 || ball.vy <= -80) continue;
      const nx = dx / d, ny = dy / d;
      const along = next.vx * nx + next.vy * ny;
      if (along < 0) {
        rim = true;
        next = { ...next, x: x + nx * (radius + 5), y: hoop.y + ny * (radius + 5),
          vx: (next.vx - 1.65 * along * nx) * .82, vy: (next.vy - 1.65 * along * ny) * .82 };
      }
    }
    if (crossedHoop(ball, next, hoop.x, hoop.y)) scored = true;
    frames.push(next);
    ball = next;
    if (ball.y >= 367 || ball.x > 780 || ball.x < -20) break;
  }
  const tip = high > hoop.y - 20 ? 'Skús vyšší oblúk.'
    : board || ball.x > hoop.x ? 'Skús ubrať silu.'
    : config.power >= 98 ? 'Skús uhol bližšie k 45°.' : 'Skús pridať silu.';
  return { frames, scored, tip, clean: scored && !board && !rim };
}

// Search outward in slider steps to suggest only one change at a time.
export function coachThrow(config: ShotConfig) {
  for (let distance = 1; distance <= 47; distance++) {
    for (let da = Math.max(-22,-distance); da <= Math.min(distance,22); da++) {
      const angle = config.angle + da*2;
      if (angle < 28 || angle > 72) continue;
      const dp = (distance - Math.abs(da))*2;
      for (const power of dp ? [config.power+dp, config.power-dp] : [config.power]) {
        if (power < 50 || power > 100 || !simulateThrow({...config,angle,power}).scored) continue;
        return da ? 'Skús nastaviť výšku na ' + angle + '°.' : 'Skús nastaviť silu na ' + power + ' %.';
      }
    }
  }
  return 'Skús iný oblúk.';
}
