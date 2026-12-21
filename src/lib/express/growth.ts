import type { Profile, SchoolTopic, TrainingResult } from '../types';
import { rules } from './config';
import { fleetLimit, type City, type World } from './world';

export type Learning = { topic: SchoolTopic; example: string };
export type Growth = { correct: number; examples: string[]; days: string[]; deliveries: number };

export function localDay(now: number) {
    const d = new Date(now);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
}

const operations: Record<string, SchoolTopic> = {
    '+': 'addition',
    '-': 'subtraction',
    '−': 'subtraction',
    '*': 'multiplication',
    '×': 'multiplication',
    '/': 'division',
    '÷': 'division',
    ':': 'division',
};

export function problemTopics(problem: TrainingResult['problem']) {
    const example = problem.expression;
    const target = problem.schoolTopic;
    // A custom mixed expression contributes once to each operation used.
    const topics = target
        ? [target]
        : [
              ...new Set(
                  Array.from(example)
                      .map((c) => operations[c])
                      .filter(Boolean)
              ),
          ];
    return topics;
}

export function learning(results: TrainingResult[], topic?: SchoolTopic): Learning[] {
    return results.flatMap(({ correct, problem }) => {
        if (!correct || problem.isAdaptiveFollowUp) return [];
        const example = problem.expression.replace(/\s+/g, '');
        const topics = topic ? [topic] : problemTopics(problem);
        return topics.map((t) => ({ topic: t, example }));
    });
}

const config = rules.growth;
export function development(city: City) {
    const g = city.growth;
    const points = g
        ? g.correct + g.examples.length * config.varietyBonus + g.deliveries * config.deliveryBonus
        : 0;
    const days = g?.days.length ?? 0;
    let index = 0;
    for (const [i, tier] of config.levels.entries()) {
        if (points >= tier.points && days >= tier.days) index = i;
    }
    const current = config.levels[index];
    return {
        level: index + 1,
        current,
        next: config.levels[index + 1],
        points,
        days,
        capacity: city.id === 'home' ? rules.maxTrains : current.capacity,
    };
}

export function correctCount(results: TrainingResult[]) {
    return results.filter(r => r.correct && !r.problem.isAdaptiveFollowUp).length;
}

export function successes(w: World) {
    if (w.successes) return w.successes;
    // Old custom exercises could credit several towns for a single expression.
    const counts = w.cities.map(c => c.growth?.correct ?? 0);
    const count = w.region === 'custom' ? Math.max(0, ...counts) : counts.reduce((a, b) => a + b, 0);
    return { count, partial: true };
}

export function grow(w: World, items: Learning[], time: number, delivered?: SchoolTopic, correct?: number) {
    w.successes ??= successes(w);
    if (w.region === 'custom' && correct === undefined && items.length) {
        // Pending receipts from before the counter have no exercise IDs.
        const counts = new Map<SchoolTopic, number>();
        for (const { topic } of items) counts.set(topic, (counts.get(topic) ?? 0) + 1);
        w.successes.count += Math.max(...counts.values());
        if (counts.size > 1) w.successes.partial = true;
    } else w.successes.count += correct ?? items.length;
    const day = localDay(time);
    const changed = new Set([...items.map((item) => item.topic), ...(delivered ? [delivered] : [])]);
    for (const topic of changed) {
        const city = w.cities.find((c) => c.id === topic && c.revealed);
        if (!city) continue;
        const before = development(city).level;
        const g: Growth = (city.growth ??= { correct: 0, examples: [], days: [], deliveries: 0 });
        if (topic === delivered) g.deliveries++;
        for (const item of items) {
            if (item.topic !== topic) continue;
            g.correct++;
            if (g.examples.length < config.varietyLimit && !g.examples.includes(item.example))
                g.examples.push(item.example);
            if (!g.days.includes(day)) g.days.push(day);
        }
        if (development(city).level > before) {
            const news = (w.growthNews ??= []);
            if (!news.includes(topic)) news.push(topic);
        }
    }
}

// Older saves contain only the last few full sessions. Never infer correct answers from coin totals.
export function restoreGrowth(w: World, profile: Profile) {
    if (w.growthReady) return;
    for (const s of profile.progress?.sessionHistory ?? []) {
        if (s.express?.region !== w.region) continue;
        const receipt = w.wallet.history.find((e) => e.id === 'practice-' + s.id || e.id === s.id);
        if (receipt) grow(w, learning(s.results), receipt.time, undefined, correctCount(s.results));
    }
    for (const entry of w.wallet.history) {
        if (!entry.id.startsWith('order-')) continue;
        const topic = w.cities.find((c) => c.id === entry.id.split('/')[2])?.id;
        if (topic && topic !== 'home') grow(w, [], entry.time, topic);
    }
    w.growthReady = true;
}

export function stationStatus(w: World, city: City) {
    const capacity = city.id === 'home' ? fleetLimit(w) : development(city).capacity;
    const slots = [w, ...(w.others ?? [])];
    const parked = slots.filter(({ train }) => !train.journey && train.station === city.id);
    const reserved = slots.filter(({ train, mission }) => {
        if (!train.journey && train.station === city.id) return false;
        if (train.journey?.to === city.id) return true;
        if (!mission || mission.phase === 'completed') return false;
        if (mission.phase === 'accepted' && mission.to === city.id) return true;
        return mission.stops?.slice((mission.stage ?? 0) + 1).some((stop) => stop.to === city.id);
    });
    const used = parked.length + reserved.length;
    return { capacity, parked, reserved, used, full: used >= capacity };
}

export function canReceive(w: World, city: City) {
    // A previously accepted order already owns its destination platform.
    return (w.mission?.phase === 'accepted' && w.mission.to === city.id) || !stationStatus(w, city).full;
}
