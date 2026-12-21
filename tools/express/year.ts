import type { Problem, SchoolTopic, TrainingResult } from '../../src/lib/types';
import { rules } from '../../src/lib/express/config';
import { earnings, postPractice } from '../../src/lib/express/economy';
import { manageFleet } from '../../src/lib/express/fleet';
import { grow, learning } from '../../src/lib/express/growth';
import { accept, claim, offers, sendMission, submitMission } from '../../src/lib/express/missions';
import { average, networkState, periods, railInventory } from './reports';
import { catalog } from '../../src/lib/express/topics';
import { createWorld, syncTopics, trains, type World } from '../../src/lib/express/world';
import { calendar } from './calendar';
import { advance, firstLine, optionsFrom, randomStream } from './simulation';
import { invest, strategies } from './strategy';

const attendanceModes = ['regular', 'irregular'] as const;
const players = ['mixed', 'addition', 'easy', 'inactive', 'paused'] as const;
const schedules = ['gradual', 'early'] as const;
export function yearOptions(env: Record<string, string | undefined>) {
    if (env.DAYS !== undefined) throw Error('Školský rok má pevný kalendár. Vynechajte DAYS.');
    const { seed, tasks, accuracy, pace } = optionsFrom(env);
    function choice<T extends string>(name: string, choices: readonly T[]): T {
        const value = env[name] ?? choices[0];
        if (!choices.includes(value as T))
            throw Error(name + ' musí byť jedna z možností ' + choices.join(', ') + '.');
        return value as T;
    }
    return {
        seed,
        tasks,
        accuracy,
        pace,
        player: choice('PLAYER', players),
        strategy: choice('STRATEGY', strategies),
        unlock: choice('UNLOCK', schedules),
        attendance: choice('ATTENDANCE', attendanceModes),
    };
}
type Options = ReturnType<typeof yearOptions>;

// Synthetic inputs for the grade 3 economy. Use the real reward calculation,
// including task kind, result size, example variety and corrections.
function example(topic: SchoolTopic, id: number, random: () => number): Problem {
    const a = 1 + Math.floor(random() * 10),
        b = 1 + Math.floor(random() * 10);
    const base = { id: String(id), schoolTopic: topic, steps: [] };
    switch (topic) {
        case 'addition':
            return { ...base, expression: a * 10 + ' + ' + b, result: a * 10 + b };
        case 'subtraction':
            return { ...base, expression: a * 10 + ' − ' + b, result: a * 10 - b };
        case 'division':
            return { ...base, expression: a * b + ' : ' + a, result: b };
        case 'multiplication':
            return { ...base, expression: a + ' × ' + b, result: a * b };
        case 'indian_multiplication':
            return {
                ...base,
                kind: topic,
                expression: 10 + a + ' × ' + (10 + b),
                result: (10 + a) * (10 + b),
            };
        case 'word_problem':
            return { ...base, kind: topic, expression: a + ' balení po ' + b, result: a * b };
        case 'number_comparison':
            return { ...base, expression: 'max(' + a + ',' + b + ')', result: Math.max(a, b) };
        case 'rounding':
            return { ...base, expression: '≈10 ' + (a * 10 + b), result: Math.round((a * 10 + b) / 10) * 10 };
        case 'unit_conversion':
            return { ...base, expression: a + ' m ' + b + ' cm', result: a * 100 + b };
        case 'logical_sequences':
            return { ...base, expression: [a, a + b, a + 2 * b, '?'].join(', '), result: a + 3 * b };
        default:
            throw Error('Chýba model príkladov pre ' + topic);
    }
}

function select(w: World, id: string, time: number) {
    if (w.train.id !== id) {
        manageFleet(w, w.revision, { type: 'select', id }, time);
        w.revision++;
    }
}

function dispatchAvailable(w: World, time: number, additionOnly: boolean) {
    const rides = [];
    for (const train of trains(w)) {
        select(w, train.id, time);
        if (w.mission || w.train.journey) continue;
        const offer = offers(w, time).find(
            (o) => !o.stops && !o.railway && (!additionOnly || o.topic === 'addition')
        );
        if (!offer) continue;
        accept(w, offer.id, time);
        sendMission(w, time);
        w.revision++;
        const trip = w.train.journey!;
        rides.push({ train: train.id, seconds: (trip.arrival - trip.departure) / 1000 });
    }
    return rides;
}

export function simulateYear(options: Options) {
    const topics = catalog('grade3');
    const w = createWorld('grade3', topics.slice(0, 1), options.seed);
    const correctRoll = randomStream(options.seed ^ 0x7df);
    const examples = randomStream(options.seed ^ 0xd72);
    const initialCoins = w.wallet.coins;
    const additionOnly = options.player === 'easy' || options.player === 'addition';
    let network = networkState(w);
    let attempts = 0,
        correct = 0,
        completed = 0,
        visits = 0;
    const days = calendar(options.seed, options.attendance).map(
        ({ date, start, month, status: scheduled, minutes: duration }, index, dates) => {
            const idle = options.player === 'inactive' || (options.player === 'paused' && month > 0);
            const status =
                idle && (scheduled === 'active' || scheduled === 'missed') ? 'inactive' : scheduled;
            const minutes = idle ? 0 : duration;
            const inventory = railInventory(w);
            const historyStart = w.wallet.history.length;
            const before = { attempts, correct, completed };
            const rides: { train: string; seconds: number }[] = [];
            const count = Math.min(topics.length, 1 + month * (options.unlock === 'early' ? 2 : 1));
            if (count > w.enabled.length) syncTopics(w, topics.slice(0, count), start);
            // At the final inspection settle accrued income once, without playing.
            if (options.player === 'paused' && index === dates.length - 1) advance(w, start);
            if (status === 'active') {
                advance(w, start);
                if (!visits) {
                    firstLine(w, start);
                    rides.push(...dispatchAvailable(w, start, additionOnly));
                }
                const end = start + minutes * 60_000;
                advance(w, end);
                let remaining = options.tasks;
                function answer(topic: SchoolTopic, retry?: Problem): TrainingResult {
                    remaining--;
                    attempts++;
                    const problem =
                        retry ??
                        (options.player === 'easy'
                            ? {
                                  id: String(attempts),
                                  schoolTopic: topic,
                                  expression: '1 + 1',
                                  result: 2,
                                  steps: [],
                              }
                            : example(topic, attempts, examples));
                    const ok = correctRoll() * 100 < options.accuracy;
                    if (ok) correct++;
                    return { problem, correct: ok, userAnswer: problem.result + (ok ? 0 : 1) };
                }
                // Rotate priority so the first train cannot consume every small daily budget.
                const fleet = trains(w).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
                for (let i = 0; i < fleet.length; i++) {
                    select(w, fleet[(i + visits) % fleet.length].id, end);
                    const job = w.mission;
                    if (job?.phase !== 'ready') continue;
                    const size = job.retry?.length ?? job.count;
                    if (size > remaining) continue;
                    const results = Array.from({ length: size }, (_, j) => answer(job.topic, job.retry?.[j]));
                    submitMission(w, job.attempt, job.round, results, end, options.pace);
                    if (w.mission?.phase === 'completed') {
                        claim(w, end);
                        completed++;
                    }
                }
                const practice = Array.from({ length: remaining }, () =>
                    answer(additionOnly ? 'addition' : w.enabled[Math.floor(examples() * count)])
                );
                const amount = earnings(practice, options.pace);
                if (
                    amount &&
                    postPractice(w.wallet, { id: 'practice-' + date, time: end, label: 'Počítanie', amount })
                )
                    grow(w, learning(practice), end);
                invest(w, end, options.strategy);
                rides.push(...dispatchAvailable(w, end, additionOnly));
                visits++;
            }
            const entries = w.wallet.history.slice(historyStart);
            if (entries.length || status === 'active') network = networkState(w);
            const travelSeconds = rides.reduce((sum, ride) => sum + ride.seconds, 0);
            return {
                date,
                status,
                minutes,
                topics: count,
                attempts: attempts - before.attempts,
                correct: correct - before.correct,
                completed: completed - before.completed,
                income: entries.reduce((s, e) => s + Math.max(0, e.amount), 0),
                expenses: entries.reduce((s, e) => s + Math.max(0, -e.amount), 0),
                networkIncome: entries
                    .filter((e) => e.id.startsWith('network-'))
                    .reduce((n, e) => n + e.amount, 0),
                purchasedRails: railInventory(w) - inventory,
                upgrades: entries.filter((e) => e.kind === 'trackUpgrade').length,
                ...network,
                rideCount: rides.length,
                travelSeconds,
                averageRideSeconds: average(travelSeconds, rides.length),
                rides,
            };
        }
    );
    return {
        world: w,
        report: {
            scenario: 'year-v2',
            rulesVersion: rules.version,
            options,
            initialCoins,
            days,
            ...periods(days, topics.length),
        },
    };
}

export function compare(options: Options) {
    const results = players.map((player) => {
        const {
            report: { options: input, initialCoins, months, totals, milestones },
        } = simulateYear({ ...options, player });
        return { options: input, initialCoins, months, totals, milestones };
    });
    return { scenario: 'compare-v1', rulesVersion: rules.version, results };
}

export function matrix(seed: number, accuracy: number) {
    const results = [];
    for (const tasks of [5, 15, 30, 60])
        for (const pace of Object.keys(rules.paces) as Options['pace'][])
            for (const attendance of attendanceModes)
                for (const unlock of schedules)
                    for (const strategy of strategies) {
                        const options: Options = {
                            seed,
                            accuracy,
                            tasks,
                            pace,
                            attendance,
                            unlock,
                            strategy,
                            player: 'mixed',
                        };
                        const { report } = simulateYear(options);
                        results.push({ options, totals: report.totals, milestones: report.milestones });
                    }
    return { scenario: 'matrix-v2', rulesVersion: rules.version, results };
}
