import { buildLattice, createLatticeProblem } from '../indianMultiplication';
import type { TutorialIndianMultiplicationState, TutorialScript, TutorialStep } from '../types';

export const INDIAN_MULTIPLICATION_DEMO = { left: 24, right: 23 };

export function buildIndianMultiplicationTutorial(): TutorialScript {
    const { left, right } = INDIAN_MULTIPLICATION_DEMO;
    const lattice = buildLattice(left, right);
    const example = createLatticeProblem(left, right);
    const cue = (id: string, speechText: string, state: Omit<TutorialIndianMultiplicationState, 'kind'>) => ({
        id, speechText, delayMs: 1200, state: { kind: 'indian_multiplication' as const, ...state },
    });
    const steps: TutorialStep[] = [
        { id: 'factors', title: 'Rozdeľ činitele na číslice', cues: [
            cue('factors', 'Číslo 24 rozdeľ na 2 a 4 nad mriežkou. Číslo 23 rozdeľ na 2 a 3 napravo.', { revealedFields: 0 }),
        ] },
        { id: 'multiply', title: 'Vynásob číslice', cues: [
            cue('multiply', 'V každej bunke vynásob číslicu nad stĺpcom a číslicu vpravo od riadka. Začni dvomi krát dva.', { revealedFields: 0, activeCell: 0 }),
        ] },
        { id: 'fill', title: 'Zapíš desiatky a jednotky', cues: lattice.products.map((product, cell) => {
            const row = lattice.rows[Math.floor(cell / 2)];
            const column = lattice.columns[cell % 2];
            return cue(`cell-${cell}`, `${column} krát ${row} je ${product}. Hore vľavo zapíš ${lattice.digits[cell * 2]}, dole vpravo ${lattice.digits[cell * 2 + 1]}.`,
                { revealedFields: (cell + 1) * 2, activeCell: cell });
        }) },
        { id: 'diagonals', title: 'Sčítaj po diagonálach', cues: [
            cue('units', 'Začni vpravo dole. Na prvej diagonále je iba 2, zapíš teda 2 na miesto jednotiek.', { revealedFields: 8, activeDiagonal: 0 }),
        ] },
        { id: 'carry', title: 'Prenes desiatku', cues: example.steps.slice(1).map((text, index) =>
            cue(`diagonal-${index + 1}`, text, { revealedFields: 8, activeDiagonal: index + 1 })) },
        { id: 'result', title: 'Zostav výsledok', cues: [
            cue('result', 'Prečítaj číslice výsledku od tisícok k jednotkám. Úvodnú nulu vynechaj. Výsledok je 552.', { revealedFields: 8, showResult: true }),
        ] },
    ];
    return { method: 'indian_multiplication', audience: 'grade3', title: 'Indické násobenie', problemExpression: example.expression, steps };
}
