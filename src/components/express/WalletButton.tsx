import { useEffect, useRef, useState } from 'react';
import { takeCredit } from '../../lib/express/store';
import type { World } from '../../lib/express/world';
import type { Profile } from '../../lib/types';
import { ringRegister } from './sound';

export default function WalletButton({
    profile,
    world,
    onClick,
}: {
    profile: Profile;
    world?: World;
    onClick: () => void;
}) {
    const stopRegister = useRef<(() => void) | undefined>(undefined);
    useEffect(() => () => stopRegister.current?.(), [profile.id, profile.expressSounds]);
    const [credit, setCredit] = useState<{ amount: number; revision: number }>();
    useEffect(() => {
        if (!world) return;
        const amount = takeCredit(profile.id, world);
        if (!amount || document.hidden) return;
        setCredit({ amount, revision: world.revision });
        if (profile.expressSounds === true) {
            stopRegister.current?.();
            stopRegister.current = ringRegister();
        }
    }, [world, profile.id, profile.expressSounds]);
    useEffect(() => {
        if (!credit) return;
        const timer = window.setTimeout(() => setCredit(undefined), 1450);
        return () => clearTimeout(timer);
    }, [credit]);

    const balance = world?.wallet.coins ?? '…';
    return (
        <button
            className="rail-wallet"
            aria-label="História mincí"
            onClick={onClick}
            aria-description={world ? balance + ' mincí' : undefined}
        >
            <span
                className="rail-balance"
                key={credit?.revision}
                aria-live="polite"
                aria-atomic="true"
                data-credit={credit ? '+' + credit.amount : undefined}
                data-bounce={credit && profile.expressAnimations !== false ? 'yes' : undefined}
            >
                <span aria-hidden="true">🪙</span>{' '}
                {String(balance)
                    .split('')
                    .map((digit, i) => (
                        <span
                            className="rail-digit"
                            key={i}
                            style={{ animationDelay: Math.min(i, 8) * 48 + 'ms' }}
                        >
                            {digit}
                        </span>
                    ))}
            </span>
        </button>
    );
}
