import { assess, lesson, reward, type Lesson } from './mastery';
import { recordStop } from './events';
import { recommendations, tableAvailable, type Tip } from './recommendations';
import { weekOf } from './projects';
import { grow, learning, localDay } from './growth';
import { resolveProfileConstraints } from '../profileConstraints';
import type { Constraints, MathOperation, Problem, Profile, SchoolTopic, TrainingResult } from '../types';
import { rules } from './config';
import { earnings, post, postPractice } from './economy';
import { depart, departures } from './journey';
import { permissions } from './topics';
import type { City, World } from './world';

export type Stop = {
    lesson?: Lesson;
    topic: SchoolTopic;
    to: City['id'];
    count: number;
};
export type Offer = Stop & {
    id: string;
    stops?: Stop[];
    railway?: boolean;
    tip?: Tip;
    bonus: number;
};
export type Mission = Offer & {
    stage?: number;
    attempt: string;
    phase: 'accepted' | 'travelling' | 'ready' | 'completed';
    round: number;
    retry?: Problem[];
    earned: number;
};
export type MissionReport = { id: string; results: TrainingResult[]; coins: number };

// Each connected destination offers two sizes. Home uses the departure town's
// topic, so a single open school topic supports journeys in both directions.
export function offers(w: World, now: number, profile?: Profile) {
    if (w.mission || w.train.journey) return [];
    const day = localDay(now);
    const small = w.region === 'grade1' || w.region === 'grade2';
    const result: Offer[] = [];
    const stops: Stop[] = [];
    const free = (id: string) =>
        !w.others?.some((s) => s.mission?.id === id) && !w.wallet.history.some((e) => e.id === 'order-' + id);
    const weeklyId = 'week-' + weekOf(now);
    const choices = departures(w);
    for (const { city } of choices) {
        const topic = city.id === 'home' ? w.train.station : city.id;
        if (topic === 'home' || !w.enabled.includes(topic)) continue;
        const plan = lesson(w.cities.find((c) => c.id === topic)!);
        const counts =
            small || topic === 'indian_multiplication' ? rules.orders.short : rules.orders.standard;
        for (const count of counts) {
            const id = [day, city.id, topic, count].join('/');
            if (free(id))
                result.push({
                    id,
                    to: city.id,
                    topic,
                    count,
                    lesson: plan,
                    bonus: reward(count * rules.orders.perTask, plan),
                });
        }
        const count = counts[0];
        if (topic === 'word_problem') {
            const id = 'railway-' + day;
            if (free(id) && !result.some((o) => o.railway))
                result.push({
                    id,
                    to: city.id,
                    topic,
                    count,
                    railway: true,
                    lesson: plan,
                    bonus: reward(count * rules.orders.perTask + rules.railwayBonus, plan),
                });
        }
        if (city.id !== 'home') stops.push({ to: city.id, topic, count, lesson: plan });
    }
    if (profile) {
        const ranking = recommendations(w, profile, now);
        result.sort(ranking.compare);
        stops.sort(ranking.compare);
        const first = result.find(
            (o) =>
                !o.railway &&
                o.count ===
                    (small || o.topic === 'indian_multiplication'
                        ? rules.orders.short[0]
                        : rules.orders.standard[0])
        );
        if (first) {
            first.tip = ranking.tip(first.topic);
            first.bonus += first.tip?.extra ?? 0;
        }
    }
    if (free(weeklyId)) {
        const homeRoute = choices.some((r) => r.city.id === 'home');
        const origin = w.train.station;
        // A connected return leg keeps the tour playable even with one topic.
        if (!stops.length && origin !== 'home' && w.enabled.includes(origin) && homeRoute) {
            const count =
                small || origin === 'indian_multiplication'
                    ? rules.orders.short[0]
                    : rules.orders.standard[0];
            const stop = { topic: origin, count, lesson: lesson(w.cities.find((c) => c.id === origin)!) };
            stops.push({ ...stop, to: 'home' }, { ...stop, to: origin });
        } else if (stops.length === 1 && (origin === 'home' || homeRoute)) {
            stops.push({ ...stops[0], to: 'home' });
        }
        if (stops.length >= 2) {
            const tour = stops.slice(0, rules.weekly.maxStops);
            result.push({
                ...tour[0],
                id: weeklyId,
                stops: tour,
                bonus: tour.reduce<number>(
                    (sum, s) => sum + reward(s.count * rules.orders.perTask, s.lesson),
                    rules.weekly.extra
                ),
            });
        }
    }
    return result.sort((a, b) => (b.lesson?.percent ?? 100) - (a.lesson?.percent ?? 100));
}

export function accept(w: World, id: string, now: number, profile?: Profile) {
    const offer = offers(w, now, profile).find((o) => o.id === id);
    if (!offer) throw Error('Ponuka už nie je dostupná.');
    w.mission = {
        ...offer,
        ...(offer.stops ? { stage: 0 } : {}),
        attempt: id + '/' + w.revision,
        phase: 'accepted',
        round: 0,
        earned: 0,
    };
}

export function sendMission(w: World, now: number) {
    const job = w.mission;
    if (!job || job.phase !== 'accepted' || !w.enabled.includes(job.topic))
        throw Error('Skontroluj tému zákazky.');
    depart(w, job.to, now, !w.introMissionUsed, true);
    w.introMissionUsed = true;
    job.phase = 'travelling';
}

export function arrive(w: Pick<World, 'mission' | 'train'>) {
    const job = w.mission;
    if (job?.phase === 'travelling' && !w.train.journey && w.train.station === job.to) job.phase = 'ready';
}

export function cancel(w: World) {
    if (!w.mission || w.mission.phase === 'completed' || w.train.journey)
        throw Error('Zákazku teraz nemožno zrušiť.');
    delete w.mission;
}

export function draftId(id: string, w: World, job: Mission) {
    return [id, 'express', w.region, job.attempt, job.round].join('.');
}

export function missionSettings(profile: Profile, w: World): Constraints {
    const job = w.mission;
    const access = permissions(profile);
    if (
        !job ||
        job.phase !== 'ready' ||
        w.train.journey ||
        w.train.station !== job.to ||
        profile.expressEnabled === false ||
        access.region !== w.region ||
        !tableAvailable(profile, job.tip) ||
        !access.topics.includes(job.topic) ||
        !w.enabled.includes(job.topic)
    )
        throw Error('Táto zákazka teraz nie je dostupná.');
    const config = resolveProfileConstraints(
        profile.mode === 'school' && profile.schoolSettings
            ? { ...profile, schoolSettings: { ...profile.schoolSettings, enabledTopics: [job.topic] } }
            : profile
    );
    if (profile.mode !== 'school') {
        const operations: Partial<Record<SchoolTopic, MathOperation>> = {
            addition: '+',
            subtraction: '-',
            multiplication: '*',
            division: '/',
        };
        const op = operations[job.topic];
        if (!op) throw Error('Chýba operácia.');
        config.allowedOperations = [op];
        config.schoolTopics = undefined;
    }
    if (job.lesson && !job.retry && (job.topic === 'addition' || job.topic === 'subtraction')) {
        // Leave enough room for grade-specific minimum operands and crossing rules.
        const first =
            config.schoolGrade === 'grade5'
                ? 60
                : config.schoolGrade === 'grade4'
                ? 50
                : config.schoolGrade === 'grade3'
                ? 40
                : 20;
        const cap = [first, Math.max(first + 20, 60), 150, config.maxSumResult][job.lesson.level - 1];
        if (config.schoolGrade || config.maxNumbers === 2)
            config.maxSumResult = Math.min(config.maxSumResult, cap);
    }
    return {
        ...config,
        practiceStyle: 'classic',
        ...(job.lesson && !job.retry ? { expressLevel: job.lesson.level } : {}),
        ...(job.tip?.table ? { allowedMultiplicationTables: [job.tip.table] } : {}),
        ...(job.railway ? { railwayStory: true } : {}),
        problemCount: job.retry?.length ?? job.count,
        ...(job.retry ? { trainingMode: 'learn' as const, latticeMode: 'solo' as const } : {}),
    };
}

export function submitMission(
    w: World,
    attempt: string,
    round: number,
    results: TrainingResult[],
    now: number,
    pace?: Profile['expressPace']
) {
    const job = w.mission;
    if (
        !job ||
        job.attempt !== attempt ||
        job.round !== round ||
        job.phase !== 'ready' ||
        w.train.journey ||
        w.train.station !== job.to ||
        !w.enabled.includes(job.topic)
    )
        throw Error('Zákazka nie je pripravená.');
    const tasks = results.filter((r) => !r.problem.isAdaptiveFollowUp);
    if (
        tasks.length !== (job.retry?.length ?? job.count) ||
        tasks.some((r) => r.problem.schoolTopic && r.problem.schoolTopic !== job.topic)
    )
        throw Error('Nesprávna séria.');
    const id = ['express', w.region, job.attempt, job.round].join(':');
    const coins = reward(earnings(tasks, pace), job.lesson);
    if (coins) postPractice(w.wallet, { id, amount: coins, time: now, label: 'Príklady zo zákazky' });
    w.report = { id, results, coins };
    job.earned += coins;
    job.round++;
    const missed = tasks.filter((r) => !r.correct).map((r) => r.problem);
    if (!job.retry && job.lesson) {
        const city = w.cities.find((c) => c.id === job.topic)!;
        const independent = tasks.filter(
            (r) => r.correct && !r.mistakes && (!r.support || r.support === 'independent')
        );
        assess(city, job.lesson, tasks.length, independent.length);
    }
    grow(w, learning(tasks, job.topic), now, missed.length ? undefined : job.topic);
    if (missed.length) job.retry = missed;
    else {
        recordStop(w, job.topic, job.to);
        delete job.retry;
        const index = (job.stage ?? 0) + 1;
        const next = job.stops?.[index];
        if (next) Object.assign(job, next, { stage: index, phase: 'accepted' });
        else job.phase = 'completed';
    }
}

export function claim(w: World, now: number) {
    const job = w.mission;
    if (
        job?.phase !== 'completed' ||
        !post(w.wallet, { id: 'order-' + job.id, amount: job.bonus, label: 'Splnená zákazka', time: now })
    )
        throw Error('Odmena nie je dostupná.');
    delete w.mission;
}
