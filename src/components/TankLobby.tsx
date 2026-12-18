import React, { useEffect, useState } from 'react';
import { Bluetooth, ChevronLeft, RefreshCw } from 'lucide-react';
import { NearbyTank, type NearbyPlayer } from '../lib/nearbyTank';
import { Capacitor } from '@capacitor/core';

export interface TankPeer { name: string; money: number; completedAt: number; }
interface Props { playerName: string; money: number; completedAt: number; onBack: () => void; onConnected: (peer: TankPeer) => void; onLocalStart: (peer: TankPeer) => void; }

const TankLobby: React.FC<Props> = ({ playerName, money, completedAt, onBack, onConnected, onLocalStart }) => {
  const [players, setPlayers] = useState<NearbyPlayer[]>([]);
  const [status, setStatus] = useState('Žiadam povolenie na vyhľadanie hráčov…');
  const [connected, setConnected] = useState<string | null>(null);
  const handedOff = React.useRef(false);
  const [localName, setLocalName] = useState('');
  const android = Capacitor.getPlatform() === 'android';

  useEffect(() => {
    let active = true;
    const handles: { remove: () => Promise<void> }[] = [];
    const start = async () => {
      if (!android) { setStatus('Bluetooth nie je dostupný. Zahrajte si spolu na tomto zariadení.'); return; }
      try {
        await NearbyTank.requestPermissions();
        handles.push(await NearbyTank.addListener('playerFound', event => {
          if (!active) return;
          const player = { endpointId: event.endpointId, name: event.name ?? 'Hráč' };
          setPlayers(list => list.some(p => p.endpointId === event.endpointId) ? list : [...list, player]);
        }));
        handles.push(await NearbyTank.addListener('playerLost', event => setPlayers(list => list.filter(p => p.endpointId !== event.endpointId))));
        handles.push(await NearbyTank.addListener('connection', event => {
          if (event.connected) {
            setConnected(event.endpointId); setStatus('Súper je pripojený. Pripravujeme súboj…');
            void NearbyTank.send({ data: JSON.stringify({ type: 'hello', name: playerName, money, completedAt }) });
          }
          else setStatus('Spojenie sa nepodarilo. Vyber iného hráča.');
        }));
        handles.push(await NearbyTank.addListener('message', event => {
          try {
            const message = JSON.parse(event.data ?? '{}');
            if (message.type !== 'hello' || handedOff.current) return;
            handedOff.current = true;
            onConnected({ name: String(message.name), money: Number(message.money), completedAt: Number(message.completedAt) });
          } catch { /* Ignore malformed packets from unrelated app versions. */ }
        }));
        await NearbyTank.startLobby({ name: `${playerName}|${completedAt}|${money}` });
        if (active) setStatus('Vyhľadávam hráčov nablízku…');
      } catch (error) {
        if (active) setStatus(`Bluetooth lobby sa nepodarilo spustiť: ${error instanceof Error ? error.message : String(error)}`);
      }
    };
    void start();
    return () => { active = false; handles.forEach(handle => void handle.remove()); if (!handedOff.current) void NearbyTank.stop(); };
  }, [playerName, money, completedAt, onConnected, android]);

  const displayName = (raw: string) => raw.split('|')[0] || 'Hráč';
  const completedTime = (raw: string) => Number(raw.split('|')[1]) || Number.MAX_SAFE_INTEGER;
  const orderedPlayers = [...players].sort((a, b) => completedTime(a.name) - completedTime(b.name));
  const canChoose = orderedPlayers.length > 0 && completedAt <= completedTime(orderedPlayers[0].name);
  return <div className="tank-lobby">
    <button type="button" className="btn tank-back" onClick={onBack}><ChevronLeft /> Späť</button>
    <Bluetooth size={58} className="tank-bluetooth" />
    <h1>Tanky pre dvoch</h1>
    <div className="tank-player-summary"><strong>{playerName}</strong><span>💰 {money}</span></div>
    <p className="tank-lobby-status"><RefreshCw size={18} /> {status}</p>
    {players.length > 0 && !canChoose && <p className="tank-turn-info">Čakáš, kým si hráč, ktorý skončil skôr, vyberie súpera.</p>}
    <div className="tank-player-list">
      {players.length === 0 && <div className="tank-empty">Druhý hráč musí dokončiť 20 alebo 50 príkladov a otvoriť Tanky.</div>}
      {orderedPlayers.map(player => <button key={player.endpointId} type="button" className="btn" disabled={Boolean(connected) || !canChoose} onClick={() => {
        setStatus(`Pripájam hráča ${displayName(player.name)}…`);
        void NearbyTank.connect({ endpointId: player.endpointId, name: `${playerName}|${completedAt}|${money}` });
      }}><span>🛡️ {displayName(player.name)}</span><strong>Vybrať</strong></button>)}
    </div>
    <div className="tank-local-fallback">
      <h2>Hra na jednom zariadení</h2>
      <p>Hráči si budú telefón alebo počítač medzi ťahmi podávať.</p>
      <input value={localName} maxLength={24} placeholder="Meno druhého hráča" onChange={event => setLocalName(event.target.value)} />
      <button type="button" className="btn btn-primary" disabled={!localName.trim() || localName.trim() === playerName} onClick={() => {
        handedOff.current = true;
        if (android) void NearbyTank.stop();
        onLocalStart({ name: localName.trim(), money, completedAt: completedAt + 1 });
      }}>Spustiť hru pre dvoch</button>
    </div>
  </div>;
};

export default TankLobby;
