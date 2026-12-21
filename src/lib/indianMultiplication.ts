import type { Problem } from './types';

export const INDIAN_MULTIPLICATION_TOPIC = 'indicke nasobenie';
export const DEFAULT_INDIAN_MULTIPLICATION_COUNT = 20;
export const LATTICE_RESULT_FIELD = 8;

const splitDigits = (value: number) => [Math.floor(value / 10), value % 10];
const diagonalFields = [[7], [5, 3, 6], [1, 2, 4], [0]];

export function buildLattice(left: number, right: number) {
    const columns = splitDigits(left);
    const rows = splitDigits(right);
    const products = rows.flatMap(row => columns.map(column => row * column));
    const digits = products.flatMap(splitDigits);
    let carry = 0;
    const diagonals = diagonalFields.map(fields => {
        const terms = fields.map(field => digits[field]);
        const carryIn = carry;
        const sum = terms.reduce((total, term) => total + term, carryIn);
        carry = Math.floor(sum / 10);
        return { fields, terms, carryIn, sum, digit: sum % 10, carryOut: carry };
    });
    const result = Number(diagonals.map(diagonal => diagonal.digit).reverse().join(''));
    const carries = diagonals.filter(diagonal => diagonal.carryOut > 0);
    // Up to 1000 there are no pairs with two carries. A three-term carry
    // or a carry into the thousands makes the hardest available exercises.
    const difficulty = carries.length === 0 ? 0
        : carries.length > 1 || diagonals[2].carryOut > 0
            || carries.some(diagonal => diagonal.terms.every(term => term > 0)) ? 2 : 1;
    return { columns, rows, products, digits, diagonals, result, difficulty };
}

export function createLatticeProblem(left: number, right: number): Problem {
    const lattice = buildLattice(left, right);
    return {
        id: `lattice-${left}-${right}`,
        kind: 'indian_multiplication',
        expression: `${left} * ${right}`,
        result: lattice.result,
        metadata: { type: 'indian_multiplication', left, right },
        steps: lattice.diagonals.map((diagonal, index) => {
            const place = ['Jednotky', 'Desiatky', 'Stovky', 'Tisícky'][index];
            const terms = diagonal.carryIn ? [...diagonal.terms, diagonal.carryIn] : diagonal.terms;
            const carry = diagonal.carryOut ? `, prenes ${diagonal.carryOut}` : '';
            return `${place}: ${terms.join(' + ')} = ${diagonal.sum} → zapíš ${diagonal.digit}${carry}.`;
        }),
    };
}

type FactorPair = { left: number; right: number; difficulty: number };

const factorPairs: FactorPair[] = [];
for (let left = 10; left <= 99; left++) {
    for (let right = left; right <= 99 && left * right <= 1000; right++) {
        factorPairs.push({ left, right, difficulty: buildLattice(left, right).difficulty });
    }
}

export function generateLatticeProblem(): Problem {
    const { left, right } = factorPairs[Math.floor(Math.random() * factorPairs.length)];
    return Math.random() < 0.5 ? createLatticeProblem(left, right) : createLatticeProblem(right, left);
}

export const latticePairKey = (left: number, right: number) =>
    `${Math.min(left, right)} * ${Math.max(left, right)}`;

function shuffled<T>(items: T[]) {
    const values = [...items];
    for (let index = values.length - 1; index > 0; index--) {
        const other = Math.floor(Math.random() * (index + 1));
        [values[index], values[other]] = [values[other], values[index]];
    }
    return values;
}

export function generateLatticeProblems(count = DEFAULT_INDIAN_MULTIPLICATION_COUNT, excluded = new Set<string>(), challenge = false): Problem[] {
    const available = factorPairs.filter(({ left, right }) => !excluded.has(latticePairKey(left, right)));
    const size = Math.max(0, Math.min(available.length, Math.trunc(count)));
    const pools = [0, 1, 2].map(level => shuffled(available.filter(pair => pair.difficulty === level)));
    const selected = challenge ? [...pools].reverse().flat().slice(0, size) : pools.flatMap((pool, level) =>
        pool.splice(0, Math.floor((level + 1) * size / 3) - Math.floor(level * size / 3)));
    selected.push(...shuffled(pools.flat()).slice(0, size - selected.length));
    return selected.sort((a, b) => a.difficulty - b.difficulty).map(({ left, right }) =>
        Math.random() < 0.5 ? createLatticeProblem(left, right) : createLatticeProblem(right, left));
}

export function orderLatticeProblems(problems: Problem[]): Problem[] {
    return problems.map(problem => {
        const metadata = problem.metadata;
        const difficulty = metadata?.type === 'indian_multiplication' ? buildLattice(metadata.left, metadata.right).difficulty : 0;
        return { problem, difficulty };
    }).sort((a, b) => a.difficulty - b.difficulty).map(({ problem }) => problem);
}

export function checkLattice(lattice: ReturnType<typeof buildLattice>, fields: string[]) {
    return [
        ...lattice.digits.map((digit, index) => fields[index] === String(digit)
            || (digit === 0 && index % 2 === 0 && fields[index] === '')),
        /^\d+$/.test(fields[LATTICE_RESULT_FIELD]) && Number(fields[LATTICE_RESULT_FIELD]) === lattice.result,
    ];
}

export function editLatticeField(fields: string[], active: number, key: string) {
    const values = [...fields];
    if (/^\d$/.test(key)) {
        values[active] = active === LATTICE_RESULT_FIELD ? (values[active] + key).slice(0, 4) : key;
        return { values, active: Math.min(active + 1, LATTICE_RESULT_FIELD) };
    }
    const field = key === 'Backspace' && !values[active] ? Math.max(0, active - 1) : active;
    values[field] = key === 'Backspace' ? values[field].slice(0, -1) : '';
    return { values, active: field };
}

const localizedDigitKeys = '+ľščťžýáíé';
const czechDigitKeys = '+ěščřžýáíé';

export function latticeKeyboardDigit(key: string, code: string): string | undefined {
    if (/^\d$/.test(key)) return key;
    if (/^Numpad[0-9]$/.test(code) && key === 'Unidentified') return code.at(-1);
    if (!/^Digit[0-9]$/.test(code)) return undefined;
    const digit = code.at(-1)!;
    const index = (Number(digit) + 9) % 10;
    if ([localizedDigitKeys[index], czechDigitKeys[index]].includes(key)) return digit;
    return undefined;
}
