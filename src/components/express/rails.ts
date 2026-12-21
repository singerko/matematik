import { rules } from '../../lib/express/config';
import { ports, type Track } from '../../lib/express/network';

// Local coordinates range from -30 to 30. Each branch ends at a tile edge.
export function rail(c: CanvasRenderingContext2D, track: Track) {
    const { sleeper, rail } = rules.materials[track.material];
    c.save();
    c.rotate((track.rotation * Math.PI) / 2);
    c.lineCap = 'butt';
    const paths = new Path2D();
    const ties = new Path2D();
    if (track.shape === 'bend') {
        paths.arc(30, -30, 30, Math.PI, Math.PI / 2, true);
        for (let i = 0; i < 6; i++) {
            const a = ((i + 0.5) * Math.PI) / 12;
            ties.moveTo(30 - 20 * Math.cos(a), -30 + 20 * Math.sin(a));
            ties.lineTo(30 - 40 * Math.cos(a), -30 + 40 * Math.sin(a));
        }
    } else {
        for (const d of ports({ ...track, rotation: 0 })) {
            const x = Math.sin((d * Math.PI) / 2),
                y = -Math.cos((d * Math.PI) / 2);
            paths.moveTo(0, 0);
            paths.lineTo(31 * x, 31 * y);
            for (let i = 4; i < 30; i += 8) {
                ties.moveTo(i * x + 10 * y, i * y - 10 * x);
                ties.lineTo(i * x - 10 * y, i * y + 10 * x);
            }
        }
    }
    function stroke(path: Path2D, width: number, color: string) {
        c.lineWidth = width;
        c.strokeStyle = color;
        c.stroke(path);
    }
    stroke(paths, 21, '#69523466');
    stroke(ties, 5, sleeper);
    stroke(paths, 15, '#343042');
    stroke(paths, 12, rail);
    stroke(paths, 8, '#3c3440');
    stroke(ties, 2, sleeper);
    if (track.material === 'modern' || track.material === 'fast') {
        c.fillStyle = '#192e52';
        c.fillRect(-15, -18, 3, 14);
        c.fillStyle = rail;
        c.fillRect(-15, -18, 18, 3);
    }
    c.restore();
}
