import { clipTunnels } from './structures';
import { onSegment, position, type Journey } from '../../lib/express/journey';
import { rules, type EventId, type TrainType } from '../../lib/express/config';
import { trains, type World, type Train, type Point } from '../../lib/express/world';
import type { Camera } from './landscape';

type Pen = CanvasRenderingContext2D;
export type Highlight = Journey['segments'];

export function locomotivePoint(world: World, time: number, train = world.train) {
    if (train.journey) return position(train.journey, time).engine;
    const station = world.cities.find((c) => c.id === train.station)!;
    return { x: station.x, y: station.y + 0.17, angle: 0 };
}

export function vehicle(c: Pen, model: TrainType, engine = true, phase = 0, shade = '#1e70bb', theme?: EventId) {
    function rect(color: string, x: number, y: number, w: number, h: number, r = 2) {
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
    }
    function circle(color: string, x: number, y: number, r: number) {
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
    }
    rect('#18334b55', -18, -7, 38, 21, 5);
    rect('#19243e', -19, -8, 38, 16, 4);
    for (const side of [-1, 1])
        for (const x of [-11, 0, 11]) {
            const y = side * 8;
            circle('#15223b', x, y, 4.4);
            circle('#899bb3', x, y, 3.2);
            circle('#ffe791', x + 1.6 * Math.cos(phase), y + 1.6 * Math.sin(phase), 1.3);
        }
    rect('#ffe5a0', -16, -7, 32, 14);
    if (theme) {
        const { color, accent, symbol } = rules.events[theme];
        shade = color;
        if (engine) {
            rect(color, -19, -10, 39, 20, 7);
            rect(accent, -17, -8, 34, 16, 5);
            rect(color, -16, -6, 32, 12, 4);
            rect('#102950', 6, -8, 9, 16, 4);
            rect('#8cffff', 10, -5, 3, 10);
            for (const y of [-5, 5]) circle('#fffec9', 18, y, 2);
            c.fillStyle = accent;
            c.font = 'bold 15px sans-serif';
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(symbol, -6, 1);
            return;
        }
    }
    if (!engine) {
        if (model === 'freight') {
            rect(shade, -16, -7, 32, 14);
            for (let i = -13; i < 15; i += 5) rect('#ffd993', i, -6, 2, 12);
            return;
        }
        rect(shade, -15, -6, 30, 12, 3);
        for (let x = -11; x <= 10; x += 7) rect('#d3faff', x, -5, 4, 10, 1);
        rect(shade, -14, -2, 28, 4);
        return;
    }
    if (model === 'diesel' || model === 'freight') {
        const freight = model === 'freight';
        rect(freight ? '#874227' : '#154964', -18, -8, 36, 16);
        rect(freight ? '#ff8b38' : '#ffc527', -17, -6, 34, 12);
        rect('#182f48', -16, -5, 18, 10);
        for (let x = -14; x < 2; x += 4) rect('#8793a7', x, -4, 2, 8);
        rect(freight ? '#d64529' : '#fff09a', 4, -9, 12, 18);
        rect('#163552', 10, -7, 4, 14);
        rect('#8fddfa', 11, -5, 2, 10);
        if (freight) for (const x of [-10, -2]) circle('#394863', x, 0, 4);
        for (const y of [-5, 5]) circle('#fffddd', 17, y, 2);
        return;
    }
    if (model === 'electric') {
        rect('#1369ce', -18, -9, 36, 18, 5);
        rect('#79edff', -16, -7, 32, 14, 4);
        for (const x of [-15, 11]) rect('#122248', x, -6, 4, 12);
        rect('#2471b1', -9, -6, 18, 12);
        c.strokeStyle = '#ffeb5d';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-8, 0);
        c.lineTo(0, -6);
        c.lineTo(8, 0);
        c.lineTo(0, 6);
        c.closePath();
        c.stroke();
        rect('#fffbbe', 16, -4, 2, 8);
        return;
    }
    if (model === 'bullet' || model === 'express' || model === 'space') {
        const space = model === 'space';
        const paint = space ? '#903fda' : model === 'bullet' ? '#f5fbff' : '#e12e60';
        const stripe = space ? '#ffbe4a' : model === 'bullet' ? '#13a7cf' : '#ffb833';
        if (space) {
            for (const y of [-10, 6]) rect('#ff8460', -19, y, 12, 4);
            circle('#53f4ff', -18, 0, 5);
        }
        rect(paint, -17, -9, 27, 18, 4);
        c.fillStyle = paint;
        c.beginPath();
        c.ellipse(8, 0, model === 'bullet' ? 15 : 12, 9, 0, 0, Math.PI * 2);
        c.fill();
        rect(stripe, -17, -2, 34, 4);
        rect('#182644', 3, -7, 10, 14, 5);
        rect('#75dfff', 8, -5, 3, 9);
        if (space) {
            c.fillStyle = '#ffe062';
            c.beginPath();
            for (let i = 0; i < 10; i++) {
                const a = (i * Math.PI) / 5;
                const r = i % 2 ? 3 : 7;
                c.lineTo(-7 + Math.cos(a) * r, Math.sin(a) * r);
            }
            c.fill();
        } else for (let i = -14; i < 1; i += 5) rect('#163151', i, -5, 3, 10);
        circle('#fffac9', 18, 0, 2);
        return;
    }
    rect('#ce392c', -18, -9, 16, 18, 3);
    rect('#ff7850', -16, -7, 12, 14);
    rect('#24334d', -14, -5, 9, 10);
    rect('#91eaff', -12, -4, 5, 8);
    rect('#202942', -2, -6, 18, 12, 4);
    rect('#59627b', 0, -4, 13, 3);
    rect('#ffbf38', 2, -6, 3, 12, 0);
    rect('#db3727', 15, -8, 4, 16);
    circle('#fffacc', 18, 0, 3.5);
    circle('#090f25', 11, 0, 5);
    circle('#637892', 11, 0, 3.3);
    circle('#17223d', 11, 0, 2);
}

export function paintRoute(
    c: Pen,
    cam: Camera,
    width: number,
    height: number,
    t: number,
    highlight?: Highlight
) {
    const z = cam.zoom;
    const px = (x: number) => width / 2 + (x - cam.x) * z;
    const py = (y: number) => height / 2 + (y - cam.y) * z;
    c.save();
    if (highlight) {
        c.beginPath();
        for (const part of highlight)
            for (let i = 0; i <= 16; i++) {
                const p = onSegment(part, (part.length * i) / 16);
                c.lineTo(px(p.x), py(p.y));
            }
        c.lineJoin = 'round';
        c.lineWidth = Math.max(6, z * 0.34);
        c.strokeStyle = '#ffcb385e';
        c.stroke();
        c.lineWidth = 3;
        c.strokeStyle = '#fffab0';
        c.setLineDash([6, 7]);
        c.lineDashOffset = -t * 8;
        c.stroke();
        c.setLineDash([]);
    }
    c.restore();
}

// Keep timetable and geometry untouched. Draw neighbouring engines on parallel lanes.
export function fleetPoints(w: World, now: number) {
    const points = trains(w)
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((train) => ({ train, ...locomotivePoint(w, now, train), dx: 0, dy: 0 }));
    for (const p of points) {
        const near = points.filter((q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.85);
        if (near.length === 1) continue;
        const index = near.indexOf(p);
        if (!p.train.journey) {
            const cols = Math.min(3, near.length);
            p.dx = ((index % cols) - (cols - 1) / 2) * 0.67;
            p.dy = Math.floor(index / cols) * 0.42;
        } else {
            const lane = (index - (near.length - 1) / 2) * 0.4;
            if (Math.abs(Math.cos(p.angle)) > 0.7) p.dy = lane;
            else p.dx = lane;
        }
    }
    return points;
}

export function paintTrain(
    c: Pen,
    w: World,
    cam: Camera,
    width: number,
    height: number,
    t: number,
    now: number
) {
    c.save();
    clipTunnels(c, w, cam, width, height);
    for (const { train, dx, dy } of fleetPoints(w, now)) {
        paintEngine(c, w, cam, width, height, t, now, train, dx, dy);
    }
    c.restore();
}
function paintEngine(
    c: Pen,
    w: World,
    cam: Camera,
    width: number,
    height: number,
    t: number,
    now: number,
    train: Train,
    dx: number,
    dy: number
) {
    const z = cam.zoom;
    const px = (x: number) => width / 2 + (x - cam.x) * z;
    const py = (y: number) => height / 2 + (y - cam.y) * z;
    c.save();
    c.translate(dx * z, dy * z);
    const trip = train.journey;
    const state = trip && position(trip, now);
    const engine = state?.engine ?? locomotivePoint(w, now, train);
    const moving = trip && state;
    const run = trip ? Math.max(0, Math.min(1, (now - trip.departure) / 1200, (trip.arrival - now) / 1200)) : 0;
    const phase = moving && t ? (now - trip!.departure) / 175 : 0;
    const scale = moving ? z / 60 : Math.max(0.82, z / 56);
    const outside = (p: Point, margin: number) =>
        Math.abs(p.x + dx - cam.x) * z > width / 2 + margin ||
        Math.abs(p.y + dy - cam.y) * z > height / 2 + margin;
    const draw = (p: Point & { angle: number }, index: number) => {
        if (outside(p, scale * 40)) return;
        c.save();
        c.translate(px(p.x), py(p.y));
        c.rotate(p.angle);
        c.scale(scale, scale);
        if (index === 0 && moving) {
            const glow = c.createRadialGradient(19, 0, 1, 19, 0, 13);
            glow.addColorStop(0, '#fffac4');
            glow.addColorStop(1, '#ffe97b00');
            c.fillStyle = glow;
            c.fillRect(15, -13, 19, 26);
            c.translate(0, t ? Math.sin(phase * 2) * run * 0.5 : 0);
        }
        vehicle(c, train.type, index === 0, phase, index === 1 ? '#1e70bb' : '#b66113', train.theme);
        c.restore();
    };
    if (state) {
        for (let i = train.capacity; i > 0; i--) {
            const car = state.car((i * 41) / 60);
            if (car) draw(car, i);
        }
    }
    draw(engine, 0);
    if (train.type === 'steam' && !outside(engine, scale * 60))
        for (let i = 0; i < 4; i++) {
            const age = (t * 0.63 + i / 4) % 1;
            const x = px(engine.x) + scale * (Math.cos(engine.angle) * (11 - age * 24) + age * 9);
            const y = py(engine.y) + scale * (Math.sin(engine.angle) * (11 - age * 24) - age * (20 + run * 12));
            c.fillStyle = 'rgba(255,255,255,' + 0.78 * (1 - age) + ')';
            c.beginPath();
            c.arc(x, y, (2 + age * 7) * scale, 0, Math.PI * 2);
            c.fill();
        }
    c.restore();
}
