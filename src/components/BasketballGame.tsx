import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Home, RotateCcw, Wind } from 'lucide-react';
import CelebrationEffect from './CelebrationEffect';
import BasketCourt from './BasketCourt';
import './Arcade.css';
import { coachThrow, simulateThrow, shotRate, type BallState, type BasketballProgress } from '../lib/basketballPhysics';

interface Props {
  progress: BasketballProgress;
  onProgressChange: React.Dispatch<React.SetStateAction<BasketballProgress>>;
  bonusBalls: number;
  onBonusBallsConsumed: () => void;
  onEarnMore: () => void;
  onFinish: () => void;
}

const windLabel = (wind: number) => wind <= 1 ? 'slabý' : wind === 2 ? 'stredný' : 'silný';
const randomWind = () => 1 + Math.floor(Math.random() * 3);
const randomShooterX = (previous?: number) => {
  const positions = [54, 105, 160, 215];
  const alternatives = previous == null ? positions : positions.filter(position => position !== previous);
  return alternatives[Math.floor(Math.random() * alternatives.length)];
};

const BasketballGame: React.FC<Props> = ({ progress, onProgressChange, bonusBalls, onBonusBallsConsumed, onEarnMore, onFinish }) => {

  const animationRef = useRef(0);
  const [angle, setAngle] = useState(48);
  const [power, setPower] = useState(82);
  const [wind, setWind] = useState(randomWind);
  const [shooterX, setShooterX] = useState(randomShooterX);
  const [frame, setFrame] = useState<number | null>(null);
  const [last, setLast] = useState<BallState[]>();
  const [message, setMessage] = useState('Skús hod nanečisto. Lopta ti zostane!');
  const [celebrate, setCelebrate] = useState(0);
  const inFlight = frame !== null;
  const shot = useMemo(() => simulateThrow({ angle, power, wind, startX: shooterX + 40 }), [angle, power, wind, shooterX]);
  const attempts = useRef(0);
  const credited = useRef(false);

  useEffect(() => {
    if (bonusBalls <= 0 || credited.current) return;
    credited.current = true;
    onProgressChange(value => ({ ...value, balls: value.balls + bonusBalls }));
    onBonusBallsConsumed();
    setMessage(`Výborne! Získal si ${bonusBalls} nové lopty.`);
  }, [bonusBalls, onBonusBallsConsumed, onProgressChange]);

  const throwBall = (practice: boolean) => {
    if (inFlight || progress.balls <= 0) return;
    setFrame(0);
    setMessage(practice ? 'Skúšobný hod…' : 'Lopta letí…');
    const start = performance.now();
    const animate = (now: number) => {
      const index = Math.floor(Math.max(0, now - start) * shotRate / 1000);
      if (index < shot.frames.length) {
        setFrame(index);
        animationRef.current = requestAnimationFrame(animate);
        return;
      }
      setFrame(null);
      setLast(shot.frames);
      if (practice) {
        attempts.current++;
        const tip = () => attempts.current > 1
          ? coachThrow({ angle, power, wind, startX: shooterX + 40 })
          : shot.tip + ' Modrá čiara ukazuje tvoj hod.';
        setMessage(shot.scored ? 'Presne! Teraz skús hod za body.' : tip());
        return;
      }
      attempts.current = 0;
      onProgressChange(value => ({ ...value, balls: value.balls - 1, shots: value.shots + 1,
        baskets: value.baskets + Number(shot.scored) }));
      if (shot.scored) {
        setMessage(shot.clean ? 'Čistý kôš! Ani dotyk obruče!' : 'Kôš! Výborný hod!');
        setCelebrate(value => value + 1);
        setLast(undefined);
        setShooterX(previous => randomShooterX(previous));
        setWind(randomWind());
      } else setMessage('Dobrý pokus! ' + shot.tip);
    };
    animationRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => () => cancelAnimationFrame(animationRef.current), []);
  const ended = progress.balls <= 0 && !inFlight;
  return <div className="arcade basketball-game">
    {celebrate > 0 && <CelebrationEffect key={celebrate} variant="confetti" />}
    <div className="arcade-bar"><strong>🏀 Lopty {progress.balls}</strong><strong>Koše {progress.baskets} z {progress.shots}</strong></div>
    <div className="arena">
      <BasketCourt frames={shot.frames} frame={frame} last={last} scored={shot.scored}/>
      <div className="breeze"><Wind size={19}/> {windLabel(wind)} protivietor {'←'.repeat(wind)}</div>
    </div>
    <div className="arcade-panel">
      <strong role="status">{message}</strong>
      {!ended ? <>
        <label>Výška hodu <b>{angle}°</b><input disabled={inFlight} type="range" min="28" max="72" step="2" value={angle} onChange={e => setAngle(Number(e.target.value))} /></label>
        <label>Sila hodu <b>{power} %</b><input disabled={inFlight} type="range" min="50" max="100" step="2" value={power} onChange={e => setPower(Number(e.target.value))} /></label>
        <div className="arcade-actions">
          <button disabled={inFlight} onClick={() => throwBall(true)}>Nanečisto</button>
          <button className="gold" disabled={inFlight} onClick={() => throwBall(false)}>🏀 Hodiť</button>
        </div>
      </> : <>
        <h2>Koše {progress.baskets} z {progress.shots}</h2>
        {progress.bonusRounds < 2 && <button className="gold" onClick={onEarnMore}><RotateCcw size={20}/> Vypočítať 3 príklady a získať 3 lopty</button>}
        <button onClick={onFinish}><Home size={20}/> Späť na začiatok</button>
      </>}
    </div>
  </div>;
};

export default BasketballGame;
