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
