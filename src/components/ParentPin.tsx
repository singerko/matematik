import { useState } from 'react';
import type { Profile } from '../lib/types';

async function hashPin(pin: string, salt: string) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({
        name: 'PBKDF2', salt: encoder.encode(salt), iterations: 600000, hash: 'SHA-256',
    }, key, 256);
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

type Props = {
    profile: Profile;
    unlock?: () => void;
    onSave: (profile: Profile) => void;
};

export default function ParentPin({ profile, unlock, onSave }: Props) {
    const [pin, setPin] = useState('');
    const [repeat, setRepeat] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const existing = profile.parentPin;
    const label = unlock ? 'Otvoriť nastavenia' : existing ? 'Vypnúť PIN' : 'Zapnúť PIN';
    return <form className="card glass flex flex-col gap-2" onSubmit={async event => {
        event.preventDefault();
        if (busy) return;
        if (!existing && repeat !== pin) return setError('Oba kódy musia byť rovnaké.');
        setBusy(true);
        try {
            const salt = existing?.salt ?? crypto.randomUUID();
            const hash = await hashPin(pin, salt);
            if (existing && existing.hash !== hash) {
                setPin('');
                return setError('Nesprávny PIN. Skúste znova.');
            }
            if (unlock) unlock();
            else onSave({ ...profile, parentPin: existing ? undefined : { salt, hash } });
            setPin('');
            setRepeat('');
            setError('');
        } catch {
            setError('PIN vyžaduje HTTPS alebo localhost.');
        } finally { setBusy(false); }
    }}>
        <h3>Rodičovský PIN</h3>
        <p>{existing ? 'Zadajte štvormiestny PIN.' : 'Voliteľná ochrana nastavení tohto profilu na tomto zariadení. Zapamätajte si kód.'}</p>
        <input aria-label="Rodičovský PIN" className="input" type="password" autoComplete="off" inputMode="numeric"
            required pattern="[0-9]{4}" maxLength={4} value={pin} onChange={e => setPin(e.target.value)} />
        {!existing && <input aria-label="Zopakovať PIN" placeholder="Zopakovať PIN" className="input" type="password"
            autoComplete="off" inputMode="numeric" required pattern="[0-9]{4}" maxLength={4}
            value={repeat} onChange={e => setRepeat(e.target.value)} />}
        {error && <p role="alert">{error}</p>}
        <button className="soft" disabled={busy}>{label}</button>
    </form>;
}
