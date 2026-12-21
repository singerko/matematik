import { oval, line, type Pen } from './drawing';
import { wildlifePose, type Wildlife } from './scenery';

export function animal(c: Pen, kind: Wildlife, t: number) {
    const { x, y, direction, step } = wildlifePose(kind, t);
    c.save();
    c.translate(x, y);
    c.scale(direction, 1);
    if (kind === 'bird' || kind === 'butterfly') {
        const flap = Math.sin(t * (kind === 'bird' ? 6 : 12));
        if (kind === 'bird') {
            c.strokeStyle = '#183850';
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(-10, -5 * flap);
            c.quadraticCurveTo(-3, -5, 0, 2);
            c.quadraticCurveTo(3, -5, 10, -5 * flap);
            c.stroke();
        } else {
            const spread = 3.8 + flap * 2.4;
            for (const side of [-1, 1]) {
                oval(c, '#792464', side * spread, -2, spread, 5);
                oval(c, '#ff84be', side * spread, -2, spread * 0.7, 3.8);
                oval(c, '#fd9b25', side * spread * 0.7, 3, spread * 0.7, 3);
            }
            line(c, '#482044', 1.8, 0, -4, 0, 4);
        }
    } else if (kind === 'duck' || kind === 'fish') {
        oval(c, '#13728b88', 0, 2, 9, 3);
        if (kind === 'duck') {
            oval(c, '#fff9d8', 0, 0, 8, 4.6);
            oval(c, '#c79a65', -2, -1, 5, 3);
            oval(c, '#086653', 5, -5, 4.5);
            oval(c, '#ffae22', 10, -4, 3, 1.4);
            oval(c, 'white', 6, -6, 1);
        } else {
            for (const dy of [-3, 3]) line(c, '#ff8b38', 3, -4, 0, -9, dy + step * 2);
            oval(c, '#ffb84e', 1, 0, 7, 3.8);
            oval(c, '#fff0b0', 2, -1, 4, 1.5);
            oval(c, '#132b5b', 5, -1, 1);
        }
        line(c, '#caffff', 1, -10, 5, -4, 5);
    } else {
        const rabbit = kind === 'rabbit',
            horse = kind === 'horse',
            cow = kind === 'cow';
        const coat = {
            cow: '#fffbe5',
            horse: '#974827',
            sheep: '#fffefa',
            deer: '#ca7839',
            rabbit: '#ae8569',
        }[kind];
        if (rabbit) c.scale(0.65, 0.65);
        oval(c, '#22374238', 1, 9, 13, 3.4);
        for (const dx of [-6, 5])
            for (const side of [-1, 1]) {
                const foot = dx + side * step * (dx > 0 ? 2 : -2);
                line(c, side > 0 ? '#593733' : '#382c36', 2, dx, 1, foot, 8);
            }
        if (horse || cow) line(c, '#3f2a2a', horse ? 3 : 1.5, -8, -2, -12, 4 + step * 2);
        else oval(c, '#fff9e6', -9, -1, 3);
        oval(c, coat, 0, 0, 9.5, 5.8);
        if (cow) {
            oval(c, '#263143', -4, -2, 4, 3.8);
            oval(c, '#263143', 3, 2, 2.7, 2.5);
        }
        if (kind === 'sheep') for (let i = -6; i <= 6; i += 4) oval(c, '#fff', i, -4, 3.5);
        if (kind === 'deer') for (const dx of [-5, 0, 4]) oval(c, '#fff6c1', dx, -2, 1.3);
        const head = (horse || kind === 'deer' ? -9 : -4) + (1 + Math.sin(t * 1.6)) * 2.3;
        if (horse) line(c, '#4e2725', 5, 4, -3, 7, head - 1);
        line(c, coat, 6, 6, -1, 9, head);
        const face = kind === 'sheep' ? '#463c49' : coat;
        for (const dx of [-1, 2]) {
            line(c, face, 2.7, 9, head - 2, 8 + dx * 2, head - (rabbit ? 14 : 6));
            if (rabbit) line(c, '#ffbeb9', 1, 9, head - 3, 8 + dx * 2, head - 12);
        }
        oval(c, face, 10, head, 4.8, 4.6);
        if (horse || cow) oval(c, cow ? '#edaa98' : '#5f3020', 13, head + 2, 3.7, 2.5);
        oval(c, 'white', 11, head - 1, 1.6);
        oval(c, '#151931', 11.4, head - 1, 1);
    }
    c.restore();
}
