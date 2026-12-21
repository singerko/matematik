import { qualities, type Quality } from './quality';
import { christmasTree, santa } from './christmas';
import { rules } from '../../lib/express/config';
import { development } from '../../lib/express/growth';
import { paintRoute, paintTrain, type Highlight } from './locomotive';
import { rail } from './rails';
import { bridge, tunnel, clipTunnels } from './structures';
import { crossing, adjacent, ports, type Track } from '../../lib/express/network';
import { key, noise, same, visible, type World, type Point } from '../../lib/express/world';

import { box, oval, triangle, type Pen } from './drawing';
import { animal } from './wildlife';
import { building, townLife, waterfall } from './village';
import { bankCorner, colors, planScenery, type Scene, type View, type Wildlife } from './scenery';

export type Camera = Point & { zoom: number };

function tree(c: Pen, x: number, y: number, t: number, view: View, pine: boolean) {
    oval(c, '#38643b40', x + 3, y, 10, 4);
    box(c, '#865137', x - 2, y - 12, 4, 12);
    x += Math.sin(t * 1.6 + y);
    const snow = view.season === 'winter';
    if (pine) {
        triangle(c, '#13634d', x, y - 4, 11, 21);
        triangle(c, snow ? '#ccecf5' : '#238455', x, y - 10, 10, 19);
        triangle(c, snow ? '#ffffff' : '#48aa60', x, y - 17, 7, 14);
    } else {
        const { crown, leaf } = colors[view.season];
        oval(c, crown, x, y - 17, 12, 11);
        oval(c, leaf, x - 3, y - 20, 9);
        oval(c, leaf, x + 5, y - 19, 6);
        if (view.season === 'spring') {
            for (const dx of [-6, 0, 6]) oval(c, '#fff6fa', x + dx, y - 22 + (dx % 4), 2.4);
        }
    }
}

function outcrop(c: Pen, winter: boolean) {
    oval(c, '#172b4355', 0, 15, 27, 9);
    const stone = (x: number, y: number, size: number) => {
        c.save();
        c.translate(x, y);
        c.scale(size, size);
        c.beginPath();
        c.moveTo(-18, -3);
        c.lineTo(-14, -23);
        c.lineTo(-5, -33);
        c.lineTo(9, -31);
        c.lineTo(18, -16);
        c.lineTo(16, 0);
        c.lineTo(-6, 3);
        c.closePath();
        c.fillStyle = '#4b4659';
        c.fill();
        c.strokeStyle = '#333145';
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#887f92';
        c.beginPath();
        c.moveTo(-17, -4);
        c.lineTo(-13, -22);
        c.lineTo(5, -25);
        c.lineTo(-2, -7);
        c.fill();
        c.fillStyle = winter ? '#f5fcff' : '#c6b8af';
        c.beginPath();
        c.moveTo(-14, -22);
        c.lineTo(-5, -33);
        c.lineTo(9, -31);
        c.lineTo(4, -23);
        c.fill();
        c.restore();
    };
    stone(-5, 9, 1);
    stone(13, 14, 0.72);
    stone(-16, 18, 0.5);
    // Keep the no-entry sign visible even when the terrain is darkened.
    box(c, '#453a36', 2, 8, 4, 15);
    oval(c, '#ffffff', 4, 8, 11);
    oval(c, '#c91e31', 4, 8, 9);
    box(c, '#ffffff', -2, 6, 12, 4, 1);
}

function station(c: Pen, home: boolean, t: number, night: boolean) {
    oval(c, '#659749', 1, 12, 31, 15);
    oval(c, '#ffdb91', 0, 9, 31, 15);
    for (let i = 0; i < 3; i++) {
        const rise = (t * 12 + i * 9) % 27;
        c.globalAlpha = 1 - rise / 27;
        oval(c, '#fff', 14 + rise * 0.35, -23 - rise, 3 + rise * 0.18);
    }
    c.globalAlpha = 1;
    if (night) oval(c, '#ffe7924a', 0, 2, 34, 25);
    box(c, '#91503e', 10, -25, 7, 21);
    box(c, '#b77344', -23, -6, 46, 23);
    box(c, '#fff1c1', -23, -9, 46, 23);
    for (const x of [-18, 10]) {
        box(c, '#265574', x, -3, 8, 11);
        box(c, night ? '#fff599' : '#80dfff', x + 1, -2, 6, 6);
    }
    box(c, home ? '#e65337' : '#3653af', -26, -15, 52, 10, 4);
    box(c, home ? '#ff8b42' : '#6d93ef', -23, -19, 46, 7, 4);
    box(c, '#ffe19b', -9, -14, 18, 30);
    box(c, '#754435', -5, 3, 10, 13, 4);
    triangle(c, home ? '#ba3937' : '#343e90', 0, -14, 14, 13);
    oval(c, '#384265', 0, -7, 6);
    oval(c, 'white', 0, -7, 4.6);
    box(c, '#384265', -1, -11, 2, 5);
    box(c, '#384265', 0, -8, 3, 2);
}

// The same miniature is used on the map and on station cards.
export function settlement(c: Pen, home: boolean, level: number, t: number, night = false) {
    if (home) {
        station(c, true, t, night);
        return;
    }
    const roofs = ['#c45132', '#2773b5', '#b8497d', '#604fa8'];
    const house = (x: number, y: number, floors: number, color: number) => {
        const h = 7 * floors + 4;
        box(c, '#394d78', x - 6, y - h, 14, h, 1);
        box(c, level >= 4 ? '#a1dbfa' : '#ffdc96', x - 7, y - h, 12, h, 1);
        for (let i = 0; i < floors; i++)
            for (let j = 0; j < 2; j++)
                box(
                    c,
                    (i + j) % 3 === 0 || night ? '#fff5b4' : '#315889',
                    x - 5 + j * 5,
                    y - h + 3 + i * 7,
                    3,
                    4,
                    0.6
                );
        if (floors < 3) triangle(c, roofs[color], x - 1, y - h + 1, 9, 7);
        else box(c, roofs[color], x - 8, y - h - 2, 16, 4, 1);
    };
    oval(c, '#437e64', 1, 11, 30, 15);
    oval(c, level < 3 ? '#fbdc91' : '#c6ebdb', 0, 9, 30, 15);
    if (level >= 2) {
        house(-19, 4, level === 2 ? 1 : level - 1, 0);
        house(19, 5, level === 2 ? 1 : level, 1);
    }
    if (level >= 3) {
        house(-8, -6, level - 1, 3);
        house(8, -5, level === 5 ? 5 : level - 1, 2);
    }
    if (level === 5) {
        box(c, '#305782', 7, -55, 2, 13);
        oval(c, '#ffb330', 8, -55, 3 + Math.sin(t * 3) * 0.6);
        box(c, '#fffada', 6, -56, 3, 2);
    }
    c.save();
    c.translate(0, level === 1 ? 1 : 6);
    c.scale(level === 1 ? 0.72 : 0.62, 0.72);
    station(c, false, t, night);
    c.restore();
    for (const side of [-1, 1]) {
        const x = side * 22;
        box(c, '#80543c', x - 1, 7, 3, 9);
        oval(c, '#117968', x, 6, 6, 8);
        oval(c, '#89d855', x - 1, 4, 5, 5);
    }
    if (level >= 4) {
        for (const x of [-16, 16]) {
            box(c, '#2d4c6a', x - 1, 8, 2, 12);
            oval(c, '#ffe68a', x, 7, 3);
        }
    }
}

function drawTrack(c: Pen, track: Track) {
    if (track.structure === 'bridge') {
        c.save();
        c.rotate(((track.rotation % 2) * Math.PI) / 2);
        bridge(c, track);
        c.restore();
    }
    rail(c, track);
    if (track.structure === 'tunnel') tunnel(c, track);
}

type Creature = { x: number; y: number; species: Wildlife; phase: number };
type MovingDetail = Point & { kind: 'mill' | 'falls' | 'lake' | 'river'; phase: number };
export type MapLayer = {
    buffer?: HTMLCanvasElement;
    id?: string;
    world?: World;
    creatures?: Creature[];
    moving?: MovingDetail[];
};

export function releaseLayer(layer?: MapLayer) {
    if (!layer) return;
    if (layer.buffer) layer.buffer.width = layer.buffer.height = 0;
    layer.buffer = layer.id = layer.world = layer.creatures = layer.moving = undefined;
}

export function paint(
    c: Pen,
    w: World,
    cam: Camera,
    selected: Point,
    width: number,
    height: number,
    t: number,
    preview?: { track: Track; cells: Point[] },
    highlight?: Highlight,
    view: View = { season: 'summer', night: false },
    scenery = planScenery(w),
    trainTime?: number,
    quality: Quality = 'high',
    layer?: MapLayer
) {
    const detail = qualities[quality];
    if (!width || !height) return;
    const z = cam.zoom;
    const px = (x: number) => width / 2 + (x - cam.x) * z;
    const py = (y: number) => height / 2 + (y - cam.y) * z;
    const towns = visible(w);
    const winter = view.season === 'winter';
    const background = (pen: Pen, time: number, moving?: MovingDetail[]) =>
        paintBackground(
            pen,
            w,
            cam,
            selected,
            width,
            height,
            time,
            preview,
            highlight,
            view,
            scenery,
            quality,
            moving
        );
    let creatures: Creature[];
    // Keep at most one viewport texture. Close views retain full animation.
    const pixels = c.canvas.width * c.canvas.height;
    if (layer && !preview && !highlight && (quality === 'low' || z < 36) && pixels <= 4_194_304) {
        const id = [
            quality,
            c.canvas.width,
            c.canvas.height,
            w.revision,
            width,
            height,
            cam.x,
            cam.y,
            z,
            selected.x,
            selected.y,
            view.season,
            view.night,
            view.christmas,
        ].join('/');
        if (layer.id !== id || layer.world !== w || !layer.creatures) {
            const buffer = (layer.buffer ??= document.createElement('canvas'));
            if (buffer.width !== c.canvas.width) buffer.width = c.canvas.width;
            if (buffer.height !== c.canvas.height) buffer.height = c.canvas.height;
            const pen = buffer.getContext('2d')!;
            pen.setTransform(c.getTransform());
            layer.moving = [];
            layer.creatures = background(pen, 0, quality === 'low' ? undefined : layer.moving);
            layer.world = w;
            layer.id = id;
        }
        creatures = layer.creatures;
        c.save();
        c.resetTransform();
        c.drawImage(layer.buffer!, 0, 0);
        c.restore();
        for (const { x, y, kind, phase } of layer.moving!) {
            c.save();
            c.translate(px(x), py(y));
            c.scale(z / 60, z / 60);
            if (kind === 'mill') building(c, kind, t + phase, view);
            else {
                if (view.night) c.globalAlpha = 0.55;
                if (kind === 'falls') waterfall(c, t);
                else {
                    c.fillStyle = '#aff8ff';
                    const dy = kind === 'lake' ? -4 : ((t * 8 + phase) % 36) - 18;
                    c.fillRect(Math.sin(t + phase) * 9 - 6, dy, 12, 2);
                }
            }
            c.restore();
        }
    } else {
        releaseLayer(layer);
        creatures = background(c, t);
    }
    if (view.christmas === 'eve' && !preview) santa(c, t, width, height);
    if (trainTime !== undefined && !preview) paintTrain(c, w, cam, width, height, t, trainTime);
    for (const { x, y, species, phase } of creatures) {
        c.save();
        c.translate(px(x), py(y));
        c.scale(z / 60, z / 60);
        animal(c, species, t + phase);
        c.restore();
    }
    for (let i = 0; i < detail.clouds; i++) {
        const x = ((t * 7 + 241 * i) % (width + 170)) - 85,
            y = height * (0.18 + i * 0.32);
        c.globalAlpha = view.night ? 0.1 : 0.18;
        oval(c, 'white', x, y, 45, 11);
        oval(c, 'white', x + 4, y - 8, 20, 12);
        c.globalAlpha = 1;
    }
    if (winter && !preview) {
        const flakes = Math.min(detail.flakes, Math.round((width * height) / 7200));
        for (let i = 0; i < flakes; i++) {
            const x = noise(w.seed, i, 44) * width + Math.sin(t + i) * 6;
            const y = (noise(w.seed, i, 14) * height + (7 + (i % 6)) * t) % height;
            oval(c, '#ffffffaa', x, y, i % 3 ? 1.1 : 1.7);
        }
    }
    // Keep platform names over the atmospheric layer.
    for (const town of towns) {
        const x = px(town.x),
            y = py(town.y);
        if (x < -100 || x > width + 100 || y < -90 || y > height + 90) continue;
        if (preview || (z < 32 && !same(town, selected))) continue;
        c.font = 'bold 13px system-ui';
        c.textAlign = 'center';
        const length = Math.min(3.4 * z, c.measureText(town.name).width + 18);
        const south = w.tracks[key(adjacent(town, 2))];
        const moveAside = south && ports(south).includes(0);
        const offset = z * 0.22 + length / 2;
        const labelX =
            moveAside && x > offset + length / 2 + 2
                ? x - offset
                : moveAside && x + offset + length / 2 < width - 3
                ? x + offset
                : x;
        const labelY = y + z * 0.5 + 3;
        if (labelY + 23 > height) continue;
        box(
            c,
            town.id !== 'home' && !w.enabled.includes(town.id) ? '#53627b' : '#173450',
            labelX - length / 2,
            labelY,
            length,
            23,
            11
        );
        c.fillStyle = 'white';
        c.fillText(town.name, labelX, labelY + 16, length - 10);
    }
}

function paintBackground(
    c: Pen,
    w: World,
    cam: Camera,
    selected: Point,
    width: number,
    height: number,
    t: number,
    preview: { track: Track; cells: Point[] } | undefined,
    highlight: Highlight | undefined,
    view: View,
    scenery: ReturnType<typeof planScenery>,
    quality: Quality,
    moving?: MovingDetail[]
) {
    const detail = qualities[quality];
    const z = cam.zoom;
    const px = (x: number) => width / 2 + (x - cam.x) * z;
    const py = (y: number) => height / 2 + (y - cam.y) * z;
    c.fillStyle = '#60c8db';
    c.fillRect(0, 0, width, height);
    const left = Math.max(0, Math.floor(cam.x - width / (2 * z)) - 1);
    const top = Math.max(0, Math.floor(cam.y - height / (2 * z)) - 1);
    const right = Math.min(w.size, Math.ceil(cam.x + width / (2 * z)) + 2);
    const bottom = Math.min(w.size, Math.ceil(cam.y + height / (2 * z)) + 2);
    const towns = visible(w);
    const palette = colors[view.season];
    const stations = new Set(towns.map(key));
    const winter = view.season === 'winter';
    const trees: Point[] = [];
    const creatures: Creature[] = [];
    const buildings: { x: number; y: number; kind: Scene; phase: number }[] = [];
    // Contiguous terrain of the same colour is one span per row.
    for (let y = top; y < bottom; y++) {
        const border = Math.sin(y * 0.49 + (w.seed % 13)) * 1.65;
        const band = (x: number) =>
            y < 3 ? 0 : x < w.size * 0.4 + border ? 1 : x < w.size * 0.65 + border ? 2 : 3;
        for (let x = left; x < right; ) {
            const start = x,
                colour = band(x++);
            while (x < right && band(x) === colour) x++;
            c.fillStyle = palette.ground[colour];
            c.fillRect(px(start - 0.5), py(y - 0.5), (x - start) * z + 1, z + 1);
        }
    }
    // Paint banks first, then join adjacent water tiles, including diagonal bends.
    const banks = new Path2D();
    for (let y = top; y < bottom; y++)
        for (let x = left; x < right; x++) {
            const kind = w.tiles[y][x];
            if (kind !== 'river' && kind !== 'lake') continue;
            banks.moveTo(px(x), py(y));
            banks.lineTo(px(x) + 0.1, py(y));
            for (const [dx, dy] of [
                [1, 0],
                [0, 1],
                [1, 1],
                [-1, 1],
            ]) {
                if (w.tiles[y + dy]?.[x + dx] === kind) {
                    banks.moveTo(px(x), py(y));
                    banks.lineTo(px(x + dx), py(y + dy));
                }
            }
        }
    for (const [i, color] of [
        view.season === 'winter' ? '#fff' : '#f4da89',
        '#85eef1',
        palette.water,
    ].entries()) {
        c.strokeStyle = color;
        c.lineWidth = z * (0.94 - i * 0.1);
        c.lineCap = 'round';
        c.stroke(banks);
    }
    for (let y = top; y < bottom; y++)
        for (let x = left; x < right; x++) {
            const cell = key({ x, y });
            if (stations.has(cell) || w.tracks[cell] || w.rocks?.[cell]) continue;
            const kind = w.tiles[y][x];
            const n = noise(w.seed + 41, x, y);
            const feature = scenery.get(cell);
            const phase = n * 24;
            c.save();
            c.translate(px(x), py(y));
            c.scale(z / 60, z / 60);
            if (
                view.christmas &&
                !feature &&
                !bankCorner(w, x, y) &&
                ((kind === 'forest' && n < 0.45) ||
                    (kind === 'grass' &&
                        (n < 0.1 ||
                            stations.has(key({ x: x - 1, y })) ||
                            stations.has(key({ x: x + 1, y })))))
            ) {
                trees.push({ x, y });
            } else if (kind === 'river' || kind === 'lake') {
                if (moving && !same(selected, { x, y })) {
                    if (feature === 'falls' || (z >= 24 && n < 0.6))
                        moving.push({ x, y, kind: feature === 'falls' ? 'falls' : kind, phase });
                } else if (feature === 'falls') waterfall(c, t);
                else
                    for (let i = 0; i < detail.ripples; i++) {
                        const dy = kind === 'lake' ? i * 12 - 13 : ((i * 12 + t * 8 + phase) % 36) - 18;
                        box(c, '#aff8ff', Math.sin(i * 12 + t + phase) * 9 - 6, dy, 12, 2);
                    }
            } else if (kind === 'forest' && !bankCorner(w, x, y)) {
                tree(c, -13, 4, t + n, view, y < 4 || n < 0.42);
                if (quality !== 'low' && z >= 22)
                    tree(c, 12, feature === 'deer' ? 1 : 9, t + n, view, y < 4 || n > 0.6);
                if (quality === 'high' && feature !== 'deer' && z >= 36)
                    tree(c, -5, 25, t + n, view, n < 0.55);
            } else if (kind === 'mountain') {
                triangle(c, '#62789a', 0, 18, 30, 51);
                triangle(c, '#96a5b8', -7, 18, 19, 44);
                triangle(c, '#fff', 0, -12, 13, 22);
            } else if (z >= 32) {
                for (let i = 0; i < detail.grass; i++) {
                    const dx = noise(w.seed + i, x, y) * 46 - 23,
                        dy = noise(w.seed + 9 + i, x, y) * 46 - 23;
                    oval(c, palette.grass, dx, dy, 3, 1.7);
                    if (n < 0.24)
                        oval(
                            c,
                            i === 1 ? 'white' : view.season === 'winter' ? '#eefaff' : '#fff476',
                            dx,
                            dy - 2,
                            2
                        );
                }
            }
            if (feature === 'field') building(c, feature, t, view);
            else if (moving && feature === 'mill' && !same(selected, { x, y }))
                moving.push({ x, y, kind: feature, phase });
            else if (feature === 'park' || feature === 'mill' || feature === 'barn' || feature === 'street')
                buildings.push({ x, y, kind: feature, phase });
            else if (
                feature &&
                feature !== 'falls' &&
                z >= 26 &&
                n < detail.wildlife &&
                !(feature === 'butterfly' && (view.night || view.season === 'winter'))
            )
                creatures.push({ x, y, species: feature, phase });
            c.restore();
        }
    if (view.night) {
        c.fillStyle = winter ? '#122350a3' : '#10235495';
        c.fillRect(0, 0, width, height);
    }
    for (const { x, y } of trees) {
        c.save();
        c.translate(px(x), py(y));
        c.scale(z / 60, z / 60);
        christmasTree(c, t + x + y, view.night);
        c.restore();
    }
    // Draw the network above the terrain and below the station platforms.
    for (let y = top; y < bottom; y++)
        for (let x = left; x < right; x++) {
            const cell = key({ x, y });
            const track = w.tracks[cell];
            if (!track && !w.rocks?.[cell]) continue;
            c.save();
            c.translate(px(x), py(y));
            c.scale(z / 60, z / 60);
            if (track) drawTrack(c, track);
            else outcrop(c, winter);
            c.restore();
        }
    for (const { x, y, kind, phase } of buildings) {
        c.save();
        c.translate(px(x), py(y));
        c.scale(z / 60, z / 60);
        building(c, kind, t + phase, view);
        c.restore();
    }
    if (preview)
        for (const cell of preview.cells) {
            if (cell.x < left || cell.x >= right || cell.y < top || cell.y >= bottom) continue;
            c.save();
            c.translate(px(cell.x), py(cell.y));
            c.scale(z / 60, z / 60);
            box(c, '#135864ad', -27, -27, 54, 54, 9);
            const structure = crossing(w.tiles[cell.y][cell.x]);
            box(c, structure ? '#ffcd70' : '#8fffe4', -24, -24, 48, 48, 7);
            if (same(cell, selected)) drawTrack(c, { ...preview.track, structure });
            else {
                box(c, '#12716a', -11, -2, 22, 4);
                box(c, '#12716a', -2, -11, 4, 22);
            }
            c.restore();
        }
    if (highlight) {
        c.save();
        clipTunnels(c, w, cam, width, height);
        paintRoute(c, cam, width, height, t, highlight);
        c.restore();
    } else {
        c.beginPath();
        c.roundRect(px(selected.x - 0.5), py(selected.y - 0.5), z, z, z * 0.2);
        c.strokeStyle = '#714517';
        c.lineWidth = 5;
        c.stroke();
        c.strokeStyle = '#ffeb6a';
        c.lineWidth = 3;
        c.stroke();
    }
    for (const town of towns) {
        const x = px(town.x),
            y = py(town.y);
        if (x < -100 || y < -90 || x > width + 100 || y > height + 90) continue;
        c.save();
        c.translate(x, y);
        c.scale(z / 60, z / 60);
        for (let d = 0; d < 4; d++) {
            const neighbor = w.tracks[key(adjacent(town, d))];
            if (!neighbor || !ports(neighbor).includes((d + 2) % 4)) continue;
            c.save();
            c.rotate((d * Math.PI) / 2);
            c.beginPath();
            c.rect(-12, -31, 24, 31);
            c.clip();
            rail(c, { ...neighbor, shape: 'straight', rotation: 0 });
            c.restore();
        }
        const level = development(town).level;
        settlement(c, town.id === 'home', level, t, view.night);
        if (z >= 36) townLife(c, level, t + town.x, view.night);
        if (town.id === 'home' && w.festival?.decoration) {
            const { color, accent, symbol } = rules.events[w.festival.decoration];
            for (const x of [-23, 23]) {
                box(c, '#303e60', x - 1, -42, 2, 29);
                box(c, color, x - 8, -42, 16, 18, 3);
                c.font = 'bold 13px sans-serif';
                c.textAlign = 'center';
                c.fillStyle = accent;
                c.fillText(symbol, x, -29);
                oval(c, '#ffe78c', x, -43, 2);
            }
        }
        c.restore();
    }
    return creatures;
}
