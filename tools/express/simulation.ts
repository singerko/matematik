import type { Problem, TrainingResult } from '../../src/lib/types';
import { materials, rules } from '../../src/lib/express/config';
import { earnings, postPractice } from '../../src/lib/express/economy';
import { development, grow, learning, localDay } from '../../src/lib/express/growth';
import { settleIncome } from '../../src/lib/express/income';
import { settle } from '../../src/lib/express/journey';
import { accept, arrive, claim, offers, sendMission, submitMission } from '../../src/lib/express/missions';
import { build, routes, travelSeconds, upgradeCost, type Action } from '../../src/lib/express/network';
import { createWorld, key, trains, visible, type World } from '../../src/lib/express/world';

export function optionsFrom(env: Record<string, string | undefined>) {
    function integer(name: string, fallback: number, min: number, max: number) {
        const input = env[name] ?? String(fallback);
        const value = Number(input);
        if (!/^\d+$/.test(input) || value < min || value > max)
            throw Error(name + ' musí byť celé číslo od ' + min + ' do ' + max + '.');
        return value;
    }
    const pace = env.PACE ?? 'standard';
    if (!Object.hasOwn(rules.paces, pace))
        throw Error('Neznáme tempo PACE. Možnosti sú ' + Object.keys(rules.paces).join(', ') + '.');
    return {
        seed: integer('SEED', 42, 0, 0xffffffff),
        days: integer('DAYS', 7, 1, 366),
        tasks: integer('TASKS', 15, rules.orders.standard[0], 100),
        accuracy: integer('ACCURACY', 90, 0, 100),
        pace: pace as keyof typeof rules.paces,
    };
}

// Independent, per-run Mulberry32 stream. Never replace the application's Math.random.
export function randomStream(seed: number) {
    let state = seed;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let x = Math.imul(state ^ (state >>> 15), state | 1);
        x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
}

export function construct(w: World, time: number, action: Action) {
    build(w, w.revision, action, time);
    w.revision++;
}

export function firstLine(w: World, time: number) {
    const [home, town] = visible(w);
    if (town.x !== home.x || town.y >= home.y) throw Error('Chýba úvodná severná trať.');
    for (let y = home.y - 1; y > town.y; y--) {
        if (!w.wallet.stock.wood) construct(w, time, { type: 'buy', material: 'wood' });
        construct(w, time, {
            type: 'place',
            point: { x: home.x, y },
            track: { shape: 'straight', rotation: 0, material: 'wood' },
        });
    }
}

// One affordable upgrade per visit, only while the current locomotive benefits.
function improve(w: World, time: number) {
    const speed = w.train.tilesPerHour;
    const slowest = Object.values(w.tracks).sort(
        (a, b) => travelSeconds(b, speed) - travelSeconds(a, speed)
    )[0];
    const material = materials[materials.indexOf(slowest.material) + 1];
    if (!material || upgradeCost(slowest.material, material) > w.wallet.coins) return;
    if (travelSeconds({ ...slowest, material }, speed) >= travelSeconds(slowest, speed)) return;
    construct(w, time, { type: 'upgrade', point: slowest, material });
}

function dispatch(w: World, time: number) {
    const order = offers(w, time).find((o) => !o.stops && o.count === rules.orders.standard[0]);
    if (!order) throw Error('Chýba dostupná zásielka.');
    accept(w, order.id, time);
    sendMission(w, time);
    const trip = w.train.journey!;
    return (trip.arrival - trip.departure) / 1000;
}

export function advance(w: World, time: number) {
    for (const slot of [w, ...(w.others ?? [])]) {
        if (settle(slot.train, time)) arrive(slot);
    }
    settleIncome(w, time);
}

export function simulate(options: ReturnType<typeof optionsFrom>) {
    const random = randomStream(options.seed);
    const world = createWorld('grade3', ['multiplication'], options.seed);
    const wallet = world.wallet;
    const initialCoins = wallet.coins;
    let serial = 0;
    function answer(retry?: Problem): TrainingResult {
        function example(): Problem {
            const a = 1 + Math.floor(random() * 10);
            const b = 1 + Math.floor(random() * 10);
            return {
                id: String(++serial),
                schoolTopic: 'multiplication',
                expression: a + ' × ' + b,
                result: a * b,
                steps: [],
            };
        }
        const problem = retry ?? example();
        const correct = random() * 100 < options.accuracy;
        return { problem, correct, userAnswer: problem.result + (correct ? 0 : 1) };
    }

    const days = Array.from({ length: options.days }, (_, index) => {
        const start = new Date(2026, 8, 1 + index, 16).getTime();
        const end = start + 12 * 60_000;
        const historyStart = wallet.history.length;
        advance(world, start);
        const rides: number[] = [];
        if (index === 0) {
            firstLine(world, start);
            rides.push(dispatch(world, start));
        }
        advance(world, end);
        const job = world.mission;
        const tasks: TrainingResult[] = [];
        let completed = 0;
        if (job?.phase === 'ready') {
            for (let i = 0; i < (job.retry?.length ?? job.count); i++) tasks.push(answer(job.retry?.[i]));
            submitMission(world, job.attempt, job.round, tasks, end, options.pace);
            if (world.mission?.phase === 'completed') {
                claim(world, end);
                completed++;
            }
        }
        const practice = Array.from({ length: options.tasks - tasks.length }, () => answer());
        const amount = earnings(practice, options.pace);
        if (
            amount &&
            postPractice(wallet, { id: 'practice-' + index, label: 'Počítanie', time: end, amount })
        )
            grow(world, learning(practice), end);
        if (!world.mission) {
            improve(world, end);
            rides.push(dispatch(world, end));
        }
        const entries = wallet.history.slice(historyStart);
        return {
            date: localDay(start),
            correct: [...tasks, ...practice].filter((r) => r.correct).length,
            income: entries.reduce((sum, e) => sum + Math.max(0, e.amount), 0),
            expenses: entries.reduce((sum, e) => sum + Math.max(0, -e.amount), 0),
            balance: wallet.coins,
            completed,
            rideSeconds: rides,
        };
    });
    const connected = routes(world);
    const report = {
        scenario: 'first-line-v1',
        rulesVersion: rules.version,
        options,
        initialCoins,
        days,
        totals: {
            correct: days.reduce((sum, d) => sum + d.correct, 0),
            income: days.reduce((sum, d) => sum + d.income, 0),
            expenses: days.reduce((sum, d) => sum + d.expenses, 0),
            balance: wallet.coins,
            connectedTowns: visible(world).filter((c) => c.id !== 'home' && connected.has(key(c))).length,
            townLevel: development(world.cities[1]).level,
            trains: trains(world).length,
            completed: days.reduce((sum, d) => sum + d.completed, 0),
            upgrades: wallet.history.filter((e) => e.kind === 'trackUpgrade').length,
            pending: world.mission?.phase,
        },
    };
    return { world, report };
}
