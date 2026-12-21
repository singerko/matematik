import type { Track } from '../../lib/express/network';
import type { World } from '../../lib/express/world';
import type { Camera } from './landscape';

type Pen = CanvasRenderingContext2D;

// Local coordinates follow the rails. Keep the snow cap upright in both orientations.
export function bridge(c: Pen, { material }: Track) {
    const timber = material === 'wood',
        stone = material === 'iron',
        truss = material === 'steel';
    const dark = timber ? '#61361f' : stone ? '#48445b' : truss ? '#7a2632' : '#174875';
    const trim = timber ? '#ffbd61' : stone ? '#ffe4ba' : truss ? '#ff6043' : '#edfbff';
    c.fillStyle = '#16456170';
    c.fillRect(-18, -28, 46, 60);
    for (const y of [-26, 20]) {
        c.fillStyle = dark;
        c.fillRect(-25, y, 50, 7);
        c.fillStyle = trim;
        c.fillRect(-24, y, 48, 3);
    }
    c.fillStyle = dark;
    c.fillRect(-19, -30, 38, 60);
    c.fillStyle = timber ? '#c58141' : stone ? '#998989' : '#567093';
    c.fillRect(-15, -30, 30, 60);
    for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        if (timber || stone) {
            const step = timber ? 6 : 10;
            c.fillStyle = trim;
            for (let y = -30; y < 30; y += step) c.fillRect(12, y, timber ? 7 : 8, step - 1.5);
            if (timber) {
                c.fillStyle = dark;
                c.fillRect(16, -30, 2, 60);
                for (const y of [-28, -2, 24]) c.fillRect(14, y, 6, 5);
            } else {
                c.fillStyle = '#bc987f';
                for (const y of [-30, -10, 10]) c.fillRect(17, y, 3, 8);
            }
        } else {
            c.beginPath();
            c.moveTo(13, -28);
            if (truss) for (let i = 1; i <= 6; i++) c.lineTo(i % 2 ? 23 : 13, -28 + (i * 56) / 6);
            else c.quadraticCurveTo(32, 0, 13, 28);
            c.lineWidth = 4;
            c.strokeStyle = dark;
            c.stroke();
            c.strokeStyle = trim;
            c.lineWidth = 2.6;
            c.stroke();
            c.fillStyle = trim;
            c.fillRect(12, -30, 2, 60);
            if (truss) c.fillRect(21, -26, 2, 52);
            else for (let y = -18; y <= 18; y += 6) c.fillRect(14, y, 8 - (y * y) / 64, 1.8);
        }
        c.restore();
    }
}

export function tunnel(c: Pen, track: Track) {
    c.save();
    c.rotate(((track.rotation % 2) * Math.PI) / 2);
    for (const side of [-1, 1]) {
        c.save();
        c.scale(1, side);
        c.fillStyle = '#30334c';
        c.fillRect(-18, 10, 36, 13);
        c.fillStyle = '#16162e';
        c.fillRect(-12, 10, 24, 13);
        c.fillStyle = '#c2cadd';
        c.fillRect(-18, 16, 36, 4);
        for (const x of [-17, 13]) {
            c.fillRect(x, 20, 4, 4);
            c.fillStyle = '#ffc033';
            c.fillRect(x, 20, 4, 3);
        }
        c.restore();
    }
    c.restore();
    function rock(fill: string, points: number[][]) {
        c.beginPath();
        for (const [x, y] of points) c.lineTo(x, y);
        c.closePath();
        c.fillStyle = fill;
        c.fill();
    }
    rock('#38415c', [
        [-24, 14],
        [-15, -10],
        [-8, -7],
        [2, -26],
        [24, 14],
    ]);
    rock('#7788a7', [
        [-20, 12],
        [-14, -8],
        [-8, -4],
        [2, -24],
        [19, 12],
    ]);
    rock('#526482', [
        [2, -24],
        [19, 12],
        [-2, 12],
        [5, -2],
    ]);
    rock('#f4fdff', [
        [2, -25],
        [10, -10],
        [4, -13],
        [1, -9],
        [-4, -13],
    ]);
}

// Cut the mountain out of the train layer. Each car and the smoke disappear
// progressively at the portals, including when restoring a trip mid-tunnel.
export function clipTunnels(c: Pen, w: World, cam: Camera, width: number, height: number) {
    const z = cam.zoom;
    const mask = new Path2D();
    mask.rect(0, 0, width, height);
    let used = false;
    for (const cell of w.occupied) {
        const track = w.tracks[cell];
        if (track?.structure !== 'tunnel') continue;
        const x = width / 2 + (track.x - cam.x) * z,
            y = height / 2 + (track.y - cam.y) * z;
        if (x < -z || x > width + z || y < -z || y > height + z) continue;
        const a = z * 0.34,
            b = z * 0.31;
        const [dx, dy] = track.rotation % 2 ? [b, a] : [a, b];
        mask.rect(x - dx, y - dy, 2 * dx, 2 * dy);
        used = true;
    }
    if (used) c.clip(mask, 'evenodd');
}
