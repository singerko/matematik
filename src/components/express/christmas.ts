import { box, line, oval, triangle, type Pen } from './drawing';

function star(c: Pen, x: number, y: number, size: number) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        const r = i % 2 ? size * 0.48 : size;
        c.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r);
    }
    c.closePath();
    c.strokeStyle = '#d88013';
    c.lineWidth = size * 0.25;
    c.stroke();
    c.fillStyle = '#fff178';
    c.fill();
}

export function christmasTree(c: Pen, t: number, night: boolean) {
    oval(c, '#12365933', 1, 21, 17, 4);
    box(c, '#773c2d', -3, 10, 6, 12);
    triangle(c, '#075143', 0, 15, 20, 32);
    triangle(c, '#0a7953', 0, 5, 16, 26);
    triangle(c, '#189960', 0, -5, 12, 20);
    for (let i = 0; i < 3; i++) {
        const y = i * 10 - 13,
            r = 5 + i * 4;
        c.strokeStyle = '#ffd256';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(-r, y);
        c.quadraticCurveTo(0, y + 7, r, y);
        c.stroke();
        for (let j = -1; j <= 1; j++) {
            const x = r * j,
                dy = y + (j ? 1 : 4);
            const color = ['#fa3950', '#fff178', '#58e6ff'][(j + i + 1) % 3];
            if (night) oval(c, color + '45', x, dy, 4 + Math.sin(t * 2 + i + j));
            oval(c, color, x, dy, 2.45);
            oval(c, '#fff', x - 0.6, dy - 0.8, 0.8);
        }
    }
    star(c, 0, -22, 6);
    box(c, '#cd1e40', -14, 14, 10, 8, 1);
    box(c, '#ffd353', -10, 14, 2, 8);
    box(c, '#ffd353', -15, 14, 12, 2);
}

export function sleighPose(t: number, width: number, height: number) {
    // Turn around beyond the canvas. At rest the whole team stays in view.
    const margin = 84;
    const span = width + 2 * margin;
    const distance = (t * 52 + span / 2) % (2 * span);
    return {
        x: Math.min(distance, 2 * span - distance) - margin,
        y: Math.min(43, height * 0.25) + Math.sin(t * 0.95) * Math.min(8, height * 0.05),
        direction: distance < span ? 1 : -1,
    };
}

export function santa(c: Pen, t: number, width: number, height: number) {
    const { x, y, direction } = sleighPose(t, width, height);
    const scale = Math.min(1.25, width / 285, height / 160);
    c.save();
    c.translate(x, y);
    c.scale(direction * scale, scale);
    c.rotate(0.06 * Math.cos(t * 0.95));
    for (let i = 0; i < 4; i++) star(c, -46 - i * 6, 7 + Math.sin(t * 3 + i) * 4, 2.1 - 0.3 * i);

    // Reins, sack, coat, beard and winter cap.
    c.strokeStyle = '#7b392b';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-6, -4);
    c.quadraticCurveTo(13, 11, 34, -5);
    c.stroke();
    oval(c, '#ac5121', -32, 0, 10, 11);
    oval(c, '#ec9036', -33, -2, 8, 8);
    triangle(c, '#ec9036', -32, -8, 5, 7);
    oval(c, '#bd1032', -19, 0, 10, 12);
    line(c, '#e3283d', 6, -18, -4, -7, -2);
    oval(c, '#174559', -6, -3, 3);
    oval(c, '#fff', -18, -10, 9, 10);
    oval(c, '#ffb681', -16, -12, 7, 5);
    oval(c, '#322c37', -13, -13, 1.3);
    oval(c, '#f77c60', -9, -10, 2.6);
    oval(c, '#fff', -15, -7, 6, 3);
    triangle(c, '#e2293d', -19, -16, 10, 10);
    line(c, '#e2293d', 5, -20, -24, -30, -19);
    oval(c, 'white', -31, -18, 3.8);
    box(c, 'white', -28, -19, 20, 5, 2.5);

    // Curled runner and gilt rail.
    for (const dx of [-31, -10]) line(c, '#89391c', 3, dx, 10, dx + 2, 16);
    c.strokeStyle = '#b46318';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-40, 16);
    c.lineTo(-1, 16);
    c.quadraticCurveTo(9, 16, 6, 10);
    c.stroke();
    box(c, '#aa1736', -41, 2, 41, 11, 5);
    box(c, '#ef2942', -42, 1, 44, 8, 4);
    line(c, '#ffd663', 2.5, -42, 1, 2, 1);
    star(c, -20, 7, 4);

    // A leaping reindeer with a bell and articulated legs.
    c.translate(29, Math.sin(t * 4) * 2);
    for (const side of [-1, 1]) {
        for (const depth of [-1, 1]) {
            const hoof = side * (13 + depth * 4 * Math.sin(t * 5));
            line(c, depth < 0 ? '#683420' : '#a04f2b', 3, side * 6, 1, hoof, 7 + depth * 2);
            oval(c, '#462939', hoof, 7 + depth * 2, 1.9);
        }
    }
    oval(c, '#fff1c8', -11, -3, 4, 2);
    oval(c, '#a65126', 0, -1, 12, 6);
    oval(c, '#d57f3d', -1, -3, 10, 4);
    line(c, '#a65126', 8, 7, -2, 12, -10);
    line(c, '#e2213f', 3, 6, -7, 12, -4);
    oval(c, '#ffdd39', 12, -3, 2);
    for (const dx of [7, 13]) {
        line(c, '#663421', 2, dx, -13, dx - 4, -23);
        line(c, '#663421', 2, dx - 2, -18, dx - 7, -19);
    }
    oval(c, '#bf632b', 13, -12, 7, 6);
    oval(c, '#ffe0a2', 18, -10, 5, 3);
    oval(c, '#2d2130', 14, -14, 1.4);
    oval(c, '#f11d39', 23, -11, 3);
    c.restore();
}
