export type Pen = CanvasRenderingContext2D;
export function oval(c: Pen, color: string, x: number, y: number, rx: number, ry = rx) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
}
export function box(c: Pen, color: string, x: number, y: number, w: number, h: number, r = 2) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
}
export function triangle(c: Pen, color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - w, y);
    c.lineTo(x, y - h);
    c.lineTo(x + w, y);
    c.fill();
}

export function line(c: Pen, color: string, width: number, x: number, y: number, endX: number, endY: number) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(endX, endY);
    c.stroke();
}
