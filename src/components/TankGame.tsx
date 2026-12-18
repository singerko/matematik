import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Home, Shield, ShoppingCart, XCircle } from 'lucide-react';
import CelebrationEffect from './CelebrationEffect';
import { NearbyTank } from '../lib/nearbyTank';
import { type TankPeer } from './TankLobby';

type Phase = 'SHOP' | 'MOVE' | 'AIM' | 'OVER';
type Ammo = 0 | 1 | 2;
interface PlayerState { name: string; health: number; money: number; position: number; ammo: [number, number, number]; ready: boolean; mathEarned: number; }
interface GameState { players: [PlayerState, PlayerState]; turn: 0 | 1; phase: Phase; wind: number; winner: 0 | 1 | null; round: number; shotsInRound: 0 | 1; }
interface Shot { from: 0 | 1; start: number; impact: number; ammo: Ammo; }

const PRICES = [20, 40, 60];
const DIRECT_DAMAGE = [50, 75, 100];
const SPLASH_DAMAGE = [15, 20, 30];
const SPLASH_RADIUS = [7, 12, 18];
const randomWind = () => Math.floor(Math.random() * 7) - 3;
const initialState = (first: TankPeer, second: TankPeer): GameState => ({
  players: [
    { name: first.name, health: 100, money: first.money, position: 15, ammo: [1, 0, 0], ready: false, mathEarned: 0 },
    { name: second.name, health: 100, money: second.money, position: 85, ammo: [1, 0, 0], ready: false, mathEarned: 0 },
  ],
  turn: 0, phase: 'SHOP', wind: randomWind(), winner: null, round: 1, shotsInRound: 0,
});

const makeQuestions = (round: number) => Array.from({ length: 3 }, (_, index) => {
  const a = 3 + ((round * 7 + index * 5) % 17);
  const b = 2 + ((round * 3 + index * 4) % 9);
  return { text: `${a} + ${b} = ?`, answer: a + b };
});

const calculateImpact = (position: number, side: 0 | 1, angle: number, power: number, wind: number) => {
  const rad = angle * Math.PI / 180;
  let x = position, y = 0, vx = Math.cos(rad) * power * .37 * (side === 0 ? 1 : -1), vy = Math.sin(rad) * power * .37;
  for (let i = 0; i < 500; i++) { vx += wind * .0018; x += vx * .05; y += vy * .05; vy -= .48; if (i > 3 && y <= 0) break; }
  return Math.max(0, Math.min(100, x));
};

const TankGame: React.FC<{ local: TankPeer; peer: TankPeer; localMode: boolean; onExit: () => void }> = ({ local, peer, localMode, onExit }) => {
  const isHost = localMode || local.completedAt < peer.completedAt || (local.completedAt === peer.completedAt && local.name.localeCompare(peer.name) <= 0);
  const networkLocalIndex: 0 | 1 = isHost ? 0 : 1;
  const [game, setGame] = useState<GameState | null>(() => isHost ? initialState(local, peer) : null);
  const gameRef = useRef(game);
  useEffect(() => { gameRef.current = game; }, [game]);
  const [angle, setAngle] = useState(45); const [power, setPower] = useState(65); const [ammo, setAmmo] = useState<Ammo>(0);
  const [shot, setShot] = useState<Shot | null>(null);
  const [answers, setAnswers] = useState(['', '', '']);
  const [shopPlayer, setShopPlayer] = useState<0 | 1>(0);
  const [handoffTo, setHandoffTo] = useState<0 | 1 | null>(localMode ? 0 : null);
  const questions = useMemo(() => makeQuestions(game?.round ?? 1), [game?.round]);

  const broadcast = (state: GameState) => { setGame(state); gameRef.current = state; if (!localMode) void NearbyTank.send({ data: JSON.stringify({ type: 'state', state }) }); };
  const hostAction = (player: 0 | 1, action: Record<string, unknown>) => {
    const current = gameRef.current; if (!current || !isHost || current.winner != null) return;
    const next: GameState = JSON.parse(JSON.stringify(current)); const p = next.players[player];
    if (action.kind === 'buy' && next.phase === 'SHOP') { const type = action.ammo as Ammo; if (p.money >= PRICES[type]) { p.money -= PRICES[type]; p.ammo[type]++; } }
    if (action.kind === 'repair' && next.phase === 'SHOP' && p.money >= 20 && p.health < 100) { p.money -= 20; p.health = Math.min(100, p.health + 10); }
    if (action.kind === 'earn' && next.phase === 'SHOP' && p.mathEarned < 3) { p.mathEarned++; p.money += 10; }
    if (action.kind === 'ready' && next.phase === 'SHOP') { p.ready = true; if (next.players.every(item => item.ready)) next.phase = 'MOVE'; }
    if (action.kind === 'move' && next.phase === 'MOVE' && player === (1 - next.turn)) p.position = Math.max(player === 0 ? 5 : 55, Math.min(player === 0 ? 45 : 95, Number(action.position)));
    if (action.kind === 'lock' && next.phase === 'MOVE' && player === (1 - next.turn)) next.phase = 'AIM';
    if (action.kind === 'fire' && next.phase === 'AIM' && player === next.turn) {
      const type = action.ammo as Ammo; if (p.ammo[type] <= 0) return; p.ammo[type]--;
      const impact = calculateImpact(p.position, player, Number(action.angle), Number(action.power), next.wind);
      const targetIndex = (1 - player) as 0 | 1; const target = next.players[targetIndex]; const distance = Math.abs(target.position - impact);
      const damage = distance <= 2.5 ? DIRECT_DAMAGE[type] : distance <= SPLASH_RADIUS[type] ? SPLASH_DAMAGE[type] : 0;
      target.health = Math.max(0, target.health - damage);
      const fired: Shot = { from: player, start: p.position, impact, ammo: type }; setShot(fired);
      void NearbyTank.send({ data: JSON.stringify({ type: 'shot', shot: fired }) });
      if (target.health === 0) { next.phase = 'OVER'; next.winner = player; }
      else {
        next.turn = targetIndex;
        next.wind = randomWind();
        if (next.shotsInRound === 0) {
          // Druhý hráč strieľa s výbavou nakúpenou na začiatku rovnakého kola.
          next.shotsInRound = 1;
          next.phase = 'MOVE';
        } else {
          next.shotsInRound = 0;
          next.phase = 'SHOP';
          next.round++;
          next.players.forEach(item => { item.ready = false; item.mathEarned = 0; });
        }
      }
      window.setTimeout(() => { setShot(null); broadcast(next); }, 1500); return;
    }
    broadcast(next);
  };
  const activeLocalIndex: 0 | 1 = localMode && game
    ? game.phase === 'SHOP' ? shopPlayer : game.phase === 'MOVE' ? ((1 - game.turn) as 0 | 1) : game.turn
    : networkLocalIndex;
  const act = (action: Record<string, unknown>) => {
    if (!localMode) return isHost ? hostAction(networkLocalIndex, action) : void NearbyTank.send({ data: JSON.stringify({ type: 'action', player: networkLocalIndex, action }) });
    const before = gameRef.current; if (!before) return;
    hostAction(activeLocalIndex, action);
    if (action.kind === 'ready' && before.phase === 'SHOP' && shopPlayer === 0) {
      setShopPlayer(1); setAnswers(['', '', '']); setHandoffTo(1);
    } else if (action.kind === 'lock' && before.phase === 'MOVE') {
      setHandoffTo(before.turn);
    } else if (action.kind === 'fire' && before.phase === 'AIM' && before.shotsInRound === 1) {
      window.setTimeout(() => { setShopPlayer(0); setAnswers(['', '', '']); setHandoffTo(0); }, 1550);
    }
  };

  useEffect(() => {
    if (localMode) return;
    const handles: { remove: () => Promise<void> }[] = [];
    void NearbyTank.addListener('message', event => { try {
      const msg = JSON.parse(event.data ?? '{}');
      if (msg.type === 'state' && !isHost) setGame(msg.state);
      if (msg.type === 'action' && isHost) hostAction(msg.player, msg.action);
      if (msg.type === 'game-ready' && isHost && gameRef.current) void NearbyTank.send({ data: JSON.stringify({ type: 'state', state: gameRef.current }) });
      if (msg.type === 'shot') { setShot(msg.shot); window.setTimeout(() => setShot(null), 1500); }
    } catch { /* malformed packet */ } }).then(handle => handles.push(handle));
    void NearbyTank.send({ data: JSON.stringify({ type: 'game-ready' }) });
    if (isHost && gameRef.current) window.setTimeout(() => void NearbyTank.send({ data: JSON.stringify({ type: 'state', state: gameRef.current }) }), 500);
    return () => { handles.forEach(handle => void handle.remove()); };
    // Listener sa registruje raz; aktuálny stav číta hostAction cez gameRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!game) return <div className="tank-game tank-waiting">Čakám na herný stav od súpera…</div>;
  const localIndex = activeLocalIndex;
  const opponentIndex = (1 - localIndex) as 0 | 1;
  const me = game.players[localIndex], opponent = game.players[opponentIndex]; const myTurn = game.turn === localIndex;
  const defender = game.phase === 'MOVE' && !myTurn; const shooter = game.phase === 'AIM' && myTurn;
  return <div className="tank-game">
    {game.winner === localIndex && <CelebrationEffect variant="confetti" />}
    <div className="tank-hud"><div><b>{me.name}</b><span>❤️ {me.health} · 💰 {me.money}</span></div><div><b>{opponent.name}</b><span>❤️ {opponent.health}</span></div></div>
    <div className="tank-wind">🌬️ Vietor: {game.wind === 0 ? 'bezvetrie' : `${game.wind > 0 ? '→' : '←'} ${Math.abs(game.wind)}`}</div>
    <div className="tank-field">
      {game.players.map((player, index) => <div key={player.name} className={`tank-unit tank-${index}`} style={{ left: `${player.position}%` }}><span>{index === 0 ? '🟩' : '🟥'}</span><b>{player.health}</b></div>)}
      {shot && <div className="tank-projectile" style={{ '--shot-start': `${shot.start}%`, '--shot-end': `${shot.impact}%` } as React.CSSProperties}>💣</div>}
      {shot && <div className={`tank-explosion explosion-${shot.ammo}`} style={{ left: `${shot.impact}%` }}>💥</div>}
    </div>
    <div className="tank-panel">
      {localMode && handoffTo != null && <div className="tank-handoff"><h2>📱 Podaj zariadenie hráčovi</h2><strong>{game.players[handoffTo].name}</strong><p>Ostatný hráč nech sa teraz nepozerá na nastavenia.</p><button className="btn btn-primary" onClick={() => setHandoffTo(null)}>Som {game.players[handoffTo].name} — pokračovať</button></div>}
      <div className={localMode && handoffTo != null ? 'tank-controls-hidden' : ''}>
      {game.phase === 'SHOP' && <><h2><ShoppingCart /> Príprava kola {game.round}</h2>
        <div className="tank-shop">{PRICES.map((price, type) => <button key={price} className="btn" onClick={() => act({ kind: 'buy', ammo: type })} disabled={me.money < price}>Náboj {type + 1}<small>{price} 💰 · máš {me.ammo[type]}</small></button>)}<button className="btn" onClick={() => act({ kind: 'repair' })} disabled={me.money < 20 || me.health >= 100}><Shield /> Opraviť +10<small>20 💰</small></button></div>
        <div className="tank-math"><strong>Zarob ešte 10 💰 za príklad</strong>{questions.map((q, i) => <div key={q.text}><span>{q.text}</span><input inputMode="numeric" value={answers[i]} disabled={i < me.mathEarned} onChange={e => setAnswers(a => a.map((v,j) => j === i ? e.target.value : v))}/><button className="btn" disabled={i !== me.mathEarned} onClick={() => { if (Number(answers[i]) === q.answer) act({ kind: 'earn' }); }}>✓</button></div>)}</div>
        <button className="btn btn-primary tank-ready" onClick={() => act({ kind: 'ready' })} disabled={me.ready || me.ammo.every(v => v === 0)}>{me.ready ? 'Čakám na súpera…' : 'Som pripravený'}</button></>}
      {game.phase === 'MOVE' && <>{defender ? <><h2>Presuň tank a potvrď pozíciu</h2><input className="tank-slider" type="range" min={localIndex === 0 ? 5 : 55} max={localIndex === 0 ? 45 : 95} value={me.position} onChange={e => act({ kind: 'move', position: Number(e.target.value) })}/><button className="btn btn-primary" onClick={() => act({ kind: 'lock' })}>Pozícia je pevná</button></> : <h2>Súper presúva tank…</h2>}</>}
      {game.phase === 'AIM' && <>{shooter ? <><h2>Nastav strelu</h2><label>Uhol {angle}°<input type="range" min="20" max="75" value={angle} onChange={e => setAngle(Number(e.target.value))}/></label><label>Sila {power}<input type="range" min="25" max="100" value={power} onChange={e => setPower(Number(e.target.value))}/></label><div className="tank-ammo-select">{me.ammo.map((count, type) => <button className={`btn ${ammo === type ? 'selected' : ''}`} key={type} disabled={!count} onClick={() => setAmmo(type as Ammo)}>Náboj {type + 1} ({count})</button>)}</div><button className="btn tank-fire" disabled={!me.ammo[ammo]} onClick={() => act({ kind: 'fire', angle, power, ammo })}>🔥 VYSTRELIŤ</button></> : <h2>Súper mieri…</h2>}</>}
      {game.phase === 'OVER' && <div className="tank-result">{game.winner === localIndex ? <><h1>🏆 Vyhral si!</h1><p>Skvelá taktika a presná muška.</p></> : <><XCircle size={70}/><h1>Prehral si</h1><p>Nevadí, môžeš to skúsiť znova.</p></>}<button className="btn" onClick={onExit}><Home /> Späť na začiatok</button></div>}
      </div>
    </div>
  </div>;
};

export default TankGame;
