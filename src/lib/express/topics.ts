import { getGradeCapabilities } from '../schoolRules';
import { SCHOOL_TOPIC_LABELS } from '../topicLabels';
import type { Profile, SchoolGrade, SchoolTopic } from '../types';

export type Region = SchoolGrade | 'custom';
const operations = { '+': 'addition', '-': 'subtraction', '*': 'multiplication', '/': 'division' } as const;
const names: Partial<Record<SchoolTopic, string>> = {
    addition: 'Sčítanovo',
    subtraction: 'Odčítanovo',
    multiplication: 'Násobilkovo',
    division: 'Delenice',
    indian_multiplication: 'Mriežkovo',
    indian_division: 'Indické údolie',
    large_multiplication: 'Veľké Násobky',
    large_division: 'Veľké Delenice',
    long_division: 'Dlhá Ves',
    word_problem: 'Slovníkov',
    order_operations: 'Poradovo',
    divisibility: 'Deliteľov',
    multiples_divisors: 'Násobkovce',
    fractions_intro: 'Zlomkovce',
    decimals_intro: 'Desatinná Dolina',
    cube_solids: 'Kockovo',
    coin_equations: 'Rovnicovo',
    egyptian_fractions: 'Chlebíkov',
    number_comparison: 'Porovnice',
    rounding: 'Okrúhla',
    unit_conversion: 'Jednotkovo',
    geometry_area: 'Geometria',
    roman_numerals: 'Malý Rím',
    money_coins: 'Mincovňa',
    logical_sequences: 'Bystrice',
};

export function cityName(topic: SchoolTopic) {
    return names[topic] ?? SCHOOL_TOPIC_LABELS[topic];
}

export function catalog(region: Region): SchoolTopic[] {
    return region === 'custom' ? Object.values(operations) : getGradeCapabilities(region).availableTopics;
}

export function permissions(profile: Profile) {
    if (profile.mode === 'school') {
        const school = profile.schoolSettings;
        if (!school) throw new Error('Chýba ročník.');
        return {
            region: school.grade,
            topics: catalog(school.grade).filter((t) => school.enabledTopics.includes(t)),
        };
    }
    const selected: SchoolTopic[] = profile.settings.allowedOperations.flatMap((op) =>
        op === '()' ? [] : [operations[op]]
    );
    return { region: 'custom' as const, topics: catalog('custom').filter((t) => selected.includes(t)) };
}
