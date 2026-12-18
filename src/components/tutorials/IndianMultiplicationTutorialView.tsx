import { buildLattice } from '../../lib/indianMultiplication';
import { INDIAN_MULTIPLICATION_DEMO } from '../../lib/tutorials/buildIndianMultiplicationTutorial';
import type { TutorialIndianMultiplicationState } from '../../lib/types';
import IndianMultiplicationGrid from '../IndianMultiplicationGrid';

const lattice = buildLattice(INDIAN_MULTIPLICATION_DEMO.left, INDIAN_MULTIPLICATION_DEMO.right);

export default function IndianMultiplicationTutorialView({ state }: { state: TutorialIndianMultiplicationState }) {
    const diagonal = state.activeDiagonal === undefined ? undefined : lattice.diagonals[state.activeDiagonal];
    const terms = diagonal?.carryIn ? [...diagonal.terms, diagonal.carryIn] : diagonal?.terms;
    return (
        <div className="lattice-tutorial">
            <IndianMultiplicationGrid lattice={lattice} activeCell={state.activeCell} activeDiagonal={state.activeDiagonal}
                renderField={index => <span className="lattice-field">{index < state.revealedFields ? lattice.digits[index] : ''}</span>} />
            {diagonal && <div className="lattice-tutorial-result">
                {terms?.join(' + ')} = {diagonal.sum} → {diagonal.digit}
                {diagonal.carryOut > 0 && `, prenes ${diagonal.carryOut}`}
            </div>}
            {state.showResult && <div className="lattice-tutorial-result">24 × 23 = <strong>{lattice.result}</strong></div>}
        </div>
    );
}
