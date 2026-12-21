import { box, line, oval, triangle, type Pen } from './drawing';
import type { Scene, View } from './scenery';

function person(c: Pen, x: number, y: number, t: number, coat: string) {
    const stride = Math.sin(t * 6);
    for (const sign of [-1, 1]) line(c, '#253752', 1.5, x, y - 3, x + sign * stride * 1.6, y);
    box(c, coat, x - 2.4, y - 8, 4.8, 5.8, 2);
    oval(c, '#ffcb94', x, y - 9.5, 2.4);
    oval(c, '#473442', x, y - 11, 2.6, 1.3);
}

function light(c: Pen, x: number, y: number) {
    oval(c, '#ffcc5640', x, y, 9);
    oval(c, '#fff291aa', x, y, 5);
    oval(c, '#fffde2', x, y, 2.6);
}

export function townLife(c: Pen, level: number, t: number, night: boolean) {
    const count = level < 3 ? level : level + 1;
    for (let i = 0; i < count; i++) {
        const side = i % 2 ? -1 : 1;
        const x = side * (11 + 6 * Math.sin(t * 0.9 + i * 2));
        person(c, x, 18 + (i % 3) * 3, t + i, ['#ff4767', '#2676b9', '#8460df'][i % 3]);
    }
    if (level >= 2) {
        box(c, '#263450', -28, -9, 2, 19);
        box(c, '#14223c', -31, -14, 8, 13);
        oval(c, '#873a45', -27, -10, 2.2);
        oval(c, '#7affb5', -27, -5, 2.2);
    }
    if (night && level >= 4) for (const x of [-16, 16]) light(c, x, 7);
}

export function building(c: Pen, kind: Scene, t: number, view: View) {
    const snow = view.season === 'winter';
    const glass = view.night ? '#fff29b' : '#294971';
    if (kind === 'field') {
        box(c, '#99602e', -25, -23, 50, 46, 6);
        box(c, snow ? '#eaf7ff' : '#efbb51', -25, -25, 50, 45, 6);
        for (let i = -18; i <= 18; i += 6) line(c, snow ? '#bed6df' : '#c5892b', 3, i - 3, 15, i + 3, -20);
    } else if (kind === 'barn' || kind === 'mill') {
        oval(c, '#4e482f40', 1, 14, 24, 7);
        if (kind === 'barn') {
            box(c, '#b52e28', -18, -6, 36, 21);
            box(c, '#e65036', -17, -6, 27, 21);
            triangle(c, '#6d3543', -3, -5, 23, 17);
            triangle(c, snow ? '#f6ffff' : '#f29842', -3, -7, 22, 17);
            box(c, '#743d2b', -10, 1, 14, 14);
            for (const side of [-1, 1]) line(c, '#ffe9c6', 2, -3 - side * 6, 2, -3 + side * 6, 14);
            box(c, glass, -6, -14, 6, 6);
            box(c, '#918f7d', 12, -9, 11, 23, 4);
            oval(c, '#e5e3d3', 17, -9, 6, 5);
            for (let i = -21; i <= 21; i += 14) box(c, '#955b37', i - 1, 15, 3, 11);
            line(c, '#ffe2aa', 3, -21, 18, 21, 18);
        } else {
            box(c, '#fff2c9', -10, -9, 20, 29, 3);
            box(c, '#8e4a36', -4, 9, 8, 11);
            triangle(c, '#ca4839', 0, -7, 14, 15);
            c.save();
            c.translate(0, -6);
            c.rotate(t * 0.75);
            for (let i = 0; i < 4; i++) {
                c.rotate(Math.PI / 2);
                line(c, '#643a32', 2, 0, 0, 0, -21);
                box(c, '#e59537', -6, -20, 6, 14, 1);
                box(c, '#fff7dd', -5, -19, 4, 12, 1);
            }
            oval(c, '#523935', 0, 0, 3.8);
            c.restore();
        }
    } else if (kind === 'park') {
        oval(c, '#5aa564', 0, 2, 27, 23);
        oval(c, '#ffdb93', 0, 2, 23, 18);
        oval(c, '#68bd62', 0, 2, 17, 12);
        oval(c, '#38769d', 0, 3, 13, 9);
        oval(c, '#85efff', 0, 1, 12, 7);
        for (const dx of [-1, 1]) {
            c.beginPath();
            c.moveTo(0, 0);
            c.quadraticCurveTo(dx * 3, -21 - Math.sin(t * 3) * 3, dx * 9, 0);
            c.strokeStyle = '#e5ffff';
            c.lineWidth = 2;
            c.stroke();
        }
        person(c, Math.sin(t * 0.8) * 14, 20, t, '#c63866');
    } else if (kind === 'street') {
        box(c, '#e9dcb9', -28, -18, 56, 38, 10);
        box(c, '#586376', -28, -10, 56, 22, 6);
        for (let x = -23; x < 25; x += 12) box(c, '#fff7ce', x, 0, 7, 2);
        const x = Math.sin(t * 0.85) * 17;
        for (const dx of [-5, 5]) oval(c, '#213143', x + dx, 8, 2.5);
        box(c, '#fc543c', x - 9, -1, 18, 8);
        box(c, '#fa9235', x - 6, -6, 12, 7);
        box(c, '#c8f6ff', x - 4, -5, 8, 5);
        person(c, -x, 18, t, '#6246ac');
        for (const side of [-1, 1]) {
            box(c, '#354667', side * 21, -23, 2, 13);
            oval(c, '#ffe99f', side * 21, -22, 3);
            if (view.night) light(c, side * 21, -22);
        }
    }
}

export function waterfall(c: Pen, t: number) {
    for (const side of [-1, 1]) {
        oval(c, '#415978', side * 17, 1, 10, 19);
        oval(c, '#8095a1', side * 18, -6, 9, 14);
        oval(c, '#bdcfbc', side * 17, -14, 8, 6);
    }
    box(c, '#008ac6', -13, -19, 26, 34, 4);
    for (let i = 0; i < 5; i++) {
        const x = i * 5 - 10;
        box(c, i % 2 ? '#40c9ee' : '#8be9ff', x - 2, -18, 5, 34);
        box(c, '#ecffff', x - 2, ((t * 37 + i * 13) % 26) - 18, 3, 10);
    }
    for (let i = 0; i < 6; i++)
        oval(c, i % 2 ? '#ffffff' : '#bbefff', i * 6 - 15, 14 + 2 * Math.sin(i + t * 4), 6, 4);
}
