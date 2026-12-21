import { materials } from '../../src/lib/express/config';
import { routes } from '../../src/lib/express/network';
import { trains, type World } from '../../src/lib/express/world';

export function networkState(w: World) {
    // Every reserved town has one connection goal and one goal for each
    // higher material reached along its entire route from home.
    const paths = routes(w);
    const totalGoals = (w.cities.length - 1) * materials.length;
    let routeGoals = 0;
    for (const { cells } of paths.values()) {
        if (!cells.length) continue;
        routeGoals += 1 + Math.min(...cells.map((cell) => materials.indexOf(w.tracks[cell].material)));
    }
    const tracks = Object.values(w.tracks);
    const levels = tracks.reduce((sum, t) => sum + materials.indexOf(t.material), 0);
    const maximum = tracks.length * (materials.length - 1);
    return {
        balance: w.wallet.coins,
        connectedTowns: paths.size - 1,
        routeGoals,
        totalGoals,
        goalPercent: totalGoals ? Math.round((10000 * routeGoals) / totalGoals) / 100 : 0,
        trains: trains(w).length,
        rails: tracks.length,
        upgradedRails: tracks.filter((t) => t.material !== materials[0]).length,
        modernizationPercent: maximum ? Math.round((10000 * levels) / maximum) / 100 : 0,
        fullyUpgraded: maximum > 0 && levels === maximum,
    };
}

// No simulated strategy sells or dismantles rail. An inventory delta therefore
// counts purchases even if a bought piece is placed during the same visit.
export function railInventory(w: World) {
    return Object.keys(w.tracks).length + materials.reduce((sum, m) => sum + w.wallet.stock[m], 0);
}

type Network = ReturnType<typeof networkState>;
type Day = Network & {
    date: string;
    status: string;
    minutes: number;
    topics: number;
    attempts: number;
    correct: number;
    completed: number;
    income: number;
    expenses: number;
    networkIncome: number;
    purchasedRails: number;
    upgrades: number;
    rideCount: number;
    travelSeconds: number;
};

export function average(seconds: number, count: number) {
    return count ? Math.round((seconds / count) * 100) / 100 : null;
}

function summarize(days: Day[]) {
    const last = days[days.length - 1];
    const sum = (
        field:
            | 'minutes'
            | 'attempts'
            | 'correct'
            | 'completed'
            | 'income'
            | 'expenses'
            | 'networkIncome'
            | 'purchasedRails'
            | 'upgrades'
            | 'rideCount'
            | 'travelSeconds'
    ) => days.reduce((n, d) => n + d[field], 0);
    const rideCount = sum('rideCount'),
        travelSeconds = sum('travelSeconds');
    return {
        visits: days.filter((d) => d.status === 'active').length,
        missed: days.filter((d) => d.status === 'missed').length,
        minutes: sum('minutes'),
        attempts: sum('attempts'),
        correct: sum('correct'),
        completed: sum('completed'),
        income: sum('income'),
        networkIncome: sum('networkIncome'),
        expenses: sum('expenses'),
        purchasedRails: sum('purchasedRails'),
        upgrades: sum('upgrades'),
        rideCount,
        travelSeconds,
        averageRideSeconds: average(travelSeconds, rideCount),
        balance: last.balance,
        topics: last.topics,
        connectedTowns: last.connectedTowns,
        routeGoals: last.routeGoals,
        totalGoals: last.totalGoals,
        goalPercent: last.goalPercent,
        trains: last.trains,
        rails: last.rails,
        upgradedRails: last.upgradedRails,
        modernizationPercent: last.modernizationPercent,
        fullyUpgraded: last.fullyUpgraded,
    };
}

export function periods(days: Day[], townCount: number) {
    const groups = new Map<string, Day[]>();
    let visits = 0,
        minutes = 0;
    type Milestone = { date: string; calendarDays: number; visits: number; minutes: number };
    let allConnected: Milestone | null = null,
        fullyModernized: Milestone | null = null;
    for (const [index, d] of days.entries()) {
        const month = d.date.slice(0, 7);
        if (!groups.has(month)) groups.set(month, []);
        groups.get(month)!.push(d);
        if (d.status === 'active') visits++;
        minutes += d.minutes;
        if (d.connectedTowns === townCount) {
            const point = { date: d.date, calendarDays: index + 1, visits, minutes };
            allConnected ??= point;
            if (d.fullyUpgraded) fullyModernized ??= point;
        }
    }
    const months = Array.from(groups, ([month, entries]) => ({ month, ...summarize(entries) }));
    return { months, totals: summarize(days), milestones: { allConnected, fullyModernized } };
}
