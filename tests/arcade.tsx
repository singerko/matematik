// Mount the reward games in isolation on the Vite test server.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import BasketballGame from '../src/components/BasketballGame';
import TankGame from '../src/components/TankGame';

function Arcade() {
  const [progress, update] = useState({balls:1,shots:0,baskets:0,bonusRounds:0});
  const [tanks, setTanks] = useState(false);
  return tanks ? <TankGame localMode local={{name:'Ela',money:60,completedAt:1}}
    peer={{name:'Samko',money:60,completedAt:2}} onExit={()=>setTanks(false)}/> :
    <BasketballGame progress={progress} onProgressChange={update} bonusBalls={0}
      onBonusBallsConsumed={()=>{}} onEarnMore={()=>{}} onFinish={()=>setTanks(true)}/>;
}

const mount = document.createElement('div');
mount.id = 'root';
document.body.replaceChildren(mount);
createRoot(mount).render(<Arcade/>);
