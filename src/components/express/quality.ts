// Display budgets only. Coordinates, hit testing and travel use CSS pixels and wall time.
export const qualities = {
    low: {
        label: 'Nízka',
        fps: 30,
        pixelRatio: 1,
        clouds: 0,
        flakes: 12,
        ripples: 1,
        grass: 0,
        wildlife: 0.4,
    },
    medium: {
        label: 'Stredná',
        fps: 30,
        pixelRatio: 1.5,
        clouds: 2,
        flakes: 45,
        ripples: 2,
        grass: 1,
        wildlife: 0.75,
    },
    high: {
        label: 'Vysoká',
        fps: 60,
        pixelRatio: 2,
        clouds: 3,
        flakes: 90,
        ripples: 3,
        grass: 3,
        wildlife: 1,
    },
} as const;

export type Quality = keyof typeof qualities;
export type QualityChoice = Quality | 'auto';

export function qualityChoice(value: unknown): QualityChoice {
    return value === 'low' || value === 'medium' || value === 'high' ? value : 'auto';
}

// A slow frame on its own should not change the view. Sample whole two-second
// windows and only step down until the next map visit to avoid oscillation.
export function adaptiveQuality(level: Quality, fps: number): Quality {
    if (level === 'high' && fps < 48) return 'medium';
    if (level === 'medium' && fps < 26) return 'low';
    return level;
}

export function nextFrame(deadline: number, now: number, fps: number) {
    const interval = 1000 / fps;
    return (now - deadline >= interval ? now : deadline) + interval;
}
