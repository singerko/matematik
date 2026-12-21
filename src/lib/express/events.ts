import { rules, type EventId } from './config';
import { rememberMap, type MapMemory } from './honors';
import { post } from './economy';
import { development } from './growth';
import type { World } from './world';
import type { SchoolTopic } from '../types';

export type Festival = {
    awards: Partial<Record<EventId, number>>;
    decoration?: EventId;
    expedition?: {
        started: number;
        visited: SchoolTopic[];
        stages: number;
        map?: MapMemory;
        diploma?: { name: string; topics: SchoolTopic[]; stages: number };
    };
};

export type EventAction =
    | { type: 'startExpedition' }
    | { type: 'award'; event: EventId }
    | { type: 'decorate'; event?: EventId }
    | { type: 'paint'; event?: EventId; train: string };

// The calendar changes the featured challenge, never availability or eligibility.
export function featured(now: number): EventId {
    const month = new Date(now).getMonth() + 1;
    if (month <= 2) return 'winter';
    if (month === 4) return 'easter';
    if (month <= 5) return 'spring';
    if (month <= 8) return 'june';
    return month === 12 ? 'christmas' : 'autumn';
}

export function milestones(w: World) {
    const towns = w.cities.filter(c => c.id !== 'home' && c.revealed);
    const growth = towns.flatMap(c => c.growth ? [c.growth] : []);
    return {
        autumn: growth.reduce((sum, g) => sum + g.correct, 0),
        christmas: growth.reduce((sum, g) => sum + g.deliveries, 0),
        winter: new Set(growth.flatMap(g => g.days)).size,
        easter: growth.reduce((sum, g) => sum + g.examples.length, 0),
        spring: towns.filter(c => development(c).level >= 2).length,
        june: w.festival?.expedition?.stages ?? 0,
    };
}

// Only a fully solved leg counts. A return home counts as a leg but never as a town visit.
export function recordStop(w: World, topic: SchoolTopic, destination: SchoolTopic | 'home') {
    const trip = w.festival?.expedition;
    if (!trip || trip.diploma || !w.enabled.includes(topic)) return;
    trip.stages++;
    if (destination === topic && !trip.visited.includes(topic)) trip.visited.push(topic);
}

export function expeditionReady(w: World) {
    const trip = w.festival?.expedition;
    return !!trip && !trip.diploma && trip.stages >= rules.events.june.goal &&
        w.enabled.length > 0 && w.enabled.every(t => trip.visited.includes(t));
}

export function changeEvent(w: World, action: EventAction, now: number, name: string) {
    const state = w.festival ??= { awards: {} };
    if (action.type === 'startExpedition') {
        if (state.expedition || !w.enabled.length) throw Error('Expedícia nie je dostupná.');
        state.expedition = { started: now, stages: 0, visited: [] };
        return;
    }
    const id = action.event;
    if (action.type === 'award') {
        const event = rules.events[action.event];
        if (state.awards[action.event] !== undefined ||
            (action.event === 'june' ? !expeditionReady(w) : milestones(w)[action.event] < event.goal))
            throw Error('Odmena nie je dostupná.');
        if (!post(w.wallet, { id: 'festival-' + action.event, amount: event.bonus, label: event.title, time: now }))
            throw Error('Odmena už bola vyplatená.');
        state.awards[action.event] = now;
        if (action.event === 'june') {
            const trip = state.expedition!;
            trip.diploma = { name, topics: [...trip.visited], stages: trip.stages };
            const { name: trainName, model } = rules.trophyTrain;
            (w.others ??= []).push({
                train: {
                    id: 'festival-june',
                    name: trainName,
                    type: model,
                    theme: 'june',
                    station: 'home',
                    hasTravelled: false,
                    tilesPerHour: rules.trains[model].speed,
                    capacity: rules.trains[model].cars,
                },
            });
            trip.map = rememberMap(w);
        }
        return;
    }
    if (id && state.awards[id] === undefined) throw Error('Najprv získaj odmenu.');
    if (action.type === 'paint') {
        if (action.train !== w.train.id) throw Error('Vybraný vlak sa zmenil.');
        w.train.theme = id;
    } else state.decoration = id;
}
