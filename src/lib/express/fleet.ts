import { rules, type TrainType } from './config';
import { post } from './economy';
import { fleetLimit, trains, type Train, type World } from './world';

export type FleetAction =
    | { type: 'purchase'; model: TrainType }
    | { type: 'improve' | 'select' | 'assign'; id: string };

export function availableForOrder(w: World) {
    if (w.mission?.phase !== 'accepted' || w.train.journey) return [];
    return (w.others ?? [])
        .filter(({ train, mission }) => !mission && !train.journey && train.station === w.train.station)
        .map(({ train }) => train);
}

export function nextLevel(train: Train) {
    const level = train.level ?? 1;
    if (level >= rules.maxTrainLevel) return;
    const model = rules.trains[train.type];
    return {
        level: level + 1,
        price: Math.ceil((model.price * level) / 2),
        tilesPerHour: Math.min(120, train.tilesPerHour + model.step),
        capacity: train.capacity + 1,
    };
}

// The selected engine and its consignment keep the original save slots.
// Change selection by swapping complete pairs, never just the engines.
export function manageFleet(w: World, revision: number, action: FleetAction, time: number) {
    if (revision !== w.revision) throw Error('Flotila sa zmenila.');
    const pay = (price: number, label: string) => {
        if (!post(w.wallet, { id: 'fleet-' + revision, time, amount: -price, label }))
            throw Error('Nákup už prebehol.');
    };
    if (action.type === 'purchase') {
        const model = rules.trains[action.model];
        const fleet = trains(w);
        if (!model || fleet.length >= fleetLimit(w)) throw Error('V depe už nie je miesto.');
        const number = 1 + fleet.filter((t) => t.type === action.model && t.id !== 'festival-june').length;
        const name = model.name + (number > 1 ? ' ' + number : '');
        pay(model.price, 'Nový vlak · ' + name);
        const train: Train = {
            id: action.model + '-' + number,
            type: action.model,
            name,
            level: 1,
            station: 'home',
            tilesPerHour: model.speed,
            capacity: model.cars,
            hasTravelled: false,
        };
        (w.others ??= []).push({ train });
        return train.id;
    }
    const train = trains(w).find((t) => t.id === action.id);
    if (!train) throw Error('Vlak sa nenašiel.');
    if (action.type === 'improve') {
        const upgrade = nextLevel(train);
        if (train.journey || !upgrade) throw Error('Vlak teraz nemožno vylepšiť.');
        pay(upgrade.price, 'Vylepšenie · ' + train.name);
        train.level = upgrade.level;
        train.tilesPerHour = upgrade.tilesPerHour;
        train.capacity = upgrade.capacity;
    } else {
        const slot = w.others?.find((s) => s.train.id === train.id);
        if (action.type === 'assign') {
            if (!slot || !availableForOrder(w).includes(slot.train))
                throw Error('Vyber voľný vlak v rovnakej stanici.');
            slot.mission = w.mission;
            delete w.mission;
        }
        if (slot) {
            const old = { train: w.train, mission: w.mission };
            w.train = slot.train;
            w.mission = slot.mission;
            Object.assign(slot, old);
        }
    }
    return train.id;
}
