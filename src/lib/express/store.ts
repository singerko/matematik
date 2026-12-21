import type { Profile } from '../types';
import { grow, restoreGrowth } from './growth';
import { updateProfileProgress } from '../progress';
import { arrive } from './missions';
import { settle } from './journey';
import { settleIncome } from './income';
import { postPractice, starter } from './economy';
import { getProfiles, saveProfile } from '../storage';
import { permissions, type Region } from './topics';
import { forRegion, grades } from './grades';
import { createDefaultSchoolSettings } from '../schoolRules';
import { addRocks, createWorld, steamTrain, syncTopics, type World } from './world';

// Short-lived visual receipts survive the return from practice in this tab.
// They never enter a save and are consumed only by the matching wallet.
const credits = new Map<string, { revision: number; amount: number }>();

export function takeCredit(id: string, w: World) {
    const key = JSON.stringify([id, w.region]);
    const credit = credits.get(key);
    if (!credit || credit.revision > w.revision) return 0;
    credits.delete(key);
    return credit.amount;
}

function connect(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open('matematik-express', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('worlds');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => resolve(open.result);
    });
}

// Never write a UI snapshot. Each action reads the latest committed world in
// the same read/write transaction, including when another tab owns the map.
export async function updateWorld(
    id: string,
    change?: (world: World, profile: Profile) => void,
    existingOnly = false,
    target?: Region
) {
    const db = await connect();
    try {
        const paid = new Set<string>();
        const saved = await new Promise<World | undefined>((resolve, reject) => {
            const tx = db.transaction('worlds', 'readwrite');
            const store = tx.objectStore('worlds');
            const owner = getProfiles().find((p) => p.id === id);
            const profile = owner && target ? forRegion(owner, target) : owner;
            if (!profile || profile.expressEnabled === false) return reject(new Error('Hra nie je dostupná.'));
            const { region, topics } = permissions(profile);
            const key = [id, region];
            const request = store.get(key);
            let world: World | undefined;
            tx.onabort = () => reject(tx.error ?? new Error('Zápis zlyhal.'));
            let historyStart = 0;
            tx.oncomplete = () => {
                if (world) {
                    const amount = world.wallet.history.slice(historyStart)
                        .reduce((sum, entry) => sum + Math.max(0, entry.amount), 0);
                    if (amount) {
                        const name = JSON.stringify(key);
                        credits.set(name, { revision: world.revision, amount: amount + (credits.get(name)?.amount ?? 0) });
                    }
                }
                resolve(world);
            };
            request.onsuccess = () => {
                try {
                    const previous: World | undefined = request.result;
                    if (!previous && existingOnly) return;
                    if (previous && (previous.schema !== 1 || previous.region !== region)) {
                        throw new Error('Neznáma verzia sveta.');
                    }
                    world = previous ?? createWorld(region, topics, Math.floor(Math.random() * 2 ** 32));
                    // Older maps predate the shop. Never reissue a depleted starter pack.
                    const migration = !world.rocks || !world.wallet || !world.train || !world.growthReady;
                    world.train ??= steamTrain();
                    const now = Date.now();
                    let arrived = false;
                    for (const slot of [world, ...(world.others ?? [])]) {
                        if (!settle(slot.train, now)) continue;
                        arrive(slot);
                        arrived = true;
                    }

                    world.wallet ??= starter();
                    world.tracks ??= {};
                    historyStart = world.wallet.history.length;
                    restoreGrowth(world, profile);
                    // Settle the old network before changing tracks, growth or practice credit.
                    const income = settleIncome(world, now);
                    const sameTopics = world.enabled.join() === topics.join();
                    syncTopics(world, topics, now);
                    addRocks(world);
                    let credited = false;
                    for (const receipt of profile.pendingCoins ?? []) {
                        if (receipt.region !== region) continue;
                        const added = postPractice(world.wallet, {
                            id: 'practice-' + receipt.id,
                            label: 'Počítanie',
                            amount: receipt.amount,
                            time: receipt.time,
                        });
                        if (added && receipt.learning) {
                            grow(world, receipt.learning, receipt.time, undefined, receipt.correct);
                        }
                        paid.add(receipt.id);
                        credited ||= added;
                    }
                    if (previous && !migration && !income && !arrived && !credited && !change && sameTopics) return;
                    change?.(world, profile);
                    world.revision++;
                    store.put(world, key);
                } catch (error) {
                    tx.abort();
                    reject(error);
                }
            };
        });
        // Mission results are committed with the world first. A failed profile
        // write is retried on the next visit using the same series identifier.
        if (saved?.report) {
            const latest = getProfiles().find((p) => p.id === id);
            if (latest) {
                const { id: series, results, coins } = saved.report;
                const updated = updateProfileProgress(latest, results, series);
                const session = updated.progress?.sessionHistory?.find((s) => s.id === series);
                if (session && updated !== latest) {
                    session.express = { region: saved.region, coins };
                    saveProfile(updated);
                }
                // Acknowledge only this report. A second tab may have changed
                // the map or completed the next round in the meantime.
                await new Promise<void>((resolve, reject) => {
                    const tx = db.transaction('worlds', 'readwrite');
                    const store = tx.objectStore('worlds');
                    const key = [id, saved.region];
                    const read = store.get(key);
                    tx.oncomplete = () => resolve();
                    tx.onabort = () => reject(tx.error);
                    read.onsuccess = () => {
                        const current: World | undefined = read.result;
                        if (current?.report?.id !== series) return;
                        delete current.report;
                        store.put(current, key);
                    };
                });
                delete saved.report;
            }
        }
        // Only acknowledge after the entire transaction commits. Interrupted
        // acknowledgements replay safely because the wallet retains receipt IDs.
        if (paid.size) {
            try {
                const latest = getProfiles().find((p) => p.id === id);
                if (latest?.pendingCoins?.some((r) => paid.has(r.id))) {
                    saveProfile({
                        ...latest,
                        pendingCoins: latest.pendingCoins.filter((r) => r.region !== saved?.region || !paid.has(r.id)),
                    });
                }
            } catch {
                /* Retry acknowledgement on the next visit. */
            }
        }
        return saved;
    } finally {
        db.close();
    }
}

// A parent can inspect even a disabled game without starting it or settling rewards.
export async function inspectWorld(id: string, region: World['region']) {
    const db = await connect();
    try {
        return await new Promise<World | undefined>((resolve, reject) => {
            const read = db.transaction('worlds').objectStore('worlds').get([id, region]);
            read.onerror = () => reject(read.error);
            read.onsuccess = () => {
                const w: World | undefined = read.result;
                if (w && (w.schema !== 1 || w.region !== region)) return reject(Error('Neznáma verzia sveta.'));
                if (w) {
                    w.train ??= steamTrain();
                    w.wallet ??= starter();
                    w.tracks ??= {};
                }
                resolve(w);
            };
        });
    } finally {
        db.close();
    }
}

// Before grade archives existed, only the world retained the last enabled topics.
export async function restoreGrades(profile: Profile): Promise<Profile> {
    if (profile.mode !== 'school' || !profile.schoolSettings || profile.previousGrades) return profile;
    const db = await connect();
    try {
        const store = db.transaction('worlds').objectStore('worlds');
        const archive: NonNullable<Profile['previousGrades']> = {};
        await Promise.all(grades.filter(g => g !== profile.schoolSettings!.grade).map(grade =>
            new Promise<void>((resolve, reject) => {
                const read = store.get([profile.id, grade]);
                read.onerror = () => reject(read.error);
                read.onsuccess = () => {
                    const w: World | undefined = read.result;
                    if (w?.schema === 1 && w.region === grade && Array.isArray(w.enabled)) {
                        archive[grade] = { ...createDefaultSchoolSettings(grade), enabledTopics: w.enabled };
                    }
                    resolve();
                };
            })
        ));
        const latest = getProfiles().find(p => p.id === profile.id) ?? profile;
        if (latest.previousGrades || latest.schoolSettings?.grade !== profile.schoolSettings.grade) return latest;
        const migrated = { ...latest, previousGrades: archive };
        saveProfile(migrated);
        return migrated;
    } finally {
        db.close();
    }
}
