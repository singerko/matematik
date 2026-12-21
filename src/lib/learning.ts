import { getFirstIntermediateStep, parseWordProblemStep } from "./wordProblemFlow";
import { SCHOOL_TOPIC_LABELS } from "./topicLabels";
import { getTopicLabel, getProblemTopic } from "./explanations";
import type { Problem, Profile, TrainingResult } from './types';
import { getProblemMetadata } from './problemMetadata';

export function speechPreferences(profile: Profile | null) {
    const grade = profile?.schoolSettings?.grade;
    const fallback = profile?.voice ?? (profile?.mode === 'school' && (grade === 'grade1' || grade === 'grade2'));
    return {
        readingVoice: profile?.readingVoice ?? fallback,
        praiseVoice: profile?.praiseVoice ?? fallback,
    };
}

export const supportLabels = {
    independent: 'Samostatne',
    corrected: 'Po vlastnej oprave',
    hint: 'S pomocou',
    solution: 'Po ukážke',
    missed: 'Na precvičenie',
    timeout: 'Čas vypršal',
};

export function describeResult(r: TrainingResult, mistakes: number, level: number): TrainingResult {
    const support = !r.correct
        ? r.diagnosisCode === 'timeout'
            ? 'timeout'
            : 'missed'
        : level >= 4
        ? 'solution'
        : level > 0
        ? 'hint'
        : mistakes
        ? 'corrected'
        : 'independent';
    return { ...r, mistakes, support };
}

export function hasVisualAid(p: Problem) {
    const m = getProblemMetadata(p);
    switch (m?.type) {
        case 'addition':
        case 'subtraction':
            return m.left >= 0 && m.right >= 0 && m.left + m.right <= 45 && Number.isInteger(m.right);
        case 'multiplication':
            return m.left > 0 && m.left <= 12 && m.right <= 12 && Number.isInteger(m.left);
        case 'division':
            return m.dividend <= 50 && m.divisor > 0 && m.divisor <= 12;
        default:
            return false;
    }
}

export function promptFor(p: Problem, answer = '') {
    const m = getProblemMetadata(p);
    if (m?.type === 'addition' || m?.type === 'subtraction') {
        const { left: a, right: b } = m;
        const add = m.type === 'addition';
        if (add && answer === String(a) + String(b) && a && b)
            return 'Spoj obe skupiny. Koľko predmetov majú spolu?';
        if (add && answer === String(a - b) && b) return 'Vidíš plus? Budeme pridávať. Číslo sa zväčší.';
        if (add && a < 10 && a + b > 10 && answer === '10') return `Už máš 10. Koľko ešte zostalo z čísla ${b}?`;
        if (answer && Math.abs(Number(answer) - p.result) === 1)
            return 'Si blízko. Skús ešte raz spočítať skoky na číselnej osi.';
        if (b === 1) return `Ktoré číslo je hneď ${add ? 'za' : 'pred'} číslom ${a}?`;
        return `Začni na čísle ${a}. Urob ${b} skokov ${add ? 'doprava' : 'doľava'}.`;
    }
    if (m?.type === 'multiplication') return `Predstav si ${m.left} skupín po ${m.right}. Koľko je to spolu?`;
    if (m?.type === 'division') return `Rozdeľ ${m.dividend} medzi ${m.divisor} rovnakých skupín. Koľko má každá?`;
    return '';
}

export function bridgePractice(p: Problem): Problem[] {
    const m = getProblemMetadata(p);
    if (m?.type !== 'addition' || m.left < 2 || m.left >= 10 || m.right > 9 || m.left + m.right <= 10) return [];
    const start = 10 - m.left;
    const steps = [...new Set([start, start + 1, m.right - 1, m.right])].sort((a, b) => a - b);
    return [...steps.map((b) => [m.left, b]), [m.left - 1, m.right]].map(([left, right], i) => ({
        id: p.id + '-bridge-' + i,
        expression: left + ' + ' + right,
        kind: 'standard',
        result: left + right,
        steps: [`${left} + ${right} = ${left + right}`],
        metadata: { type: 'addition', left, right },
        isAdaptiveFollowUp: true,
    }));
}

export function mistakeHint(p: Problem, answer: string) {
    if (!answer.trim() || !Number.isFinite(Number(answer)) || Number(answer) === p.result) return '';
    const n = Number(answer);
    const m = getProblemMetadata(p);
    if (m?.type === 'addition' || m?.type === 'subtraction') {
        const a = m.left % 10, b = m.right % 10;
        if (m.type === 'addition' && a + b >= 10 && n === p.result - 10)
            return `Koľko je ${a} + ${b}? Čo urobíš s desiatkou, ktorá vznikne pri sčítaní jednotiek?`;
        if (m.type === 'subtraction' && a < b && (n === p.result + 10 || n === m.left - a - (m.right - b) + b - a))
            return `Z ${a} jednotiek chceš odobrať ${b}. Rozmeň jednu desiatku. Koľko desiatok ti zostane?`;
    }
    if (m?.type === 'multiplication') {
        if (n === m.left + m.right) return `Máš ${m.left} rovnakých skupín po ${m.right}. Ktoré číslo budeš opakovane sčítavať?`;
        const step = [m.left, m.right].find(factor => factor === Math.abs(n - p.result));
        if (step) return `Skontroluj počet skupín po ${step}. Čo dostaneš, keď jednu skupinu ${n < p.result ? 'pridáš' : 'odoberieš'}?`;
    }
    if (m?.type === 'division' && n > 0)
        return `Skús skúšku správnosti. Vyjde ti ${m.dividend}, keď vynásobíš ${n} × ${m.divisor}?`;
    if (m?.type === 'word_problem') {
        const first = getFirstIntermediateStep(p);
        if (first?.result === n) return 'Prvý krok už máš. Prečítaj si poslednú otázku. Čo ešte treba vypočítať?';
        if (p.steps.length === 1) {
            const step = parseWordProblemStep(p.steps[0]);
            if (step) return `Pozri sa na svoj výpočet ${step.expression}. Sedí výsledok s tým, na čo sa príbeh pýta?`;
        }
    }
    return '';
}

export function topicReport(results: TrainingResult[]) {
    const rows = new Map<string, { title: string; alone: number; helped: number; missed: number }>();
    for (const r of results) {
        const title = r.problem.schoolTopic ? SCHOOL_TOPIC_LABELS[r.problem.schoolTopic] : getTopicLabel(getProblemTopic(r.problem));
        const row = rows.get(title) ?? { title, alone: 0, helped: 0, missed: 0 };
        if (!r.correct) row.missed++;
        else if (r.support === 'hint' || r.support === 'solution') row.helped++;
        else row.alone++;
        rows.set(title, row);
    }
    return [...rows.values()].sort((a, b) => b.missed - a.missed || b.helped - a.helped);
}
