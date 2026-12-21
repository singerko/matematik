import { position } from '../../lib/express/journey';
import { key, trains, type Point, type World } from '../../lib/express/world';
import type { Scene } from './scenery';

type Effect = 'wheels' | 'bridge' | 'whistle' | 'bird' | 'river' | 'falls' | 'register';
const lengths = { wheels: 0.32, bridge: 0.46, whistle: 0.9, bird: 0.54, river: 3, falls: 3, register: 0.84 };

// Original mono samples. Keep the peaks low even when all layers overlap.
export function sample(effect: Effect, rate: number) {
    const data = new Float32Array(Math.round(lengths[effect] * rate));
    const sine = (cycles: number) => Math.sin(2 * Math.PI * cycles);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        const edge = Math.min(1, t * 80, (lengths[effect] - t) * 80);
        if (effect === 'register') {
            // Key, drawer latch and a small metal bell with inharmonic overtones.
            const u = t < 0.095 ? t : t - 0.095;
            const click = Math.exp(-65 * u) * (0.055 * (Math.random() * 2 - 1) + 0.04 * sine(185 * u));
            const bell = Math.max(0, t - 0.145);
            const ding =
                Math.min(1, bell * 350) *
                Math.exp(-6 * bell) *
                (0.054 * sine(1318 * bell) + 0.024 * sine(1983 * bell) + 0.011 * sine(3430 * bell));
            data[i] = edge * (click + ding);
        } else if (effect === 'whistle') {
            const phase = 490 * t + 1.8 * sine(0.55 * t);
            data[i] =
                0.034 *
                sine(t / 0.9 / 2) ** 2 *
                (sine(phase) + 0.42 * sine(phase * 1.25) + 0.2 * sine(phase * 2));
        } else if (effect === 'bird') {
            const u = t % 0.27;
            data[i] = 0.019 * sine(u / 0.54) ** 4 * sine((t < 0.27 ? 1650 : 2100) * u + 2350 * u * u);
        } else {
            const noise = Math.random() * 2 - 1;
            low += (noise - low) * (effect === 'falls' ? 0.31 : 0.085);
            if (effect === 'river' || effect === 'falls') {
                data[i] = 0.045 * edge * low * (0.82 + 0.18 * sine((2 * t) / 3));
            } else {
                const bridge = effect === 'bridge';
                const u = t < 0.13 ? t : t - 0.13;
                const ring = bridge ? 0.032 * sine(146 * u) * Math.exp(-12 * u) : 0;
                data[i] =
                    edge *
                    Math.min(1, u * 500) *
                    (ring + (0.07 * low + 0.022 * sine(260 * u)) * Math.exp(-32 * u));
            }
        }
    }
    return data;
}

export function hear(
    w: World,
    scenery: Map<string, Scene>,
    cam: Point & { zoom: number },
    width: number,
    height: number,
    night: boolean,
    now: number
) {
    const dx = width / (2 * cam.zoom),
        dy = height / (2 * cam.zoom);
    let river = false,
        falls = false,
        bird = false;
    for (let y = Math.max(0, Math.ceil(cam.y - dy)); y <= Math.min(w.size - 1, cam.y + dy); y++) {
        for (let x = Math.max(0, Math.ceil(cam.x - dx)); x <= Math.min(w.size - 1, cam.x + dx); x++) {
            const scene = scenery.get(key({ x, y }));
            river ||= w.tiles[y][x] === 'river';
            falls ||= scene === 'falls';
            bird ||= !night && scene === 'bird';
        }
    }
    // Mix just one train, prioritising the selected locomotive.
    for (const { journey } of trains(w)) {
        if (!journey || now < journey.departure || now >= journey.arrival) continue;
        const { engine, part } = position(journey, now);
        const structure = w.tracks[part.cell]?.structure;
        if (structure === 'tunnel' || Math.abs(engine.x - cam.x) > dx || Math.abs(engine.y - cam.y) > dy)
            continue;
        return { river, falls, bird, bridge: structure === 'bridge', departure: journey.departure };
    }
    return { river, falls, bird };
}

export function listen(read: () => ReturnType<typeof hear> | undefined) {
    let audio: AudioContext | undefined;
    const buffers = new Map<Effect, AudioBuffer>();
    let water: GainNode | undefined;
    let current: Effect | undefined;
    let nextBird = 1,
        nextBeat = 0,
        lastWhistle = -Infinity;
    function play(ctx: AudioContext, effect: Effect, loop = false) {
        let buffer = buffers.get(effect);
        if (!buffer) {
            const data = sample(effect, ctx.sampleRate);
            buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
            buffer.getChannelData(0).set(data);
            buffers.set(effect, buffer);
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = loop;
        const gain = ctx.createGain();
        gain.gain.value = loop ? 0 : 1;
        source.connect(gain).connect(ctx.destination);
        source.start();
        return { source, gain };
    }
    let stream: AudioBufferSourceNode | undefined;
    function tick() {
        if (!audio || document.hidden || audio.state !== 'running') return;
        const scene = read();
        const t = audio.currentTime;
        const desired = scene?.falls ? 'falls' : scene?.river ? 'river' : undefined;
        if (desired !== current) {
            water?.gain.setTargetAtTime(0, t, 0.08);
            stream?.stop(t + 0.4);
            current = desired;
            if (desired) {
                const layer = play(audio, desired, true);
                stream = layer.source;
                water = layer.gain;
                water.gain.setTargetAtTime(1, t, 0.15);
            } else {
                stream = water = undefined;
            }
        }
        if (scene?.bird && t >= nextBird) {
            play(audio, 'bird');
            nextBird = t + 9 + Math.random() * 8;
        }
        if (scene?.departure !== undefined) {
            if (scene.departure !== lastWhistle && Date.now() - scene.departure < 2000) {
                play(audio, 'whistle');
                lastWhistle = scene.departure;
            }
            if (t >= nextBeat) {
                play(audio, scene.bridge ? 'bridge' : 'wheels');
                nextBeat = t + 0.75;
            }
        }
    }
    function resume() {
        if (document.hidden || !window.AudioContext) return;
        try {
            audio ??= new AudioContext();
            if (audio.state !== 'running') void audio.resume().catch(() => {});
        } catch {
            /* Audio may be unavailable in the web view. */
        }
    }
    function visibility() {
        if (document.hidden) void audio?.suspend().catch(() => {});
        else resume();
    }
    resume();
    window.addEventListener('pointerdown', resume);
    window.addEventListener('keydown', resume);
    document.addEventListener('visibilitychange', visibility);
    const timer = window.setInterval(tick, 250);
    return () => {
        clearInterval(timer);
        window.removeEventListener('pointerdown', resume);
        window.removeEventListener('keydown', resume);
        document.removeEventListener('visibilitychange', visibility);
        void audio?.close().catch(() => {});
    };
}

// Rewards can arrive in a menu where the map soundscape is not mounted.
export function ringRegister() {
    if (!window.AudioContext || document.hidden) return;
    let ctx: AudioContext;
    try {
        ctx = new AudioContext();
    } catch {
        return;
    }
    const close = () => {
        window.clearTimeout(timeout);
        document.removeEventListener('visibilitychange', close);
        if (ctx.state !== 'closed') void ctx.close().catch(() => {});
    };
    const timeout = window.setTimeout(close, 1500);
    document.addEventListener('visibilitychange', close);
    try {
        const data = sample('register', ctx.sampleRate);
        const source = ctx.createBufferSource();
        source.buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
        source.buffer.getChannelData(0).set(data);
        source.connect(ctx.destination);
        source.onended = close;
        source.start();
        if (ctx.state === 'suspended') void ctx.resume().catch(close);
        return close;
    } catch {
        close();
    }
}
