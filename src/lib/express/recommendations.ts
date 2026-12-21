import { tablePairs } from '../difficulty';
import { resolveProfileConstraints } from '../profileConstraints';
import type { Profile, SchoolTopic } from '../types';
import { rules } from './config';
import { localDay, problemTopics } from './growth';
import { noise, type World } from './world';

const limits = rules.review;
export type Tip = { reason: string; table?: number; extra?: number };

// Use local calendar days even across the switch to summer time.
function ordinal(day: string) {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y, m - 1, d) / 86400000;
}

function allowedTables(profile: Profile) {
    if (profile.mode !== 'school' || !profile.schoolSettings) return [];
    const config = resolveProfileConstraints({
        ...profile,
        schoolSettings: { ...profile.schoolSettings, enabledTopics: ['multiplication'] },
    });
    try {
        return tablePairs(config, false).map(([table]) => table);
    } catch {
        return [];
    }
}

export function tableAvailable(profile: Profile, tip?: Tip) {
    return !tip?.table || allowedTables(profile).includes(tip.table);
}

export function recommendations(w: World, profile: Profile, now: number) {
    const today = ordinal(localDay(now));
    const history =
        profile.progress?.sessionHistory
            ?.filter((s) => s.express?.region === w.region)
            .slice(0, limits.sessions) ?? [];
    const stats = new Map<SchoolTopic, { last: number; need: number }>();
    const factors = new Map<number, number>();
    for (const [index, session] of history.entries()) {
        const day = ordinal(localDay(Date.parse(session.completedAt)));
        if (!Number.isFinite(day) || day > today) continue;
        for (const { problem, correct, mistakes, support } of session.results) {
            if (problem.isAdaptiveFollowUp) continue;
            for (const topic of problemTopics(problem)) {
                const stat = stats.get(topic) ?? { last: day, need: 0 };
                stat.last = Math.max(day, stat.last);
                stats.set(topic, stat);
                if (today - day >= limits.recentDays) continue;
                const weight =
                    ((limits.sessions - index) / limits.sessions) * (1 - (today - day) / limits.recentDays);
                const help = !correct ? 2 : mistakes || (support && support !== 'independent') ? 1 : 0;
                stat.need += weight * help;
                const m = problem.metadata;
                if (!help || topic !== 'multiplication') continue;
                const pair =
                    m?.type === 'multiplication'
                        ? [m.left, m.right]
                        : m?.type === 'missing_multiplication'
                        ? [m.known, problem.result]
                        : [];
                for (const n of new Set(pair)) factors.set(n, (factors.get(n) ?? 0) + 1);
            }
        }
    }
    const allowed = factors.size ? allowedTables(profile) : [];
    const table = [...factors]
        .filter(([n, count]) => count >= 2 && allowed.includes(n))
        .sort(([a, x], [b, y]) => y - x || a - b)[0]?.[0];
    const ranks = new Map<SchoolTopic, { score: number; tie: number; tip: Tip }>();
    for (const city of w.cities) {
        const topic = city.id;
        if (topic === 'home' || !w.enabled.includes(topic)) continue;
        const stat = stats.get(topic);
        const days = city.growth?.days ?? [];
        const last = days.reduce((max, d) => Math.max(max, ordinal(d)), stat?.last ?? -Infinity);
        const gap = today - last;
        const fresh =
            city.revealedAt !== undefined && today - ordinal(localDay(city.revealedAt)) < limits.bonusDays;
        const due = limits.intervals[Math.min(Math.max(days.length - 1, 0), limits.intervals.length - 1)];
        const bonus =
            Number.isFinite(last) &&
            gap >= limits.bonusDays &&
            !w.others?.some(({ mission }) => mission?.topic === topic && mission.tip?.extra);
        const focus = topic === 'multiplication' ? table : undefined;
        const need = stat?.need ?? 0;
        const score =
            Math.min(12, need * 2) +
            (fresh && !days.length ? 6 : 0) +
            (!Number.isFinite(last) ? 4 : gap >= due ? 3 + Math.min(6, gap / 2) : 0);
        const tip: Tip = {
            reason: focus
                ? 'Precvič si násobenie číslom ' + focus + '!'
                : bonus
                ? 'Po prestávke je čas na opakovanie!'
                : need
                ? 'Poď si upevniť, čo už vieš!'
                : fresh
                ? 'Objav novú tému!'
                : !Number.isFinite(last)
                ? 'Skús prvú jazdu s touto témou!'
                : gap >= due
                ? 'Zopakuj si túto tému, aby si si ju zapamätal.'
                : 'Skús krátku jazdu na rozcvičku.',
        };
        if (focus) tip.table = focus;
        if (bonus) tip.extra = limits.bonus;
        ranks.set(topic, { score, tie: noise(w.seed, today, city.x + city.y * w.size), tip });
    }
    return {
        compare(a: { topic: SchoolTopic }, b: { topic: SchoolTopic }) {
            const x = ranks.get(a.topic)!,
                y = ranks.get(b.topic)!;
            return y.score - x.score || x.tie - y.tie;
        },
        tip: (topic: SchoolTopic) => ranks.get(topic)?.tip,
    };
}
