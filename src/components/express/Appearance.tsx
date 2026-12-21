import { qualities, qualityChoice } from './quality';
import { useState } from 'react';
import { MountainSnow } from 'lucide-react';
import { seasons, standardView, type Preference } from './scenery';

const key = 'matematik.express.appearance';

export function loadAppearance(): Preference {
    try {
        const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
        if (
            saved &&
            [...Object.keys(seasons), 'auto'].includes(saved.season) &&
            ['auto', 'night', 'day'].includes(saved.light)
        )
            return { season: saved.season, light: saved.light, quality: qualityChoice(saved.quality) };
    } catch {
        /* The map also works with unavailable storage. */
    }
    return standardView;
}

export function Appearance({ value, change }: { value: Preference; change: (next: Preference) => void }) {
    const [open, toggle] = useState(false);
    function save(next: Preference) {
        change(next);
        try {
            localStorage.setItem(key, JSON.stringify(next));
        } catch {
            /* Keep this view for the session. */
        }
    }
    return (
        <>
            <button
                className="view-button"
                aria-label="Vzhľad krajiny"
                title="Vzhľad krajiny"
                aria-expanded={open}
                onClick={() => toggle(!open)}
            >
                <MountainSnow />
            </button>
            {open && (
                <div
                    className="view-panel"
                    onKeyDown={(e) => {
                        if (e.key === 'Escape') toggle(false);
                    }}
                >
                    <label>
                        Ročné obdobie
                        <select
                            value={value.season}
                            onChange={(e) =>
                                save({ ...value, season: e.target.value as Preference['season'] })
                            }
                        >
                            <option value="auto">Podľa dátumu</option>
                            {Object.entries(seasons).map(([id, name]) => (
                                <option key={id} value={id}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label>
                        Osvetlenie
                        <select
                            value={value.light}
                            onChange={(e) => save({ ...value, light: e.target.value as Preference['light'] })}
                        >
                            <option value="day">Deň</option>
                            <option value="night">Noc</option>
                            <option value="auto">Podľa času</option>
                        </select>
                    </label>
                    <label>
                        Kvalita grafiky
                        <select
                            value={value.quality ?? 'auto'}
                            onChange={(e) => save({ ...value, quality: qualityChoice(e.target.value) })}
                        >
                            <option value="auto">Automatická</option>
                            {Object.entries(qualities).map(([id, preset]) => (
                                <option key={id} value={id}>{preset.label} · do {preset.fps} FPS</option>
                            ))}
                        </select>
                    </label>
                    <button className="rail-primary" onClick={() => toggle(false)}>
                        Hotovo
                    </button>
                </div>
            )}
        </>
    );
}
