import { Delete } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
    onInput: (key: string) => void;
    submitLabel?: string;
    disabled?: boolean;
    negative?: boolean;
    decimal?: boolean;
    children?: ReactNode;
}

export default function NumericKeypad({
    onInput, submitLabel = 'Skontrolovať', disabled, negative, decimal, children,
}: Props) {
    const digit = (value: string) => (
        <button type="button" key={value} className="btn keypad-btn" disabled={disabled}
            onClick={() => onInput(value)}>{value}</button>
    );
    return (
        <div className="game-keypad keypad-grid" role="group" aria-label="Číselná klávesnica" style={{ maxWidth: '400px' }}>
            {'123456789'.split('').map(digit)}
            <button type="button" className="btn keypad-btn" aria-label="Vymazať číslicu"
                disabled={disabled} onClick={() => onInput('DEL')}><Delete size={24}/></button>
            {digit('0')}
            {children ?? <>
                {negative && <button className="btn keypad-btn" onClick={() => onInput('-')}>−</button>}
                {decimal && <button className="btn keypad-btn" onClick={() => onInput('.')}> , </button>}
                <button type="button" className="btn btn-primary keypad-btn keypad-submit"
                    style={{gridColumn: negative && decimal ? 'span 2' : negative || decimal ? '1 / -1' : undefined}}
                    aria-label={submitLabel} disabled={disabled} onClick={() => onInput('ENTER')}>
                    {negative || decimal ? submitLabel : '✓'}
                </button>
            </>}
        </div>
    );
}
