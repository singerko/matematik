import { rules, type EventId } from './config';
import { development, successes } from './growth';
import { routes } from './network';
import { key, trains, visible, type World } from './world';

// Keep only the map and its rolling stock. Never copy the wallet, results or mission drafts.
export type MapMemory = Pick<World, 'rocks' | 'tiles' | 'size' | 'enabled' | 'tracks' | 'cities' | 'train'> & {
    decoration?: EventId;
    others: { train: World['train'] }[];
};

export function rememberMap(w: World): MapMemory {
    const { tiles, size, enabled, tracks, cities, train } = w;
    const memory = {
        rocks: w.rocks,
        tiles,
        size,
        enabled,
        tracks,
        cities,
        train,
        others: (w.others ?? []).map((slot) => ({ train: slot.train })),
        decoration: w.festival?.decoration,
    };
    return typeof structuredClone === 'function'
        ? structuredClone(memory)
        : JSON.parse(JSON.stringify(memory));
}

export function diplomaMap(w: World): World | undefined {
    const memory = w.festival?.expedition?.map;
    if (!memory) return;
    return {
        ...w,
        ...memory,
        rocks: memory.rocks,
        occupied: Object.keys(memory.tracks),
        festival: { awards: {}, decoration: memory.decoration },
    };
}

export function honors(w: World) {
    const paths = routes(w);
    const towns = visible(w)
        .filter((city) => city.id !== 'home')
        .map((city) => ({
            city,
            level: development(city).current.label,
            connected: paths.has(key(city)),
        }));
    const history = w.wallet.history;
    const tracks = Object.values(w.tracks);
    const paid = history.filter((e) => e.id.startsWith('order-') || e.id.startsWith('project-')).length;
    const pending = [w, ...(w.others ?? [])].filter((slot) => slot.mission?.phase === 'completed').length;
    const awards = (Object.keys(rules.events) as EventId[])
        .flatMap((id) => {
            const time = w.festival?.awards[id];
            return time === undefined ? [] : [{ id, title: rules.events[id].title, time }];
        })
        .sort((a, b) => b.time - a.time);
    return {
        correct: successes(w),
        towns,
        connected: towns.filter((t) => t.connected).length,
        length: tracks.length,
        upgraded: tracks.filter((track) => track.material !== 'wood').length,
        upgrades: history.filter(
            (e) =>
                e.kind === 'trackUpgrade' ||
                (e.id.startsWith('build-') && e.label.startsWith('Vylepšenie · '))
        ).length,
        orders: paid + pending,
        fleet: trains(w),
        awards,
        finished: !!w.festival?.expedition?.diploma,
    };
}
