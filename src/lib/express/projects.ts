import { rules, materials, type Material } from './config';
import { localDay } from './growth';
import { routes } from './network';
import { post } from './economy';
import { key, visible, type World } from './world';
import type { SchoolTopic } from '../types';

export function weekOf(time: number) {
    const monday = new Date(time);
    monday.setHours(12, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return localDay(monday.getTime());
}

export type Project = {
    id: string;
    topic: SchoolTopic;
    bonus: number;
    upgrade?: { cell: string; material: Material };
};

// One shared building contract per week, independent of the selected engine.
export function projectOffer(w: World, now: number): Project | undefined {
    const id = 'project-' + weekOf(now);
    if (w.project || w.wallet.history.some((e) => e.id === id)) return;
    const paths = routes(w);
    let alternative: Project | undefined;
    for (const city of visible(w)) {
        if (city.id === 'home' || !w.enabled.includes(city.id)) continue;
        const path = paths.get(key(city));
        if (!path) return { id, topic: city.id, bonus: rules.projects.connection };
        const cell = path.cells
            .filter((k) => w.tracks[k].material !== 'fast')
            .sort(
                (a, b) => materials.indexOf(w.tracks[a].material) - materials.indexOf(w.tracks[b].material)
            )[0];
        if (cell && !alternative)
            alternative = {
                id,
                topic: city.id,
                bonus: rules.projects.upgrade,
                upgrade: { cell, material: w.tracks[cell].material },
            };
    }
    return alternative;
}

export function projectReady(w: World) {
    const p = w.project;
    if (!p || !w.enabled.includes(p.topic)) return false;
    const city = w.cities.find((c) => c.id === p.topic);
    if (!city || !routes(w).has(key(city))) return false;
    if (!p.upgrade) return true;
    const tile = w.tracks[p.upgrade.cell];
    return !!tile && materials.indexOf(tile.material) > materials.indexOf(p.upgrade.material);
}

export type ProjectAction = { type: 'takeProject' | 'dropProject' | 'claimProject'; id: string };
export function changeProject(w: World, action: ProjectAction, now: number) {
    if (action.type === 'takeProject') {
        const offer = projectOffer(w, now);
        if (!offer || offer.id !== action.id) throw Error('Ponuka sa zmenila.');
        w.project = offer;
        return;
    }
    const p = w.project;
    if (!p || p.id !== action.id) throw Error('Stavba sa zmenila.');
    if (action.type === 'claimProject') {
        if (
            !projectReady(w) ||
            !post(w.wallet, { id: p.id, amount: p.bonus, time: now, label: 'Stavebná zákazka' })
        )
            throw Error('Stavba ešte nie je hotová.');
    }
    delete w.project;
}
