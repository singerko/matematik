import { randomStream } from './simulation';

// Model calendar, not a regional school holiday schedule.
const breaks = [
    ['2026-10-26', '2026-10-30'],
    ['2026-12-21', '2027-01-08'],
    ['2027-02-15', '2027-02-19'],
    ['2027-03-25', '2027-03-30'],
];
const daysOff = new Set([
    '2026-09-15',
    '2026-11-02',
    '2026-11-17',
    '2027-02-01',
    '2027-04-30',
    '2027-05-07',
    '2027-05-28',
    '2027-06-01',
]);

export function calendar(seed: number, attendance: 'regular' | 'irregular') {
    const attendanceRoll = randomStream(seed ^ 0x356aa);
    const durationRoll = randomStream(seed ^ 0x2a85c);
    const days = [];
    for (let d = new Date(2026, 8, 1, 16); d < new Date(2027, 6, 1); d.setDate(d.getDate() + 1)) {
        const date = [
            d.getFullYear(),
            String(d.getMonth() + 1).padStart(2, '0'),
            String(d.getDate()).padStart(2, '0'),
        ].join('-');
        const status =
            d.getDay() === 0 || d.getDay() === 6
                ? 'weekend'
                : daysOff.has(date) || breaks.some(([a, b]) => date >= a && date <= b)
                ? 'holiday'
                : attendance === 'irregular' && attendanceRoll() < 0.2
                ? 'missed'
                : 'active';
        const minutes = 10 + Math.floor(durationRoll() * 6);
        days.push({
            date,
            start: d.getTime(),
            month: (d.getMonth() + 4) % 12,
            status,
            minutes: status === 'active' ? minutes : 0,
        });
    }
    return days;
}
