import type { ReactNode } from 'react';
import { buildLattice } from '../lib/indianMultiplication';
import './IndianMultiplication.css';

interface Props {
    lattice: ReturnType<typeof buildLattice>;
    renderField: (index: number) => ReactNode;
    activeCell?: number;
    activeDiagonal?: number;
}

export default function IndianMultiplicationGrid({ lattice, renderField, activeCell, activeDiagonal }: Props) {
    const highlighted = activeDiagonal === undefined ? [] : lattice.diagonals[activeDiagonal].fields;
    return (
        <div className="lattice-grid">
            {lattice.columns.map((digit, index) => (
                <strong key={index} className={activeCell !== undefined && activeCell % 2 === index ? 'lattice-highlight-factor' : ''}>
                    {digit}
                </strong>
            ))}
            <span />
            {lattice.rows.map((digit, row) => (
                <div className="lattice-row" key={row}>
                    {lattice.columns.map((_, column) => {
                        const cell = row * 2 + column;
                        const tens = cell * 2;
                        return (
                            <div className={`lattice-cell ${activeCell === cell ? 'lattice-highlight-cell' : ''}`} key={column}>
                                {highlighted.includes(tens) && <span className="lattice-band lattice-band-tens" />}
                                {highlighted.includes(tens + 1) && <span className="lattice-band lattice-band-ones" />}
                                <div className="lattice-field-position lattice-tens">{renderField(tens)}</div>
                                <div className="lattice-field-position lattice-ones">{renderField(tens + 1)}</div>
                            </div>
                        );
                    })}
                    <strong className={activeCell !== undefined && Math.floor(activeCell / 2) === row ? 'lattice-highlight-factor' : ''}>
                        {digit}
                    </strong>
                </div>
            ))}
        </div>
    );
}
