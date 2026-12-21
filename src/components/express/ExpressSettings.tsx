import { lazy, Suspense, useState } from 'react';
import { rules } from '../../lib/express/config';
import type { Profile } from '../../lib/types';

const ParentReport = lazy(() => import('./ParentReport'));

export default function ExpressSettings({ profile, save }: { profile: Profile; save: (p: Profile) => void }) {
    const [open, toggle] = useState(false);
    const pace = profile.expressPace ?? 'standard';
    const goal = profile.expressDailyGoal ?? rules.dailyGoal;
    return (
        <section className="card glass express-settings">
            <h2>Matematický expres</h2>
            <label className="pref">
                <input type="checkbox" checked={profile.expressEnabled !== false}
                    onChange={e => save({ ...profile, expressEnabled: e.target.checked })} />
                Povoliť Matematický expres
            </label>
            <label className="pref">
                <input type="checkbox" checked={profile.expressSounds === true}
                    onChange={e => save({ ...profile, expressSounds: e.target.checked })} />
                Zvuky Expresu
            </label>
            <label className="pref">
                <input type="checkbox" checked={profile.expressAnimations !== false}
                    onChange={e => save({ ...profile, expressAnimations: e.target.checked })} />
                Animácie na mape
            </label>
            <small>Mapa rešpektuje aj obmedzenie pohybu v zariadení. Polohu vlaku uvidíš vždy.</small>
            <label className="rail-setting">Tempo hry
                <select value={pace} onChange={e => save({ ...profile, expressPace: e.target.value as Profile['expressPace'] })}>
                    {Object.entries(rules.paces).map(([id, option]) =>
                        <option key={id} value={id}>{option.label}</option>)}
                </select>
            </label>
            <small>Základná odmena za správny príklad je {rules.paces[pace].base} 🪙.
                Zmena platí pre ďalšie výsledky. Majetok, bonusy a časy jázd zostanú rovnaké.</small>
            <label className="rail-setting">Odporúčaný denný počet príkladov
                <input type="number" min={1} max={100} inputMode="numeric" defaultValue={goal}
                    onChange={e => {
                        if (e.target.validity.valid && e.target.value)
                            save({ ...profile, expressDailyGoal: e.target.valueAsNumber });
                    }}
                    onBlur={e => { e.target.value = String(goal); }} />
            </label>
            <small>Odporúčanie nemení dĺžku tréningu. Za prestávku dieťa nič nestratí.</small>
            <button className="soft" aria-expanded={open} onClick={() => toggle(!open)}>
                {open ? 'Zavrieť prehľad' : 'Mapa, výsledky a odmeny'}
            </button>
            {open && <Suspense fallback={<p>Načítavam prehľad…</p>}><ParentReport profile={profile} /></Suspense>}
        </section>
    );
}
