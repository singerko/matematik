import React from 'react';
import type { GuidedCorrection } from '../lib/guidedCorrection';

interface Props {
    guided: GuidedCorrection;
    revealFinal?: boolean;
}

const GuidedCorrectionVisual: React.FC<Props> = ({ guided, revealFinal = false }) => {
    if (!guided.visual) return null;

    const { visual } = guided;
    const isAddition = visual.kind === 'make_ten_addition';
    const start = visual.start % 10;
    const filled = isAddition ? start : 10 + start;
    const changed = guided.solved ? (isAddition ? visual.bridge : -visual.bridge) : 0;
    const values = isAddition
        ? [
            { label: `${visual.start}`, color: '#93c5fd' },
            { label: `+${visual.bridge}`, color: '#facc15' },
            { label: `${visual.targetTen}`, color: '#22c55e' },
            { label: `+${visual.rest}`, color: '#facc15' },
            { label: revealFinal ? `${visual.final}` : '?', color: '#22c55e' },
        ]
        : [
            { label: `${visual.start}`, color: '#93c5fd' },
            { label: `-${visual.bridge}`, color: '#facc15' },
            { label: `${visual.targetTen}`, color: '#22c55e' },
            { label: `-${visual.rest}`, color: '#facc15' },
            { label: revealFinal ? `${visual.final}` : '?', color: '#22c55e' },
        ];

    return (
        <div style={{ marginTop: '0.75rem' }}>
            {(isAddition ? visual.start < 10 : visual.start < 20) && <div className="ten-frame">
                {Array.from({ length: isAddition ? 10 : filled }, (_,i) =>
                    <span key={i} className={i < filled+changed ? (i<filled?'blue':'orange') : ''}>{i < filled+changed ? '●':'○'}</span>)}
            </div>}
            {visual.start < 10 && isAddition && visual.bridge + visual.rest <= 20 && <div className="loose">{'●'.repeat(Math.max(0,visual.bridge + visual.rest - changed))}</div>}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                {values.map((value, index) => (
                    <React.Fragment key={`${value.label}-${index}`}>
                        <div
                            style={{
                                minWidth: '2.6rem',
                                padding: '0.45rem 0.6rem',
                                borderRadius: '0.55rem',
                                background: `${value.color}22`,
                                border: `1px solid ${value.color}66`,
                                color: value.color,
                                fontWeight: 800,
                                textAlign: 'center',
                            }}
                        >
                            {!guided.solved && index===1 ? (isAddition?'+ ?':'− ?') : !guided.solved && index===3 ? '…' : value.label}
                        </div>
                        {index < values.length - 1 && (
                            <div style={{ color: '#64748b', fontWeight: 800 }}>→</div>
                        )}
                    </React.Fragment>
                ))}
            </div>
        </div>
    );
};

export default GuidedCorrectionVisual;
