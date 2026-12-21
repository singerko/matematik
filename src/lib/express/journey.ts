import { canReceive } from './growth';
import { rules, type Material } from './config';
import { routes, travelSeconds } from './network';
import { key, visible, type World, type Train, type City, type Point } from './world';

type Segment = {
    cell: string;
    material: Material;
    start: Point;
    end: Point;
    via: Point;
    center?: Point;
    length: number;
    seconds: number;
};

export type Journey = {
    trainId: string;
    from: City['id'];
    to: City['id'];
    departure: number;
    arrival: number;
    intro: boolean;
    segments: Segment[];
};

export function settle(train: Train, time: number) {
    if (!train.journey || time < train.journey.arrival) return false;
    train.station = train.journey.to;
    delete train.journey;
    return true;
}

const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

export function departures(w: World, includeFull = false) {
    const cities = visible(w);
    const start = cities.find((c) => c.id === w.train.station);
    if (!start || w.train.journey) return [];
    const paths = routes(w, start, w.train.tilesPerHour);
    return cities.flatMap((city) => {
        const path = paths.get(key(city));
        if (!path?.cells.length || (!includeFull && !canReceive(w, city))) return [];
        const segments: Segment[] = [];
        for (let i = 1; i < path.nodes.length - 1; i++) {
            const p = path.nodes[i],
                before = path.nodes[i - 1],
                after = path.nodes[i + 1];
            const track = w.tracks[key(p)];
            if (!track) continue;
            // Each station platform belongs to its neighbouring piece. Junctions
            // use the actual centre of the switch; bends use a quarter circle.
            const start = w.tracks[key(before)] ? midpoint(before, p) : { x: before.x, y: before.y };
            const end = w.tracks[key(after)] ? midpoint(after, p) : { x: after.x, y: after.y };
            const via = { x: p.x, y: p.y };
            const center = track.shape === 'bend' ? midpoint(before, after) : undefined;
            const length = dist(start, p) + dist(p, end) + (center ? Math.PI / 4 - 1 : 0);
            segments.push({
                cell: key(p),
                material: track.material,
                start,
                end,
                via,
                center,
                length,
                seconds: travelSeconds(track, w.train.tilesPerHour),
            });
        }
        return [{ city, segments, seconds: path.seconds }];
    });
}

export function depart(w: World, to: City['id'], time: number, intro = false, mission = false) {
    const train = w.train;
    if (train.journey) throw Error('Vlak už je na ceste.');
    if (
        mission
            ? w.mission?.phase !== 'accepted' || w.mission.to !== to || !w.enabled.includes(w.mission.topic)
            : !!w.mission
    )
        throw Error('Skontroluj prijatú zákazku.');
    if (intro && (mission ? w.introMissionUsed : train.hasTravelled)) throw Error('Úvodná jazda už prebehla.');
    const route = departures(w).find((r) => r.city.id === to);
    if (!route) throw Error('Najprv dokonči trať.');
    const seconds = intro ? rules.steam.introSeconds : route.seconds;
    train.journey = {
        trainId: train.id,
        from: train.station,
        to,
        departure: time,
        arrival: time + seconds * 1000,
        intro,
        segments: route.segments.map((s) => ({ ...s, seconds: (s.seconds * seconds) / route.seconds })),
    };
    train.hasTravelled = true;
}

function line(a: Point, b: Point, d: number) {
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    return { x: a.x + Math.cos(angle) * d, y: a.y + Math.sin(angle) * d, angle };
}

export function onSegment(s: Segment, d: number) {
    const { start, end, via, center } = s;
    const first = dist(start, via);
    if (!center) return d < first ? line(start, via, d) : line(via, end, d - first);
    const arc = d - first + 0.5;
    if (arc < 0) return line(start, via, d);
    if (arc > Math.PI / 4) return line(via, end, 0.5 + arc - Math.PI / 4);
    const initial = Math.atan2(via.y - start.y, via.x - start.x);
    const sign = Math.sign((via.x - start.x) * (end.y - via.y) - (via.y - start.y) * (end.x - via.x));
    const angle = initial + sign * 2 * arc;
    return { x: center.x + sign * 0.5 * Math.sin(angle), y: center.y - sign * 0.5 * Math.cos(angle), angle };
}

// The engine follows elapsed time. Cars trail by distance, even across a
// change of speed or a bend. Negative distances are still in the station.
export function position(trip: Journey, now: number) {
    const remaining = Math.max(0, trip.arrival - now);
    const total = trip.arrival - trip.departure;
    const passed = Math.max(0, total - remaining);
    const progress = passed / total;
    let elapsed = passed / 1000;
    let index = 0;
    const parts = trip.segments;
    while (index < parts.length - 1 && elapsed >= parts[index].seconds) elapsed -= parts[index++].seconds;
    const part = parts[index];
    const fraction = Math.min(1, elapsed / part.seconds);
    // Ease the first and last part of the introductory ride only. Its clock
    // and every section boundary still match the saved schedule exactly.
    const ramp = Math.min(0.25, 0.65 / part.seconds);
    const ease = (v: number) => (v < ramp ? (v * v * (2 * ramp - v)) / (ramp * ramp) : v);
    let travelled = fraction;
    if (trip.intro && index === 0) travelled = ease(travelled);
    if (trip.intro && index === parts.length - 1) travelled = 1 - ease(1 - travelled);
    const distance = travelled * part.length;
    const car = (offset: number) => {
        let i = index,
            d = distance - offset;
        while (i > 0 && d < 0) d += parts[--i].length;
        return d < 0 ? undefined : onSegment(parts[i], d);
    };
    return { index, progress, remaining, fraction, engine: onSegment(part, distance), car, part };
}
