export const rules = {
    version: 13,
    mastery: {
        levels: 4, window: 20, accuracy: 80, topWindow: 30, topAccuracy: 90,
        rates: [100, 75, 50, 25, 10],
    },
    trophyTrain: { name: 'Korunka', model: 'diesel' },
    events: {
        autumn: { title: 'Jesenný zber', goal: 5, bonus: 30, color: '#b84512', accent: '#ffcf52', symbol: '◆' },
        christmas: { title: 'Vianočný expres', goal: 1, bonus: 50, color: '#b51b40', accent: '#76ffaf', symbol: '★' },
        winter: { title: 'Zimná expedícia', goal: 3, bonus: 80, color: '#135abb', accent: '#bcfaff', symbol: '❄' },
        easter: { title: 'Veľkonočný vlak', goal: 10, bonus: 50, color: '#9437aa', accent: '#ffd7ee', symbol: '●' },
        spring: { title: 'Jarné zásobovanie', goal: 1, bonus: 60, color: '#087967', accent: '#ffed91', symbol: '✿' },
        june: { title: 'Júnová expedícia', goal: 3, bonus: 500, color: '#233573', accent: '#ffdb55', symbol: '♛' },
    },
    dailyGoal: 15,
    paces: {
        calm: { label: 'Pokojné', base: 6 },
        standard: { label: 'Štandardné', base: 8 },
        fast: { label: 'Rýchle', base: 12 },
    },
    income: { perStation: 3, perPlatform: 1, perUpgrade: 1, dailyCap: 24, reserveCap: 48, cost: 8 },
    projects: { connection: 60, upgrade: 50 },
    weekly: { maxStops: 3, extra: 100 },
    railwayBonus: 25,
    growth: {
        varietyBonus: 1,
        varietyLimit: 30,
        deliveryBonus: 5,
        levels: [
            { label: 'Osada', points: 0, days: 0, capacity: 2 },
            { label: 'Dedina', points: 10, days: 1, capacity: 3 },
            { label: 'Malé mesto', points: 35, days: 3, capacity: 4 },
            { label: 'Veľké mesto', points: 80, days: 7, capacity: 6 },
            { label: 'Metropola', points: 160, days: 14, capacity: 10 },
        ],
    },
    maxTrains: 10,
    maxTrainLevel: 3,
    trains: {
        steam: { label: 'Parný', name: 'Iskrička', price: 1900, speed: 12, step: 6, cars: 2 },
        diesel: { label: 'Dieselový', name: 'Čmeliak', price: 2000, speed: 20, step: 10, cars: 3 },
        electric: { label: 'Elektrický', name: 'Blesk', price: 5000, speed: 36, step: 12, cars: 3 },
        express: { label: 'Expresný', name: 'Sokol', price: 9000, speed: 60, step: 15, cars: 4 },
        bullet: { label: 'Vysokorýchlostný', name: 'Kométa', price: 15000, speed: 90, step: 15, cars: 3 },
        freight: { label: 'Nákladný', name: 'Medveď', price: 3000, speed: 15, step: 5, cars: 5 },
        space: { label: 'Vesmírny', name: 'Hviezdička', price: 7200, speed: 48, step: 12, cars: 4 },
    },
    structures: {
        bridge: { label: 'Most', price: 150 },
        tunnel: { label: 'Tunel', price: 300 },
    },
    review: { sessions: 10, recentDays: 14, intervals: [1, 3, 7], bonusDays: 7, bonus: 25 },
    orders: { short: [2, 3], standard: [3, 5], perTask: 50 },
    steam: { introSeconds: 12 },
    initialCoins: 200,
    initialWood: 2,
    baseSize: 17,
    sizePerGrade: 2,
    reward: { complex: 6, extraStep: 2, maxExtraSteps: 4 },
    materials: {
        wood: { label: 'Drevo', price: 50, seconds: 1800, sleeper: '#884421', rail: '#ffe1a1' },
        iron: { label: 'Železo', price: 150, seconds: 900, sleeper: '#614237', rail: '#bdc8da' },
        steel: { label: 'Oceľ', price: 400, seconds: 300, sleeper: '#465670', rail: '#f1faff' },
        modern: { label: 'Moderná trať', price: 1000, seconds: 120, sleeper: '#255790', rail: '#86efff' },
        fast: { label: 'Rýchlotrať', price: 1800, seconds: 30, sleeper: '#66358a', rail: '#ffcbf0' },
    },
} as const;
export type Material = keyof typeof rules.materials;
export const materials = Object.keys(rules.materials) as Material[];

export type TrainType = keyof typeof rules.trains;
export type EventId = keyof typeof rules.events;
