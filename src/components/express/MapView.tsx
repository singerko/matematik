import { adaptiveQuality, nextFrame, qualities, type Quality } from './quality';
import { hear, listen } from './sound';
import { Appearance, loadAppearance } from './Appearance';
import { planScenery, viewAt, standardView } from './scenery';
import { fleetPoints, type Highlight } from './locomotive';
import { options, type Track } from '../../lib/express/network';
import { useEffect, useRef, useMemo, useState } from 'react';
import { LocateFixed, Minus, Plus, Trophy } from 'lucide-react';
import { trains, same, visible, type World, type Point } from '../../lib/express/world';
import { paint, releaseLayer, type Camera } from './landscape';

type Props = {
    sounds?: boolean;
    animations?: boolean;
    onHonors?: () => void;
    frozenAt?: number;
    highlight?: Highlight;
    follow: boolean;
    onTrain: (id: string) => void;
    track?: Track;
    world: World;
    selected: Point;
    onSelect: (point: Point) => void;
};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export default function MapView({
    sounds = false,
    animations = true,
    onHonors,
    frozenAt,
    highlight,
    follow,
    onTrain,
    track,
    world,
    selected,
    onSelect,
}: Props) {
    const [appearance, setAppearance] = useState(loadAppearance);
    const automatic = useRef<Quality>('high');
    const scenery = useMemo(() => planScenery(world), [world]);
    const canvas = useRef<HTMLCanvasElement>(null);
    const camera = useRef<Camera | null>(null);
    const soundScene = useRef<() => ReturnType<typeof hear> | undefined>(() => undefined);
    useEffect(() => {
        soundScene.current = () => {
            const cam = camera.current;
            const el = canvas.current;
            if (!cam || !el?.clientWidth || !el.clientHeight) return;
            const now = Date.now();
            return hear(world, scenery, cam, el.clientWidth, el.clientHeight, viewAt(now, appearance).night, now);
        };
    }, [world, scenery, appearance]);
    useEffect(() => {
        if (sounds && frozenAt === undefined) return listen(() => soundScene.current());
    }, [sounds, frozenAt]);
    const controls = useRef<{ zoom: (factor: number) => void; center: () => void } | null>(null);
    useEffect(() => {
        const el = canvas.current!;
        const ctx = el.getContext('2d')!;
        const moving = trains(world).some((t) => t.journey);
        const layer = follow ? undefined : {};
        const preview = track ? { track, cells: options(world, track) } : undefined;
        const home = world.cities[0];
        const first = visible(world)[1];
        const target =
            first &&
            (same(home, selected) || (track && Math.hypot(home.x - selected.x, home.y - selected.y) < 4))
                ? first
                : selected;
        const framePair = {
            x: (home.x + target.x) / 2,
            y: (home.y + target.y) / 2,
            zoom: clamp(
                Math.min(
                    el.clientWidth / (Math.abs(home.x - target.x) + 3),
                    el.clientHeight / (Math.abs(home.y - target.y) + 3)
                ),
                16,
                60
            ),
        };
        const cam = (camera.current ??= framePair);
        if ('id' in selected && !track) Object.assign(cam, framePair);
        if (highlight?.length && !follow) {
            const points = highlight.flatMap((s) => [s.start, s.via, s.end]);
            const xs = points.map((p) => p.x),
                ys = points.map((p) => p.y);
            const left = Math.min(...xs),
                right = Math.max(...xs),
                top = Math.min(...ys),
                bottom = Math.max(...ys);
            cam.x = (left + right) / 2;
            cam.y = (top + bottom) / 2;
            cam.zoom = clamp(
                Math.min(el.clientWidth / (right - left + 3), el.clientHeight / (bottom - top + 3)),
                10,
                75
            );
        }
        if (follow) cam.zoom = Math.max(78, cam.zoom);
        if (
            track &&
            (Math.abs(cam.x - selected.x) * cam.zoom > el.clientWidth / 2 - 30 ||
                Math.abs(cam.y - selected.y) * cam.zoom > el.clientHeight / 2 - 30)
        ) {
            cam.x = selected.x;
            cam.y = selected.y;
        }
        let width = 0,
            height = 0,
            frame = 0,
            deadline = -Infinity,
            sampleStart = 0,
            frames = 0;
        const choice = appearance.quality ?? 'auto';
        if (choice !== 'auto') automatic.current = 'high';
        let quality = choice === 'auto' ? automatic.current : choice;
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        const still = () => !animations || reduced.matches;
        function draw(time = performance.now()) {
            if (document.hidden) return;
            const now = frozenAt ?? Date.now();
            if (follow) {
                const p = fleetPoints(world, now).find((point) => point.train === world.train)!;
                cam.x = p.x + p.dx;
                cam.y = p.y + p.dy;
            }
            cam.x = clamp(cam.x, 0, world.size - 1);
            cam.y = clamp(cam.y, 0, world.size - 1);
            const t = frozenAt !== undefined || still() ? 0 : time / 1000;
            const view = viewAt(now, frozenAt === undefined ? appearance : standardView);
            paint(ctx, world, cam, selected, width, height, t, preview, highlight, view, scenery, now, quality, layer);
        }
        const resize = () => {
            width = el.clientWidth;
            height = el.clientHeight;
            el.dataset.quality = quality;
            const ratio = Math.min(qualities[quality].pixelRatio, window.devicePixelRatio);
            el.width = Math.round(width * ratio);
            el.height = Math.round(height * ratio);
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        };
        const observer = new ResizeObserver(() => {
            resize();
            draw();
        });
        observer.observe(el);
        const loop = (time: number) => {
            if (time >= deadline - 1) {
                if (choice === 'auto' && time - sampleStart >= 2000) {
                    const next = adaptiveQuality(quality, (frames * 1000) / (time - sampleStart));
                    if (next !== quality) {
                        automatic.current = quality = next;
                        resize();
                    }
                    sampleStart = time;
                    frames = 0;
                }
                draw(time);
                frames++;
                deadline = nextFrame(deadline, time, qualities[quality].fps);
            }
            frame = requestAnimationFrame(loop);
        };
        let clock: number | undefined;
        // A static map only needs the next calendar or automatic lighting change.
        const scheduleDraw = () => {
            const now = new Date();
            const next = new Date(now);
            const hour = now.getHours();
            const auto = appearance.light === 'auto';
            next.setHours(auto && hour < 7 ? 7 : auto && hour < 20 ? 20 : 24, 0, 0, 0);
            clock = window.setTimeout(() => {
                draw();
                scheduleDraw();
            }, moving ? 1000 : Math.max(1, next.getTime() - now.getTime()));
        };
        const restart = () => {
            cancelAnimationFrame(frame);
            clearTimeout(clock);
            if (document.hidden) {
                releaseLayer(layer);
                return;
            }
            if (frozenAt !== undefined) {
                draw();
                return;
            }
            deadline = -Infinity;
            sampleStart = performance.now();
            frames = 0;
            if (!still()) {
                frame = requestAnimationFrame(loop);
                return;
            }
            draw();
            scheduleDraw();
        };
        document.addEventListener('visibilitychange', restart);
        reduced.addEventListener('change', restart);
        restart();
        const zoom = (factor: number, x = width / 2, y = height / 2) => {
            const old = cam.zoom;
            cam.zoom = clamp(old * factor, 16, 104);
            cam.x += (x - width / 2) * (1 / old - 1 / cam.zoom);
            cam.y += (y - height / 2) * (1 / old - 1 / cam.zoom);
            draw();
        };
        controls.current = {
            zoom,
            center: () => {
                cam.x = selected.x;
                cam.y = selected.y;
                draw();
            },
        };
        const pointers = new Map<number, Point>();
        let tap: Point | undefined;
        const pos = (e: PointerEvent | WheelEvent) => {
            const r = el.getBoundingClientRect();
            return { x: e.clientX - r.left, y: e.clientY - r.top };
        };
        el.onwheel = (e) => {
            e.preventDefault();
            const p = pos(e);
            zoom(Math.exp(-e.deltaY * 0.002), p.x, p.y);
        };
        el.onpointerdown = (e) => {
            el.setPointerCapture(e.pointerId);
            pointers.set(e.pointerId, pos(e));
            tap = pointers.size === 1 ? pos(e) : undefined;
        };
        el.onpointermove = (e) => {
            const old = pointers.get(e.pointerId);
            if (!old) return;
            const p = pos(e);
            pointers.set(e.pointerId, p);
            const other = Array.from(pointers).find(([id]) => id !== e.pointerId)?.[1];
            if (other) {
                const distance = (a: Point) => Math.hypot(a.x - other.x, a.y - other.y);
                if (distance(old) > 2) zoom(distance(p) / distance(old), other.x, other.y);
            } else {
                if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) > 6) tap = undefined;
                cam.x -= (p.x - old.x) / cam.zoom;
                cam.y -= (p.y - old.y) / cam.zoom;
                draw();
            }
        };
        el.onpointercancel = (e) => {
            pointers.delete(e.pointerId);
            tap = undefined;
        };
        el.onpointerup = (e) => {
            pointers.delete(e.pointerId);
            if (!tap) return;
            const x = cam.x + (tap.x - width / 2) / cam.zoom,
                y = cam.y + (tap.y - height / 2) / cam.zoom;
            const distance = (p: ReturnType<typeof fleetPoints>[number]) =>
                Math.hypot(p.x + p.dx - x, p.y + p.dy - y) * cam.zoom;
            const engine = fleetPoints(world, frozenAt ?? Date.now()).sort(
                (a, b) => distance(a) - distance(b)
            )[0];
            if (!track && distance(engine) < Math.max(19, cam.zoom * 0.36)) {
                tap = undefined;
                onTrain(engine.train.id);
                return;
            }
            const city =
                !track &&
                visible(world).find((c) => Math.abs(x - c.x) < 0.65 && y - c.y > -0.6 && y - c.y < 0.85);
            const point = city || { x: Math.round(x), y: Math.round(y) };
            if (world.tiles[point.y]?.[point.x]) onSelect(point);
            tap = undefined;
        };
        return () => {
            clearTimeout(clock);
            observer.disconnect();
            controls.current = null;
            releaseLayer(layer);
            cancelAnimationFrame(frame);
            document.removeEventListener('visibilitychange', restart);
            reduced.removeEventListener('change', restart);
            el.onwheel = el.onpointerdown = el.onpointermove = el.onpointerup = el.onpointercancel = null;
        };
    }, [world, selected, onSelect, track, highlight, follow, onTrain, frozenAt, appearance, scenery, animations]);
    return (
        <div className="express-map">
            <canvas ref={canvas} aria-label="Mapa železnice" />
            {onHonors && (
                <button className="hall-button" aria-label="Sieň slávy" title="Sieň slávy" onClick={onHonors}>
                    <Trophy />
                </button>
            )}
            {onHonors && <Appearance value={appearance} change={setAppearance} />}
            <div className="express-tools">
                <button aria-label="Priblížiť" onClick={() => controls.current?.zoom(1.3)}>
                    <Plus />
                </button>
                <button aria-label="Vzdialiť" onClick={() => controls.current?.zoom(1 / 1.3)}>
                    <Minus />
                </button>
                <button aria-label="Nájsť výber" onClick={() => controls.current?.center()}>
                    <LocateFixed />
                </button>
            </div>
        </div>
    );
}
