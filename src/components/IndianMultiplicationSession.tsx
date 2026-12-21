import type { PracticeDraft } from '../lib/draft';
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from 'react';
import { Star } from 'lucide-react';
import {
    buildLattice,
    checkLattice,
    editLatticeField,
    latticeKeyboardDigit,
    LATTICE_RESULT_FIELD,
} from '../lib/indianMultiplication';
import type { Problem, TrainingResult } from '../lib/types';
import IndianMultiplicationGrid from './IndianMultiplicationGrid';
import { describeResult } from '../lib/learning';
import { stopSpeech } from '../lib/speech';
import { Listen, readMath } from './LearningAid';
import NumericKeypad from './NumericKeypad';
import MathBuddy from './MathBuddy';

interface CardProps {
    draft?: PracticeDraft;
    mode?: 'guided' | 'solo' | 'test' | 'adaptive';
    voice?: boolean;
    problem: Problem;
    index: number;
    onNext: (result: TrainingResult) => void;
}

const fieldNames = ['Ľavá horná bunka', 'Pravá horná bunka', 'Ľavá dolná bunka', 'Pravá dolná bunka'];

export function latticeGuidance(mode: CardProps['mode'], results: (TrainingResult | undefined)[]) {
    if (mode !== 'adaptive') return mode ?? 'solo';
    const recent = results.filter(r => r?.problem.kind === 'indian_multiplication').slice(-2);
    return recent.length === 2 && recent.every(r => r?.correct && !r.mistakes) ? 'solo' : 'guided';
}

export function LatticeTurn(props: CardProps) {
    const metadata = props.problem.metadata;
    if (metadata?.type !== 'indian_multiplication') return null;
    return <LatticeExercise {...props} left={metadata.left} right={metadata.right} />;
}

function LatticeExercise({
    draft,
    problem,
    index,
    onNext,
    mode,
    voice,
    left,
    right,
}: CardProps & { left: number; right: number }) {
    const saved = draft?.saved?.grids[index];
    const [lattice] = useState(() => buildLattice(left, right));
    const [values, setValues] = useState(() => saved?.values ?? Array<string>(9).fill(''));
    const [active, setActive] = useState(saved?.active ?? 0);
    const [marks, setMarks] = useState<(boolean | undefined)[]>(() => saved?.feedback && mode !== 'test' ? checkLattice(lattice, values) : []);
    const [feedback, setFeedback] = useState<TrainingResult | undefined>(saved?.feedback);
    const [diagonal, setDiagonal] = useState<number>();
    const fields = useRef<(HTMLButtonElement | null)[]>([]);
    const advanceTurn = useEffectEvent(onNext);
    useEffect(() => {
        // Tests advance at the same speed regardless of correctness.
        if (!feedback || (!feedback.correct && mode !== 'test')) return;
        const timer = window.setTimeout(() => advanceTurn(feedback), 1000);
        return () => window.clearTimeout(timer);
    }, [feedback, mode]);
    useEffect(() => {
        fields.current[saved?.active ?? 0]?.focus({ preventScroll: true });
    }, [saved]);
    const firstWrong = marks.findIndex((mark) => mark === false);
    const wrongCell =
        firstWrong >= 0 && firstWrong < LATTICE_RESULT_FIELD ? Math.floor(firstWrong / 2) : undefined;

    const mistakes = useRef(saved?.mistakes ?? 0);
    const helped = useRef(saved?.helped ?? false);
    const [stage, setStage] = useState(saved?.stage ?? 0);
    const [sum, setSum] = useState(saved?.sum ?? '');
    const [note, setNote] = useState('');
    useEffect(() => {
        draft?.grid(index, { values, active, stage, sum, feedback, mistakes: mistakes.current, helped: helped.current });
    }, [draft, index, values, active, stage, sum, feedback, note, diagonal]);
    const guided = mode === 'guided';
    const band = lattice.diagonals[stage - 4];
    const instruction =
        stage < 4
            ? `Koľko je ${lattice.rows[Math.floor(stage / 2)]} × ${
                  lattice.columns[stage % 2]
              }? Zapíš desiatky a jednotky.`
            : band
            ? `Sčítaj ${band.terms.join(' + ')}${band.carryIn ? ' + prenos ' + band.carryIn : ''}. ${sum || '?'}`
            : 'Zapíš celý výsledok zľava doprava.';
    useEffect(() => {
        if (voice && guided && !sum) {
            const timer = setTimeout(() => readMath(instruction), 300);
            return () => {
                clearTimeout(timer);
                void stopSpeech();
            };
        }
    }, [voice, guided, instruction, sum]);

    function advance() {
        const valid = band
            ? sum !== '' && Number(sum) === band.sum
            : checkLattice(lattice, values)
                  .slice(stage * 2, stage * 2 + 2)
                  .every(Boolean);
        if (!valid) {
            mistakes.current++;
            setNote('Skús ešte raz. Pozri sa na žlté políčka.');
            setSum('');
            select(Math.min(8, stage * 2));
            return;
        }
        setNote(band ? problem.steps[stage - 4] : 'Výborne!');
        setSum('');
        setStage(stage + 1);
        setActive(Math.min(LATTICE_RESULT_FIELD, stage * 2 + 2));
    }

    function select(field: number) {
        if (guided && (stage < 4 ? Math.floor(field / 2) !== stage : field !== 8)) return;
        setActive(field);
        fields.current[field]?.focus({ preventScroll: true });
    }

    function edit(key: string) {
        if (guided && band) {
            setSum((previous) => (/^\d$/.test(key) ? (previous + key).slice(0, 2) : previous.slice(0, -1)));
            return;
        }
        if (feedback && (mode === 'test' || feedback.correct)) return;
        if (guided && key === 'Backspace' && !values[active] && active === Math.min(8, stage * 2)) return;
        const next = editLatticeField(values, active, key);
        const editedField = next.values.findIndex((value, field) => value !== values[field]);
        if (editedField >= 0) {
            setValues(next.values);
            setNote('');
            setMarks((previous) => previous.map((mark, field) => (field === editedField ? undefined : mark)));
            setFeedback(undefined);
            setDiagonal(undefined);
        }
        select(guided && stage < 4 ? Math.min(stage * 2 + 1, next.active) : next.active);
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
        if (guided && stage < 8) return advance();
        const checked = checkLattice(lattice, values);
        const firstError = checked.indexOf(false);
        const correct = firstError === -1;
        const cell = Math.floor(firstError / 2);
        const diagnosis = correct
            ? undefined
            : firstError < LATTICE_RESULT_FIELD
            ? `Skontroluj násobenie ${lattice.rows[Math.floor(cell / 2)]} × ${lattice.columns[cell % 2]}.`
            : 'Sčítaj číslice po diagonálach sprava doľava. Pripočítaj aj prípadný prenos.';
        const diagnosisCode = correct
            ? undefined
            : firstError < LATTICE_RESULT_FIELD
            ? ('lattice_partial_product' as const)
            : ('lattice_diagonal_sum' as const);
        if (!values[LATTICE_RESULT_FIELD]) {
            const review = mode !== 'test';
            if (review) {
                setMarks(checked.slice(0, LATTICE_RESULT_FIELD).map((mark, field) =>
                    mark || values[field] ? mark : undefined
                ));
            }
            const field = review ? firstError : LATTICE_RESULT_FIELD;
            setNote(field === LATTICE_RESULT_FIELD ? 'Doplň výsledok.' : diagnosis ?? '');
            select(field);
            return;
        }
        if (!correct) mistakes.current++;
        const result = describeResult(
            { problem, userAnswer: values[LATTICE_RESULT_FIELD], correct, diagnosis, diagnosisCode },
            mistakes.current,
            guided || helped.current ? 1 : 0
        );
        if (mode !== 'test') setMarks(checked);
        setFeedback(result);
        setDiagonal(undefined);
    }

    const renderField = (field: number) => {
        const isResult = field === LATTICE_RESULT_FIELD;
        const label = isResult
            ? 'Výsledok'
            : `${fieldNames[Math.floor(field / 2)]}, ${field % 2 ? 'jednotky' : 'desiatky'}`;
        const mark = marks[field];
        const selected = active === field;
        return (
            <button
                type="button"
                ref={(element) => {
                    fields.current[field] = element;
                }}
                className={`lattice-field ${isResult ? 'lattice-result' : ''}`}
                disabled={
                    (mode === 'test' && !!feedback) ||
                    (guided && (stage < 4 ? Math.floor(field / 2) !== stage : !isResult))
                }
                data-active={selected}
                data-mark={mark === undefined ? undefined : mark ? 'correct' : 'incorrect'}
                aria-label={`${label}, ${values[field] || 'prázdne'}${
                    mark === undefined ? '' : mark ? ', správne' : ', nesprávne'
                }`}
                aria-pressed={selected}
                onFocus={() => setActive(field)}
                onClick={() => select(field)}
            >
                {isResult ? `Výsledok: ${values[field] || '___'}` : values[field]}
            </button>
        );
    };

    return (
        <article
            className="card glass lattice-card"
            onKeyDown={handleKeyboard}
            aria-label={`Príklad ${index + 1}`}
        >
            <h2>
                <span>
                    {left} × {right}
                </span>
            </h2>
            {guided && (
                <div role="status">
                    <strong>{instruction}</strong>
                    <Listen text={instruction} />
                    <div className="carry" key={stage}>
                        {note}
                    </div>
                    {band?.carryIn ? (
                        <b className="carry-chip" key={stage + '-carry'}>
                            ← Prenos {band.carryIn}
                        </b>
                    ) : null}
                    {stage > 4 && (
                        <p>
                            Číslice výsledku ·{' '}
                            {lattice.diagonals
                                .slice(0, stage - 4)
                                .reverse()
                                .map((d) => d.digit)
                                .join('')
                                .replace(/^0(?=\d{3})/, '')}
                        </p>
                    )}
                </div>
            )}
            <IndianMultiplicationGrid
                lattice={lattice}
                renderField={renderField}
                activeCell={guided && stage < 4 ? stage : feedback ? wrongCell : undefined}
                activeDiagonal={band && guided ? stage - 4 : diagonal}
            />
            {renderField(LATTICE_RESULT_FIELD)}
            {mode === 'test' ? (
                <div role="status" className="lattice-feedback">{feedback ? 'Odpoveď uložená ✓' : note}</div>
            ) : (
                <>
                    <div role="status" className="lattice-feedback">
                        {!guided && !feedback && note && <span>{note}</span>}
                        {feedback?.correct && (
                            <span className="lattice-success">
                                <Star size={18} fill="currentColor" aria-hidden="true" /> Výborne, celá mriežka
                                sedí!
                            </span>
                        )}
                        {feedback && !feedback.correct && (
                            <MathBuddy mood="encourage" size={38} compact message={feedback.diagnosis} />
                        )}
                    </div>
                    {(firstWrong === LATTICE_RESULT_FIELD || (!guided && !values[LATTICE_RESULT_FIELD]
                        && marks.length === LATTICE_RESULT_FIELD && marks.every(Boolean))) && (
                        <>
                            <button
                                className="btn lattice-key"
                                type="button"
                                onClick={() => {
                                    helped.current = true;
                                    setDiagonal((previous) => (previous === undefined ? 0 : (previous + 1) % 4));
                                }}
                            >
                                {diagonal === undefined ? 'Nápoveda k diagonálam' : 'Ďalšia diagonála'}
                            </button>
                            {diagonal !== undefined && (
                                <p className="lattice-diagonal-note" role="status">
                                    {problem.steps[diagonal]}
                                </p>
                            )}
                        </>
                    )}
                </>
            )}
            <NumericKeypad
                submitLabel={guided && stage < 8 ? 'Ďalší krok' : mode === 'test' ? 'Odovzdať' : 'Skontrolovať'}
                disabled={!!feedback && (mode === 'test' || feedback.correct)}
                onInput={key => key === 'ENTER' ? check() : edit(key === 'DEL' ? 'Backspace' : key)}
            />
        </article>
    );
}
