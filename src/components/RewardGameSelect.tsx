import React from 'react';
import BasketCourt from './BasketCourt';
import TankField from './TankField';
import { simulateThrow } from '../lib/basketballPhysics';
import './Arcade.css';

const preview = simulateThrow({startX:145, angle:50, power:94, wind:1});
import { Home, Play } from 'lucide-react';

interface Props { balls: number; money: number; onPlay: () => void; onPlayTanks: () => void; onSkip: () => void; }

const RewardGameSelect: React.FC<Props> = ({ balls, money, onPlay, onPlayTanks, onSkip }) => (
  <div className="reward-select">
    <div className="reward-title">Perfektné počítanie! 🎉</div>
    <p>Za odmenu si môžeš zahrať hru. Získal si {balls === 1 ? '1 loptu' : `${balls} lopty`}.</p>
    <button type="button" className="reward-game-card" onClick={onPlay}>
      <div className="reward-game-preview" aria-hidden="true">
        <BasketCourt frames={preview.frames} frame={73} scored={false}/>
      </div>
      <strong>Basketbal</strong>
      <span>Nastav hod a prekonaj protivietor</span>
      <span className="reward-play"><Play size={20} /> Hrať</span>
    </button>
    <button type="button" className="reward-game-card tank-reward-card" onClick={onPlayTanks}>
        <div className="reward-game-preview tank-game-preview" aria-hidden="true">
          <TankField positions={[15,85]} turn={0} angle={45} power={70} wind={0} shot={null} aiming/>
        </div>
        <strong>Tanky pre dvoch</strong>
        <span>Súboj cez Bluetooth alebo na jednom zariadení</span>
        <span>Na výbavu máš {money} mincí</span>
        <span className="reward-play"><Play size={20} /> Nájsť súpera</span>
    </button>
    <button type="button" className="btn reward-skip" onClick={onSkip}><Home size={20} /> Teraz nie</button>
  </div>
);

export default RewardGameSelect;
