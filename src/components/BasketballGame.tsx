import React, { useEffect, useRef, useState } from 'react';
import { Home, RotateCcw, Wind } from 'lucide-react';
import CelebrationEffect from './CelebrationEffect';
import { createShot, crossedHoop, stepBall, type BallState, type BasketballProgress } from '../lib/basketballPhysics';

interface Props {
  progress: BasketballProgress;
  onProgressChange: React.Dispatch<React.SetStateAction<BasketballProgress>>;
  bonusBalls: number;
  onBonusBallsConsumed: () => void;
  onEarnMore: () => void;
  onFinish: () => void;
}

const WIDTH = 760;
const HEIGHT = 430;
const HOOP_X = 650;
const HOOP_Y = 215;
const BALL_R = 13;
const windLabel = (wind: number) => wind <= 1 ? 'slabý' : wind === 2 ? 'stredný' : 'silný';
const randomWind = () => 1 + Math.floor(Math.random() * 3);
const randomShooterX = (previous?: number) => {
  const positions = [54, 105, 160, 215];
  const alternatives = previous == null ? positions : positions.filter(position => position !== previous);
  return alternatives[Math.floor(Math.random() * alternatives.length)];
};

const BasketballGame: React.FC<Props> = ({ progress, onProgressChange, bonusBalls, onBonusBallsConsumed, onEarnMore, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef(0);
  const [angle, setAngle] = useState(48);
  const [power, setPower] = useState(82);
  const [wind, setWind] = useState(randomWind);
  const [shooterX, setShooterX] = useState(randomShooterX);
  const [ball, setBall] = useState<BallState | null>(null);
  const [trail, setTrail] = useState<{ x: number; y: number }[]>([]);
  const [message, setMessage] = useState('Nastav výšku a silu hodu. Pozor na vietor!');
  const [celebrate, setCelebrate] = useState(0);
  const inFlight = ball !== null;

  useEffect(() => {
    if (bonusBalls <= 0) return;
    onProgressChange(value => ({ ...value, balls: value.balls + bonusBalls }));
    onBonusBallsConsumed();
    setMessage(`Výborne! Získal si ${bonusBalls} nové lopty.`);
  }, [bonusBalls, onBonusBallsConsumed, onProgressChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, '#5b21b6'); sky.addColorStop(.56, '#be185d'); sky.addColorStop(1, '#172554');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = 'rgba(15,23,42,.45)';
    for (let x = 0; x < WIDTH; x += 58) ctx.fillRect(x, 180 + (x % 4) * 12, 48, 170);
    ctx.fillStyle = '#334155'; ctx.fillRect(0, 350, WIDTH, 80);
    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2;
    for (let x = 0; x < WIDTH; x += 44) { ctx.beginPath(); ctx.moveTo(x, 350); ctx.lineTo(x + 25, HEIGHT); ctx.stroke(); }
    // player
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(shooterX, 300, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(shooterX, 322); ctx.lineTo(shooterX, 365); ctx.moveTo(shooterX, 340); ctx.lineTo(shooterX + 26, 322); ctx.stroke();
    // basket and net
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(690, 165); ctx.lineTo(690, 350); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(684, 135, 12, 100);
    ctx.strokeStyle = '#f97316'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(HOOP_X - 28, HOOP_Y); ctx.lineTo(HOOP_X + 28, HOOP_Y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(HOOP_X - 24, HOOP_Y + 4); ctx.lineTo(HOOP_X - 13, HOOP_Y + 42); ctx.lineTo(HOOP_X + 13, HOOP_Y + 42); ctx.lineTo(HOOP_X + 24, HOOP_Y + 4); ctx.stroke();
    // aim vector when idle
    if (!ball) {
      const rad = angle * Math.PI / 180;
      const len = 55 + power * .85;
      const startX = shooterX + 8;
      const ex = startX + Math.cos(rad) * len, ey = 340 - Math.sin(rad) * len;
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(startX, 340); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(ex, ey, 8, 0, Math.PI * 2); ctx.fill();
    }
    trail.forEach((point, index) => { ctx.fillStyle = `rgba(254,240,138,${index / trail.length * .5})`; ctx.beginPath(); ctx.arc(point.x, point.y, 2.5, 0, Math.PI * 2); ctx.fill(); });
    const shown = ball ?? { x: shooterX + 8, y: 340, rotation: 0 };
    ctx.save(); ctx.translate(shown.x, shown.y); ctx.rotate(shown.rotation);
    ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#431407'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-BALL_R, 0); ctx.lineTo(BALL_R, 0); ctx.moveTo(0, -BALL_R); ctx.bezierCurveTo(-7, -5, -7, 5, 0, BALL_R); ctx.stroke(); ctx.restore();
  }, [ball, trail, angle, power, shooterX]);

  const finishShot = (scored: boolean) => {
    cancelAnimationFrame(animationRef.current);
    const next = { ...progress, balls: Math.max(0, progress.balls - 1), shots: progress.shots + 1, baskets: progress.baskets + (scored ? 1 : 0) };
    onProgressChange(next);
    setBall(null);
    if (scored) {
      setMessage(`KÔŠ! Paráda! Teraz hádžeš z nového miesta.`);
      setCelebrate(value => value + 1);
      setShooterX(previous => randomShooterX(previous));
    }
    else setMessage('Dobrý pokus! Pozri na stopu lopty a skús upraviť hod.');
    setWind(randomWind());
  };

  const throwBall = () => {
    if (inFlight || progress.balls <= 0) return;
    let current = createShot({ angle, power, wind, startX: shooterX + 8 });
    let last = performance.now();
    let scored = false;
    setTrail([]); setBall(current); setMessage('Lopta letí… vietor ju tlačí späť!');
    const frame = (now: number) => {
      const elapsed = Math.min(.032, (now - last) / 1000); last = now;
      let remaining = elapsed;
      while (remaining > 0) {
        const dt = Math.min(1 / 120, remaining);
        let next = stepBall(current, wind, dt);
        // Backboard and rim have a small, damped bounce so near misses look natural.
        if (next.x + BALL_R >= 684 && current.x + BALL_R < 684 && next.y > 135 && next.y < 240) {
          next = { ...next, x: 684 - BALL_R, vx: -Math.abs(next.vx) * .62, rotation: next.rotation + .8 };
        }
        for (const rimX of [HOOP_X - 28, HOOP_X + 28]) {
          const dx = next.x - rimX, dy = next.y - HOOP_Y;
          const distance = Math.hypot(dx, dy);
          if (distance > 0 && distance < BALL_R + 5 && current.vy > -80) {
            const nx = dx / distance, ny = dy / distance;
            const alongNormal = next.vx * nx + next.vy * ny;
            if (alongNormal < 0) next = { ...next, x: rimX + nx * (BALL_R + 5), y: HOOP_Y + ny * (BALL_R + 5), vx: (next.vx - 1.65 * alongNormal * nx) * .82, vy: (next.vy - 1.65 * alongNormal * ny) * .82 };
          }
        }
        if (!scored && crossedHoop(current, next, HOOP_X, HOOP_Y)) scored = true;
        current = next; remaining -= dt;
      }
      setBall(current);
      setTrail(points => [...points.slice(-38), { x: current.x, y: current.y }]);
      if (current.y >= 350 || current.x > WIDTH + 20 || current.x < -20) { finishShot(scored); return; }
      animationRef.current = requestAnimationFrame(frame);
    };
    animationRef.current = requestAnimationFrame(frame);
  };

  useEffect(() => () => cancelAnimationFrame(animationRef.current), []);
  const ended = progress.balls <= 0 && !inFlight;

  return <div className="basketball-game">
    {celebrate > 0 && <CelebrationEffect key={celebrate} variant="confetti" />}
    <div className="basketball-topbar"><strong>🏀 {progress.balls} {progress.balls === 1 ? 'lopta' : 'lopty'}</strong><strong>Koše: {progress.baskets} z {progress.shots}</strong></div>
    <div className={`wind-display wind-${wind}`}><Wind size={27} /><span>← {windLabel(wind)} protivietor</span><b>{'←'.repeat(wind)}</b></div>
    <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="basketball-canvas" aria-label="Basketbalové ihrisko" />
    <div className="basketball-message" role="status">{message}</div>
    {!ended ? <div className="basketball-controls">
      <label><span>Výška hodu</span><b>{angle < 42 ? 'nižšie' : angle > 58 ? 'vyššie' : 'stredne'}</b><input disabled={inFlight} type="range" min="28" max="72" step="2" value={angle} onChange={e => setAngle(Number(e.target.value))} /></label>
      <label><span>Sila hodu</span><b>{power < 68 ? 'slabšie' : power > 86 ? 'silnejšie' : 'stredne'}</b><input disabled={inFlight} type="range" min="50" max="100" step="2" value={power} onChange={e => setPower(Number(e.target.value))} /></label>
      <button type="button" className="btn basketball-throw" disabled={inFlight} onClick={throwBall}>🏀 HODIŤ</button>
    </div> : <div className="basketball-finish">
      <h2>Dal si {progress.baskets} z {progress.shots} košov</h2>
      {progress.bonusRounds < 2 && <button type="button" className="btn btn-primary" onClick={onEarnMore}><RotateCcw size={20} /> Vypočítať 3 príklady<br />a získať 3 lopty</button>}
      <button type="button" className="btn" onClick={onFinish}><Home size={20} /> Späť na začiatok</button>
    </div>}
  </div>;
};

export default BasketballGame;
