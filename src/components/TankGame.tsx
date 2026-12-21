import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Home, Shield, Wind, Check } from 'lucide-react';
import CelebrationEffect from './CelebrationEffect';
import { NearbyTank } from '../lib/nearbyTank';
import { type TankPeer } from './TankLobby';

import type { SchoolGrade } from '../lib/types';
import { ammoTypes, createTerrain, digCrater, moveLimits, tankShot, type Ammo, type Shot } from '../lib/tankPhysics';
import TankField from './TankField';
import './Arcade.css';

type Phase = 'SHOP' | 'MOVE' | 'AIM' | 'OVER';
interface PlayerState { name: string; health: number; money: number; position: number; ammo: [number, number, number]; ready: boolean; mathEarned: number; }
interface GameState { terrain: number[]; players: [PlayerState, PlayerState]; turn: 0 | 1; phase: Phase; wind: number; winner: 0 | 1 | null; round: number; shotsInRound: 0 | 1; }
const shotReport = (shot: Shot) => shot.damage
  ? (shot.damage >= 50 ? 'Priamy zásah!' : 'Blízky zásah!') + ' −' + shot.damage + ' ❤️'
  : shot.missedField ? 'Za ihriskom! Skús ubrať silu.'
  : 'Dopad na značke ' + Math.round(shot.impact) + '.';
const randomWind = () => Math.floor(Math.random() * 7) - 3;
const initialState = (first: TankPeer, second: TankPeer): GameState => ({
  terrain: createTerrain(),
  players: [
    { name: first.name, health: 100, money: first.money, position: 15, ammo: [1, 0, 0], ready: false, mathEarned: 0 },
    { name: second.name, health: 100, money: second.money, position: 85, ammo: [1, 0, 0], ready: false, mathEarned: 0 },
  ],
  turn: 0, phase: 'SHOP', wind: randomWind(), winner: null, round: 1, shotsInRound: 0,
});

function makeQuestions(round: number, grade?: SchoolGrade) {
  const scale = grade === 'grade5' ? 350 : grade === 'grade4' ? 140 : grade === 'grade3' ? 36 : 0;
  return Array.from({ length: 3 }, (_, i) => {
    const seed = round * 7 + i * 5;
    const a = scale ? scale + seed % scale : 3 + seed % (grade === 'grade1' ? 8 : 17);
    const b = scale ? Math.floor(scale / 2) + (round * 3 + i * 7) % scale : 2 + (round * 3 + i * 4) % 9;
    return { text: a + ' + ' + b + ' =', answer: a + b };
  });
}

interface Props { local: TankPeer; peer: TankPeer; localMode: boolean; grade?: SchoolGrade; onExit: () => void }

const TankGame: React.FC<Props> = ({ local, peer, localMode, grade, onExit }) => {
  const isHost = localMode || local.completedAt < peer.completedAt || (local.completedAt === peer.completedAt && local.name.localeCompare(peer.name) <= 0);
  const networkLocalIndex: 0 | 1 = isHost ? 0 : 1;
  const [game, setGame] = useState<GameState | null>(() => isHost ? initialState(local, peer) : null);
  const gameRef = useRef(game);
  useEffect(() => { gameRef.current = game; }, [game]);
  const [angle, setAngle] = useState(45); const [power, setPower] = useState(65); const [ammo, setAmmo] = useState<Ammo>(0);
  const [shot, setShot] = useState<Shot | null>(null);
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState(false);
  const [report, setReport] = useState('');
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current != null) clearTimeout(timer.current); }, []);
  const resetAnswer = () => { setAnswer(''); setWrong(false); };
  const [shopPlayer, setShopPlayer] = useState<0 | 1>(0);
  const [handoffTo, setHandoffTo] = useState<0 | 1 | null>(localMode ? 0 : null);
  const questions = useMemo(() => makeQuestions(game?.round ?? 1, grade), [game?.round, grade]);

  const broadcast = (state: GameState) => { setGame(state); gameRef.current = state; if (!localMode) void NearbyTank.send({ data: JSON.stringify({ type: 'state', state }) }); };
  const hostAction = (player: 0 | 1, action: Record<string, unknown>) => {
    const current = gameRef.current; if (!current || !isHost || current.winner != null || timer.current != null) return;
    const next: GameState = JSON.parse(JSON.stringify(current)); const p = next.players[player];
    if (p.ready && next.phase === 'SHOP') return;
    if (action.kind === 'buy' && next.phase === 'SHOP') { const type = action.ammo as Ammo; if (p.money >= ammoTypes[type].price) { p.money -= ammoTypes[type].price; p.ammo[type]++; } }
    if (action.kind === 'repair' && next.phase === 'SHOP' && p.money >= 20 && p.health < 100) { p.money -= 20; p.health = Math.min(100, p.health + 10); }
    if (action.kind === 'earn' && next.phase === 'SHOP' && p.mathEarned < 3) { p.mathEarned++; p.money += 10; }
    if (action.kind === 'ready' && next.phase === 'SHOP' && p.ammo.some(Boolean)) { p.ready = true; if (next.players.every(item => item.ready)) next.phase = 'MOVE'; }
    if (action.kind === 'move' && next.phase === 'MOVE' && player === (1 - next.turn)) {
      const { min, max } = moveLimits[player];
      p.position = Math.max(min, Math.min(max, Number(action.position)));
    }
    if (action.kind === 'lock' && next.phase === 'MOVE' && player === (1 - next.turn)) next.phase = 'AIM';
    if (action.kind === 'fire' && next.phase === 'AIM' && player === next.turn) {
      const type = action.ammo as Ammo; if (p.ammo[type] <= 0) return; p.ammo[type]--;
      const targetIndex = (1 - player) as 0 | 1;
      const target = next.players[targetIndex];
      const fired = tankShot(next.terrain, {
        start: p.position, from: player, angle: Number(action.angle), power: Number(action.power), wind: next.wind,
      }, type, target.position);
      next.terrain = digCrater(next.terrain, fired);
      target.health = Math.max(0, target.health - fired.damage);
      setShot(fired);
      if (!localMode) void NearbyTank.send({ data: JSON.stringify({ type: 'shot', shot: fired }) });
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
      timer.current = window.setTimeout(() => {
        timer.current = null;
        setReport(shotReport(fired));
        setShot(null);
        if (next.phase === 'SHOP') {
          resetAnswer();
          if (localMode) { setShopPlayer(0); setHandoffTo(0); }
        }
        broadcast(next);
      }, 1600);
      return;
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
      setShopPlayer(1); resetAnswer(); setHandoffTo(1);
    } else if (action.kind === 'lock' && before.phase === 'MOVE') {
      setHandoffTo(before.turn);
      setAngle(45);
      setPower(65);
      setAmmo(0);
    }
  };

  useEffect(() => {
    if (localMode) return;
    const handles: { remove: () => Promise<void> }[] = [];
    void NearbyTank.addListener('message', event => { try {
      const msg = JSON.parse(event.data ?? '{}');
      if (msg.type === 'state' && !isHost) {
        if (msg.state.round !== gameRef.current?.round) resetAnswer();
        setGame(msg.state);
      }
      if (msg.type === 'action' && isHost) hostAction(msg.player, msg.action);
      if (msg.type === 'game-ready' && isHost && gameRef.current) void NearbyTank.send({ data: JSON.stringify({ type: 'state', state: gameRef.current }) });
      if (msg.type === 'shot' && !isHost) {
        setShot(msg.shot);
        timer.current = window.setTimeout(() => { setShot(null); setReport(shotReport(msg.shot)); }, 1600);
      }
    } catch { /* malformed packet */ } }).then(handle => handles.push(handle));
    void NearbyTank.send({ data: JSON.stringify({ type: 'game-ready' }) });
    if (isHost && gameRef.current) window.setTimeout(() => void NearbyTank.send({ data: JSON.stringify({ type: 'state', state: gameRef.current }) }), 500);
    return () => { handles.forEach(handle => void handle.remove()); };
    // Listener sa registruje raz; aktuálny stav číta hostAction cez gameRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!game) return <div className="tank-game tank-waiting">Čakám na herný stav od súpera…</div>;
  const localIndex = activeLocalIndex;
  const me = game.players[localIndex];
  const myTurn = game.turn === localIndex;
  const defender = game.phase === 'MOVE' && !myTurn;
  const shooter = game.phase === 'AIM' && myTurn;
  const selected = me.ammo[ammo] ? ammo : me.ammo.findIndex(Boolean);
  const question = questions[me.mathEarned];
  const handoff = localMode && handoffTo != null ? game.players[handoffTo] : null;
  const winner = game.winner == null ? null : game.players[game.winner];
  const noAmmo = !me.ammo.some(Boolean);
  return <div className="arcade tank-game">
    {game.winner === localIndex && <CelebrationEffect variant="confetti" />}
    <div className="arcade-bar">
      {game.players.map((p,i)=><div className="tank-life" key={i}>
        <strong>{p.name}</strong> <b>♥ {p.health}</b>
        <div><i style={{width:p.health+'%'}}/></div>
      </div>)}
    </div>
    <div className="arena">
      <TankField terrain={game.terrain} positions={game.players.map(p=>p.position)} turn={game.turn} angle={angle} power={power}
        wind={game.wind} shot={shot} aiming={shooter && !handoff}/>
      <div className="breeze"><Wind size={17}/> {game.wind ? (game.wind>0?'→':'←').repeat(Math.abs(game.wind)) : 'Bezvetrie'} · Kolo {game.round}</div>
    </div>
    <div className="arcade-panel">
      {shot && <h2 className="flight-label">{ammoTypes[shot.ammo].name} letí…</h2>}
      <div className="turn-controls" inert={!!shot}>
        {report && <strong role="status">{report}</strong>}
        {handoff ? <>
          <h2>Podaj zariadenie hráčovi</h2>
          <strong className="turn-name">{handoff.name}</strong>
          <button className="gold" onClick={()=>setHandoffTo(null)}>Som {handoff.name} — pokračovať</button>
        </> : game.phase === 'SHOP' ? <>
          <h2>{me.name} · Výbava · 🪙 {me.money}</h2>
          <div className="tank-shop">
            {ammoTypes.map((type,i)=><button key={i} disabled={me.ready || me.money < type.price}
              onClick={()=>act({kind:'buy',ammo:i})}>
              <b style={{color:type.color}}>{type.name} ×{me.ammo[i]}</b>
              <small>−{type.direct} ♥ · {type.price} 🪙</small>
            </button>)}
            <button disabled={me.ready || me.money < 20 || me.health >= 100 || (noAmmo && me.money + (3-me.mathEarned)*10 < 40)}
              onClick={()=>act({kind:'repair'})}><b><Shield size={16}/> Oprava</b><small>+10 ♥ · 20 🪙</small></button>
          </div>
          {!me.ready && question && <form className="tank-math" onSubmit={e=>{
            e.preventDefault();
            if (Number(answer) === question.answer) { act({kind:'earn'}); resetAnswer(); }
            else setWrong(true);
          }}>
            <strong role="status">{wrong ? 'Skús to znova' : 'Správna odpoveď +10 🪙'}</strong>
            <label>{question.text}
              <input aria-label="Výsledok" inputMode="numeric" value={answer} maxLength={4}
                onChange={e=>{setWrong(false);setAnswer(e.target.value.replace(/\D/g,''));}}/>
            </label>
            <button aria-label="Skontrolovať" disabled={!answer}><Check/></button>
          </form>}
          <button className="gold" onClick={()=>act({kind:'ready'})} disabled={me.ready || noAmmo}>
            {me.ready ? 'Čakám na súpera…' : noAmmo ? 'Kúp si náboj' : 'Som pripravený'}
          </button>
        </> : game.phase === 'MOVE' ? defender ? <>
          <h2>{me.name}, presuň tank</h2>
          <small>Schovaj sa za kopec alebo do krátera.</small>
          <label>Poloha <b>{me.position}</b><input type="range" min={moveLimits[localIndex].min} max={moveLimits[localIndex].max}
            value={me.position} onChange={e=>act({kind:'move',position:Number(e.target.value)})}/></label>
          <button className="gold" onClick={()=>act({kind:'lock'})}>Potvrdiť polohu</button>
        </> : <h2>Súper presúva tank…</h2>
        : game.phase === 'AIM' ? shooter ? <>
          <h2>{me.name}, zamier!</h2>
          <small>Prehoď kopec alebo ho rozstrieľaj.</small>
          <label>Uhol <b>{angle}°</b><input type="range" min="20" max="75" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></label>
          <label>Sila <b>{power} %</b><input type="range" min="25" max="100" value={power} onChange={e=>setPower(Number(e.target.value))}/></label>
          <div className="arcade-actions">
            {me.ammo.map((count,i)=><button aria-pressed={selected===i} key={i} disabled={!count}
              onClick={()=>setAmmo(i as Ammo)}>{ammoTypes[i].name} ×{count}</button>)}
          </div>
          <button className="gold" onClick={()=>act({kind:'fire',angle,power,ammo:selected})}>Vystreliť</button>
        </> : <h2>Súper mieri…</h2>
        : <>
          <h2>🏆 Víťazom je {winner?.name}!</h2>
          <button onClick={onExit}><Home/> Späť na začiatok</button>
        </>}
      </div>
    </div>
  </div>;
};

export default TankGame;
