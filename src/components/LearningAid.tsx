import { hasVisualAid } from '../lib/learning';
import { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { isSpeechSupported, speakText } from '../lib/speech';
import { getProblemMetadata } from '../lib/problemMetadata';
import type { Problem } from '../lib/types';
import { getWordProblemSteps } from '../lib/wordProblemFlow';

export const readMath = (text: string) =>
    speakText(
        text
            .replace(/[×*]/g, ' krát ')
            .replace(/[÷/]/g, ' delené ')
            .replace(/\+/g, ' plus ')
            .replace(/−| - /g, ' mínus ')
            .replace(/=/g, ' sa rovná ')
    );

export function Listen({ text }: { text: string }) {
    return isSpeechSupported() && text ? (
        <button className="soft listen" aria-label="Prečítať nahlas" onClick={() => readMath(text)}>
            <Volume2 size={21} />
        </button>
    ) : null;
}

function dots(n: number, color = '🔵') {
    return color.repeat(Math.min(50, Math.max(0, n)));
}

export default function LearningAid({ problem, level }: { problem: Problem; level: number }) {
    const [count, setCount] = useState(0);
    const [paint, setPaint] = useState<number[]>([]);
    const m = getProblemMetadata(problem);
    if (!m) return null;
    if (m.type === 'number_comparison') {
        const relation = m.left < m.right ? '<' : m.left > m.right ? '>' : '=';
        return (
            <section className="aid">
                <p>
                    {m.left} □ {m.right}
                </p>
                {['<', '=', '>'].map((sign, i) => (
                    <button
                        key={sign}
                        className="part"
                        aria-pressed={count === i + 1}
                        onClick={() => setCount(i + 1)}
                    >
                        {sign}
                    </button>
                ))}
                {count > 0 && (
                    <p>
                        {['<', '=', '>'][count - 1] === relation
                            ? '✓ Otvorená strana smeruje k väčšiemu číslu.'
                            : 'Skús otočiť otvorenú stranu k väčšiemu číslu.'}
                    </p>
                )}
            </section>
        );
    }
    if (m.type === 'addition' || m.type === 'subtraction') {
        const { left: a, right: b } = m;
        const add = m.type === 'addition';
        if (!hasVisualAid(problem)) return null;
        return (
            <section className="aid">
                {level <= 2 && (
                    <div>
                        {dots(a) || '0'} {add ? '+' : '−'} {dots(b, '🟠') || '0'}
                    </div>
                )}
                {level >= 2 && (
                    <>
                        <p>{add ? 'Pridávaj' : 'Odoberaj'} po jednom.</p>
                        <div className="axis">
                            {Array.from({ length: count + 1 }, (_, i) => (
                                <b key={i}>
                                    {i ? ' → ' : ''}
                                    {a + (add ? i : -i)}
                                </b>
                            ))}
                        </div>
                        <button className="soft" onClick={() => setCount(count === b ? 0 : count + 1)}>
                            {count === b ? 'Od začiatku' : add ? '+ 1' : '− 1'} · {count} z {b}
                        </button>
                    </>
                )}
            </section>
        );
    }
    if (m.type === 'multiplication' && hasVisualAid(problem)) {
        return (
            <section className="aid">
                {Array.from({ length: m.left }, (_, i) => (
                    <div key={i}>{dots(m.right, '🍓') || '0'}</div>
                ))}
                {level >= 3 && <p>{Array(m.left).fill(m.right).join(' + ')} = ?</p>}
            </section>
        );
    }
    if (m.type === 'division' && hasVisualAid(problem)) {
        const limit = m.dividend - (m.dividend % m.divisor);
        return (
            <section className="aid">
                <p>Zostáva {m.dividend - count}</p>
                {Array.from({ length: m.divisor }, (_, i) => (
                    <div key={i}>🧒 {dots(Math.ceil((count - i) / m.divisor), '🍎')}</div>
                ))}
                <button className="soft" onClick={() => setCount(count === limit ? 0 : count + 1)}>
                    {count === limit ? 'Od začiatku' : 'Rozdaj jedno jablko'}
                </button>
            </section>
        );
    }
    if (
        'denominator' in m &&
        'numerator' in m &&
        m.denominator <= 24 &&
        m.numerator <= m.denominator &&
        m.type !== 'decimal_from_fraction'
    ) {
        return (
            <section className="aid">
                <p>
                    {level >= 3
                        ? `Vyfarbi ${m.numerator} z ${m.denominator} častí.`
                        : 'Vyfarbi rovnakú časť ako v zadaní.'}
                </p>
                {Array.from({ length: m.denominator }, (_, i) => (
                    <button
                        key={i}
                        className="part"
                        aria-label={`Časť ${i + 1}`}
                        aria-pressed={paint.includes(i)}
                        onClick={() => setPaint(paint.includes(i) ? paint.filter((n) => n !== i) : [...paint, i])}
                    >
                        {paint.includes(i) ? '✓' : '○'}
                    </button>
                ))}
                <p>
                    {paint.length} / {m.denominator} {paint.length === m.numerator && '✓'}
                </p>
            </section>
        );
    }
    if (m.type === 'word_problem')
        return (
            <section className="aid">
                <p>Čo vieme?</p>
                {problem.expression.split(/(?<=[.!?])\s+/).map((line, i) => (
                    <div key={i}>{line}</div>
                ))}
                {level >= 3 &&
                    getWordProblemSteps(problem).map((step, i) => (
                        <p key={i}>
                            {i + 1}. {step.expression} = ?
                        </p>
                    ))}
            </section>
        );
    return null;
}
