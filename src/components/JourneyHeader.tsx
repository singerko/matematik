import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Calculator, Delete, RotateCcw, X } from 'lucide-react';
import { Listen } from './LearningAid';
import MathBuddy from './MathBuddy';

type ScratchOperation = '+' | '-' | '×' | '÷';
type ScratchLine = 'top' | 'bottom' | 'carry' | 'result';

interface ScratchPadState {
    operation: ScratchOperation;
    top: string;
    bottom: string;
    carry: string;
    result: string;
    activeLine: ScratchLine;
}

const createEmptyScratchPad = (): ScratchPadState => ({
    operation: '+',
    top: '',
    bottom: '',
    carry: '',
    result: '',
    activeLine: 'top',
});

const scratchLineLabels: Record<ScratchLine, string> = {
    top: 'horné číslo',
    bottom: 'dolné číslo',
    carry: 'pomocný riadok',
    result: 'výsledok',
};

const formatScratchDigits = (value: string, width: number) => {
    const chars = value.split('');
    const padding = Math.max(0, width - chars.length);
    return [
        ...Array.from({ length: padding }, (_, index) => <span key={`pad-${index}`} className="scratch-cell scratch-cell-empty" />),
        ...chars.map((char, index) => <span key={`${char}-${index}`} className="scratch-cell">{char}</span>),
    ];
};

const MathScratchPad: React.FC<{
    value: ScratchPadState;
    onChange: React.Dispatch<React.SetStateAction<ScratchPadState>>;
    onClose: () => void;
}> = ({ value, onChange, onClose }) => {
    const isVertical = value.operation !== '÷';
    const width = Math.max(3, value.top.length, value.bottom.length + 1, value.carry.length, value.result.length);
    const appendDigit = (digit: string) => {
        onChange(prev => {
            const current = prev[prev.activeLine];
            const nextValue = prev.activeLine === 'result' && prev.operation !== '÷'
                ? `${digit}${current}`.slice(0, 10)
                : `${current}${digit}`.slice(0, 10);
            return { ...prev, [prev.activeLine]: nextValue };
        });
    };
    const deleteDigit = () => {
        onChange(prev => {
            const current = prev[prev.activeLine];
            const nextValue = prev.activeLine === 'result' && prev.operation !== '÷'
                ? current.slice(1)
                : current.slice(0, -1);
            return { ...prev, [prev.activeLine]: nextValue };
        });
    };

    return (
        <div className="scratch-overlay" role="dialog" aria-modal="true" aria-label="Matematická plocha">
            <div className="scratch-panel">
                <div className="scratch-header">
                    <div>
                        <div className="scratch-title">Matematická plocha</div>
                        <div className="scratch-subtitle">{scratchLineLabels[value.activeLine]}</div>
                    </div>
                    <div className="scratch-actions">
                        <button
                            type="button"
                            className="scratch-icon-btn"
                            aria-label="Vymazať plochu"
                            onClick={() => onChange(createEmptyScratchPad())}
                        >
                            <RotateCcw size={18} />
                        </button>
                        <button type="button" className="scratch-icon-btn" aria-label="Zavrieť plochu" onClick={onClose}>
                            <X size={20} />
                        </button>
                    </div>
                </div>

                <div className="scratch-ops" role="group" aria-label="Operácia">
                    {(['+', '-', '×', '÷'] as ScratchOperation[]).map(operation => (
                        <button
                            key={operation}
                            type="button"
                            className={`scratch-op ${value.operation === operation ? 'scratch-op-active' : ''}`}
                            onClick={() => onChange(prev => ({ ...prev, operation }))}
                        >
                            {operation}
                        </button>
                    ))}
                </div>

                <div className="scratch-paper">
                    {isVertical ? (
                        <div className="scratch-vertical" style={{ ['--scratch-cols' as string]: width }}>
                            <button
                                type="button"
                                className={`scratch-row scratch-row-carry ${value.activeLine === 'carry' ? 'scratch-row-active' : ''}`}
                                onClick={() => onChange(prev => ({ ...prev, activeLine: 'carry' }))}
                            >
                                <span className="scratch-op-slot" />
                                <span className="scratch-digits">{formatScratchDigits(value.carry, width)}</span>
                            </button>
                            <button
                                type="button"
                                className={`scratch-row ${value.activeLine === 'top' ? 'scratch-row-active' : ''}`}
                                onClick={() => onChange(prev => ({ ...prev, activeLine: 'top' }))}
                            >
                                <span className="scratch-op-slot" />
                                <span className="scratch-digits">{formatScratchDigits(value.top, width)}</span>
                            </button>
                            <button
                                type="button"
                                className={`scratch-row ${value.activeLine === 'bottom' ? 'scratch-row-active' : ''}`}
                                onClick={() => onChange(prev => ({ ...prev, activeLine: 'bottom' }))}
                            >
                                <span className="scratch-op-slot">{value.operation}</span>
                                <span className="scratch-digits">{formatScratchDigits(value.bottom, width)}</span>
                            </button>
                            <div className="scratch-line" />
                            <button
                                type="button"
                                className={`scratch-row scratch-row-result ${value.activeLine === 'result' ? 'scratch-row-active' : ''}`}
                                onClick={() => onChange(prev => ({ ...prev, activeLine: 'result' }))}
                            >
                                <span className="scratch-op-slot" />
                                <span className="scratch-digits">{formatScratchDigits(value.result, width)}</span>
                            </button>
                        </div>
                    ) : (
                        <div className="scratch-division">
                            <button
                                type="button"
                                className={`scratch-inline-number ${value.activeLine === 'top' ? 'scratch-row-active' : ''}`}
                                onClick={() => onChange(prev => ({ ...prev, activeLine: 'top' }))}
                            >
                                {value.top || '?'}
                            </button>
                            <span>÷</span>
                            <button
                                type="button"
                                className={`scratch-inline-number ${value.activeLine === 'bottom' ? 'scratch-row-active' : ''}`}
                                onClick={() => onChange(prev => ({ ...prev, activeLine: 'bottom' }))}
                            >
                                {value.bottom || '?'}
                            </button>
                            <span>=</span>
                            <button
                                type="button"
                                className={`scratch-inline-number ${value.activeLine === 'result' ? 'scratch-row-active' : ''}`}
                                onClick={() => onChange(prev => ({ ...prev, activeLine: 'result' }))}
                            >
                                {value.result || '?'}
                            </button>
                        </div>
                    )}
                </div>

                <div className="scratch-keypad">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit => (
                        <button key={digit} type="button" className="scratch-key" onClick={() => appendDigit(String(digit))}>
                            {digit}
                        </button>
                    ))}
                    <button type="button" className="scratch-key scratch-key-muted" onClick={deleteDigit}>
                        <Delete size={20} />
                    </button>
                    <button type="button" className="scratch-key" onClick={() => appendDigit('0')}>
                        0
                    </button>
                    <button
                        type="button"
                        className="scratch-key scratch-key-muted"
                        onClick={() => onChange(prev => ({ ...prev, [prev.activeLine]: '' }))}
                    >
                        C
                    </button>
                </div>
            </div>
        </div>
    );
};

interface Props {
    index: number;
    counter: string;
    journeyProgress: number;
    question: string;
    onExit: () => void;
    onPadChange?: (open: boolean) => void;
    disabled?: boolean;
    size?: number;
    mood?: React.ComponentProps<typeof MathBuddy>['mood'];
    buddyMessage?: string;
    children?: React.ReactNode;
}

export default function JourneyHeader({
    index, counter, journeyProgress, question, onExit, onPadChange, disabled,
    size = 58, mood = 'thinking', buddyMessage = index === 0
        ? 'Poď, nájdeme matematický poklad!'
        : 'Každý príklad je jeden krok vpred.', children,
}: Props) {
    const [scratchPadOpen, setScratchPadOpen] = useState(false);
    const [scratchPad, setScratchPad] = useState(createEmptyScratchPad);
    useEffect(() => {
        setScratchPadOpen(false);
        setScratchPad(createEmptyScratchPad());
        onPadChange?.(false);
    }, [index, onPadChange]);
    function togglePad(open: boolean) {
        setScratchPadOpen(open);
        onPadChange?.(open);
    }

    return (
        <>
            <div className="journey-header w-full" inert={disabled}>
                <div className="journey-actions">
                    <button onClick={onExit} className="btn-sm text-gray-400">← Odísť</button>
                    <div className="journey-counter">{counter}</div>
                    <Listen text={question}/>
                    <button
                        type="button"
                        className="btn-sm text-gray-400 math-pad-trigger"
                        onClick={() => togglePad(true)}
                        aria-label="Otvoriť matematickú plochu"
                    >
                        <Calculator size={18} />
                        <span>Plocha</span>
                    </button>
                </div>
                <div className="adventure-track" aria-label={`Postup výpravou ${journeyProgress} percent`}>
                    <div className="adventure-track-fill" style={{ width: `${journeyProgress}%` }} />

                    <motion.span className="track-hero" animate={{ left: `${journeyProgress}%` }}>🦊</motion.span>
                    <span className="track-goal">🏆</span>
                </div>
                <div className="buddy-game-row">
                    <MathBuddy
                        compact
                        size={size}
                        mood={mood}
                        message={buddyMessage}
                    />
                    {children}
                </div>
            </div>

            {scratchPadOpen && (
                <MathScratchPad
                    value={scratchPad}
                    onChange={setScratchPad}
                    onClose={() => togglePad(false)}
                />
            )}
        </>
    );
}
