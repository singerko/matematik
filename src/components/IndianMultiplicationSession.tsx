import { useRef, useState, type KeyboardEvent } from 'react';
import { Delete, Star } from 'lucide-react';
import {
    buildLattice, checkLattice, editLatticeField, generateLatticeProblems,
    latticeKeyboardDigit, LATTICE_RESULT_FIELD, orderLatticeProblems,
} from '../lib/indianMultiplication';
import type { Problem, TrainingResult } from '../lib/types';
import IndianMultiplicationGrid from './IndianMultiplicationGrid';
import MathBuddy from './MathBuddy';

interface CardProps {
    problem: Problem;
    index: number;
    isActive: boolean;
    onActivate: (index: number) => void;
    onUpdate: (index: number, result: TrainingResult | undefined) => void;
}

const fieldNames = [
    'Ľavá horná bunka', 'Pravá horná bunka', 'Ľavá dolná bunka', 'Pravá dolná bunka',
];

function LatticeCard(props: CardProps) {
    const metadata = props.problem.metadata;
    if (metadata?.type !== 'indian_multiplication') return null;
    return <LatticeExercise {...props} left={metadata.left} right={metadata.right} />;
}

function LatticeExercise({ problem, index, isActive, onActivate, onUpdate, left, right }: CardProps & { left: number; right: number }) {
    const [lattice] = useState(() => buildLattice(left, right));
    const [values, setValues] = useState(() => Array<string>(9).fill(''));
    const [active, setActive] = useState(0);
    const [marks, setMarks] = useState<(boolean | undefined)[]>([]);
    const [feedback, setFeedback] = useState<TrainingResult>();
    const [diagonal, setDiagonal] = useState<number>();
    const fields = useRef<(HTMLButtonElement | null)[]>([]);
    const firstWrong = marks.findIndex(mark => mark === false);
    const wrongCell = firstWrong >= 0 && firstWrong < LATTICE_RESULT_FIELD ? Math.floor(firstWrong / 2) : undefined;

    function select(field: number) {
        setActive(field);
        fields.current[field]?.focus({ preventScroll: true });
    }

    function edit(key: string) {
        const next = editLatticeField(values, active, key);
        const editedField = next.values.findIndex((value, field) => value !== values[field]);
        if (editedField >= 0) {
            setValues(next.values);
            setMarks(previous => previous.map((mark, field) => field === editedField ? undefined : mark));
            setFeedback(undefined);
            setDiagonal(undefined);
            onUpdate(index, undefined);
        }
        select(next.active);
    }

    function handleKeyboard(event: KeyboardEvent<HTMLElement>) {
        if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
        const digit = latticeKeyboardDigit(event.key, event.code);
        if (digit !== undefined || event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();
            edit(digit ?? event.key);
        } else if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(event.key)) {
            event.preventDefault();
            const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
            select(Math.max(0, Math.min(LATTICE_RESULT_FIELD, active + direction)));
        }
    }

    function check() {
        const checked = checkLattice(lattice, values);
        const firstError = checked.indexOf(false);
        const correct = firstError === -1;
        const cell = Math.floor(firstError / 2);
        const diagnosis = correct ? undefined : firstError < LATTICE_RESULT_FIELD
            ? `Skontroluj násobenie ${lattice.rows[Math.floor(cell / 2)]} × ${lattice.columns[cell % 2]}.`
            : 'Sčítaj číslice po diagonálach sprava doľava. Pripočítaj aj prípadný prenos.';
        const diagnosisCode = correct ? undefined : firstError < LATTICE_RESULT_FIELD
            ? 'lattice_partial_product' as const : 'lattice_diagonal_sum' as const;
        const result = { problem, userAnswer: values[LATTICE_RESULT_FIELD], correct, diagnosis, diagnosisCode };
        setMarks(checked);
        setFeedback(result);
        setDiagonal(undefined);
        onUpdate(index, result);
    }

    const renderField = (field: number) => {
        const isResult = field === LATTICE_RESULT_FIELD;
        const label = isResult ? 'Výsledok' : `${fieldNames[Math.floor(field / 2)]}, ${field % 2 ? 'jednotky' : 'desiatky'}`;
        const mark = marks[field];
        const selected = isActive && active === field;
        return (
            <button type="button"
                ref={element => { fields.current[field] = element; }}
                className={`lattice-field ${isResult ? 'lattice-result' : ''}`}
                data-active={selected}
                data-mark={mark === undefined ? undefined : mark ? 'correct' : 'incorrect'}
                aria-label={`${label}, ${values[field] || 'prázdne'}${mark === undefined ? '' : mark ? ', správne' : ', nesprávne'}`}
                aria-pressed={selected}
                onFocus={() => setActive(field)}
                onClick={() => select(field)}
            >
                {isResult ? `Výsledok: ${values[field] || '___'}` : values[field]}
            </button>
        );
    };

    return (
        <article className="card glass lattice-card" onKeyDown={handleKeyboard} onFocus={() => onActivate(index)} aria-label={`Príklad ${index + 1}`}>
            <h2>{index + 1}. <span>{left} × {right}</span></h2>
            <IndianMultiplicationGrid lattice={lattice} renderField={renderField} activeCell={feedback ? wrongCell : undefined} activeDiagonal={diagonal} />
            {renderField(LATTICE_RESULT_FIELD)}
            <div className="lattice-keypad" aria-label="Číselná klávesnica" role="group">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(digit => (
                    <button className="btn lattice-key" type="button" key={digit} onClick={() => edit(String(digit))}>{digit}</button>
                ))}
            </div>
            <div className="lattice-card-actions">
                <button className="btn lattice-key" type="button" aria-label="Vymazať číslicu" onClick={() => edit('Backspace')}>
                    <Delete size={20} aria-hidden="true" />
                </button>
                <button className="btn btn-primary" type="button" onClick={check}>Skontrolovať</button>
            </div>
            <div role="status" className="lattice-feedback">
                {feedback?.correct && <span className="lattice-success"><Star size={18} fill="currentColor" aria-hidden="true" /> Výborne, celá mriežka sedí!</span>}
                {feedback && !feedback.correct && <MathBuddy mood="encourage" size={38} compact message={feedback.diagnosis} />}
            </div>
            {feedback && !feedback.correct && firstWrong === LATTICE_RESULT_FIELD && (
                <>
                    <button className="btn lattice-key" type="button" onClick={() => setDiagonal(previous => previous === undefined ? 0 : (previous + 1) % 4)}>
                        {diagonal === undefined ? 'Nápoveda k diagonálam' : 'Ďalšia diagonála'}
                    </button>
                    {diagonal !== undefined && <p className="lattice-diagonal-note" role="status">{problem.steps[diagonal]}</p>}
                </>
            )}
        </article>
    );
}

interface Props {
    initialProblems?: Problem[];
    totalProblems: number;
    onComplete: (results: TrainingResult[]) => void;
    onExit: () => void;
}

export default function IndianMultiplicationSession({ initialProblems, totalProblems, onComplete, onExit }: Props) {
    const [problems] = useState(() => initialProblems?.length ? orderLatticeProblems(initialProblems) : generateLatticeProblems(totalProblems));
    const [activeCard, setActiveCard] = useState(0);
    const [results, setResults] = useState<(TrainingResult | undefined)[]>(() => problems.map(() => undefined));
    const checked = results.filter((result): result is TrainingResult => result !== undefined);
    const correct = checked.filter(result => result.correct).length;

    return (
        <section className="game-session lattice-session">
            <header className="lattice-session-header card glass">
                <button className="btn lattice-key" type="button" onClick={onExit}>← Odísť</button>
                <h1>Indické násobenie</h1>
                <strong aria-live="polite" aria-label={`Správne vyriešené ${correct} z ${problems.length}`}>{correct}/{problems.length}</strong>
            </header>
            <div className="lattice-cards">
                {problems.map((problem, index) => (
                    <LatticeCard key={problem.id} problem={problem} index={index} isActive={activeCard === index} onActivate={setActiveCard} onUpdate={(changedIndex, result) =>
                        setResults(previous => previous.map((entry, position) => position === changedIndex ? result : entry))} />
                ))}
            </div>
            <div className="lattice-completion">
                {checked.length < problems.length && <p>Pred vyhodnotením skontroluj každý príklad.</p>}
                <button className="btn btn-primary" type="button" disabled={checked.length !== problems.length} onClick={() => onComplete(checked)}>
                    Ukončiť a vyhodnotiť
                </button>
            </div>
        </section>
    );
}
