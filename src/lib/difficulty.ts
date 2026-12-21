import { getProblemMetadata } from './problemMetadata';
import type { Constraints, MathOperation, Problem, SchoolGrade, SchoolTopic } from './types';

export const challengeFactors = [3, 4, 6, 7, 8, 9];

// Addition and subtraction share a fact family: a + b = c, c - a = b.
// The two parts, including the hidden part of a missing-number task, must be substantial.
export function suitableCalculation(grade: SchoolGrade | undefined, op: MathOperation, a: number, b: number) {
    if (!grade || grade === 'grade1') return true;
    if (op === '+' || op === '-') {
        const part = op === '+' ? a : a - b;
        const whole = op === '+' ? a + b : a;
        if (grade === 'grade2') return Math.min(part, b) >= 2 && whole >= 8;
        const min = grade === 'grade3' ? 10 : grade === 'grade4' ? 15 : 20;
        return Math.min(part, b) >= min && whole >= 2 * min + 5 && part % 10 !== 0 && b % 10 !== 0;
    }
    const factor = op === '*' ? a : a / b;
    if (grade === 'grade2') return true; // Explicit multiplication tables include 1.
    if (!Number.isInteger(factor) || Math.min(factor, b) < 2) return false;
    const product = factor * b;
    if (grade === 'grade3') return product >= 8;
    if (grade === 'grade4') return product >= 16 && Math.max(factor, b) >= 5;
    return product >= 24 && [factor, b].every((n) => (n > 10 ? n % 10 !== 0 : challengeFactors.includes(n)));
}

export function suitableProblem(p: Problem, grade: SchoolGrade) {
    if (grade === 'grade1') return true;
    const m = getProblemMetadata(p);
    if (!m) return true;
    const calc = (op: MathOperation, a: number, b: number) => suitableCalculation(grade, op, a, b);
    const fifth = grade === 'grade5';
    switch (m.type) {
        case 'addition':
            return calc('+', m.left, m.right);
        case 'subtraction':
            return calc('-', m.left, m.right);
        case 'multiplication':
            return p.largeMultiplication
                ? p.largeMultiplication.steps.some((step) => step.carryOut > 0) && m.left % 10 !== 0
                : calc('*', m.left, m.right);
        case 'division':
            return calc('/', m.dividend, m.divisor);
        case 'missing_addition':
            return calc('+', m.known, m.total - m.known);
        case 'missing_subtraction':
            return calc('+', m.result, m.variant === 'minuend' ? m.known : p.result);
        case 'missing_multiplication':
            return calc('*', m.known, p.result);
        case 'missing_division':
            return calc('*', m.quotient, m.variant === 'dividend' ? m.known : p.result);
        case 'number_comparison':
            return Math.min(m.left, m.right) >= (grade === 'grade2' ? 5 : 10);
        case 'logical_sequence':
            return !!m.visual || m.pattern.length >= (grade === 'grade2' ? 3 : 4);
        case 'rounding':
            return (
                m.value % 10 !== 0 &&
                m.value >= (fifth ? 1000 : grade === 'grade4' ? 100 : grade === 'grade3' ? 30 : 11)
            );
        case 'geometry_area': {
            const a = m.leftRows * m.leftCols,
                b = m.rightRows * m.rightCols;
            return a !== b && Math.min(a, b) >= (fifth ? 9 : 6) && Math.abs(a - b) <= (fifth ? 5 : 12);
        }
        case 'roman_to_arabic':
        case 'arabic_to_roman':
            return m.roman.length >= 3;
        case 'long_division':
        case 'indian_division': {
            const d = p.longDivision ?? p.indianDivision;
            return !!d && d.quotient >= 11 && d.steps.some((s) => s.remainder > 0) && (!fifth || d.divisor >= 3);
        }
        case 'order_operations':
            return calc('*', m.hasParentheses ? m.a + m.b : m.b, m.c);
        case 'divisibility':
            return m.number >= 36 && m.divisor >= 3;
        case 'multiple_request':
            return calc('*', m.base, m.order);
        case 'divisor_request':
            return m.number >= 28 && (!fifth || !!m.proper);
        case 'fraction_name':
        case 'fraction_numerator':
        case 'fraction_denominator':
            return !fifth;
        case 'fraction_of_quantity':
            return m.whole >= 12 && m.denominator >= 3;
        case 'fraction_of_time':
            return m.denominator >= 4;
        case 'fraction_answer':
            return m.denominator >= 4;
        case 'fraction_compare':
            return m.leftDen !== m.rightDen;
        case 'fraction_equal_parts':
            return m.parts >= 3;
        case 'decimal_arithmetic':
            return m.left % 1 !== 0 && m.right % 1 !== 0;
        case 'decimal_compare':
            return Math.abs(m.leftValue - m.rightValue) < 1;
        case 'decimal_from_fraction':
            return m.numerator > 1;
        case 'decimal_place':
            return m.count > 1;
        case 'cube_plan_count':
        case 'cube_solid_count':
        case 'cube_match':
            return m.grid.flat().filter((n) => n > 0).length >= 4 && m.grid.flat().some((n) => n >= 2);
        case 'coin_payment':
            return m.amount >= 12;
        case 'coin_equation':
            return m.unknownCount >= 2 && m.answer > 1;
        case 'egyptian_decompose':
            return m.denominator >= 5;
        case 'number_line_read':
            return m.labeledIndices.every((i) => Math.abs(i - m.askIndex) >= 2);
        case 'word_problem': {
            if (fifth) return p.steps.length >= 2;
            if (p.steps.length > 1) return true;
            const parts = p.steps[0]?.match(/^(\d+)\s*([+*/:×-])\s*(\d+)/);
            if (!parts) return true;
            const op = parts[2].replace(':', '/').replace('×', '*') as MathOperation;
            const a = Number(parts[1]),
                b = Number(parts[3]);
            // Narrow limits may make a pair of two-digit parts impossible.
            return (
                calc(op, a, b) ||
                ((op === '+' || op === '-') && b >= 2 && Math.min(a, p.result) >= 2 && grade === 'grade2')
            );
        }
        default:
            return true;
    }
}

// Recommendations and bonus questions may originate in an older profile or a fixed exercise bank.
export function practiceTopic(p: Problem): SchoolTopic | undefined {
    const m = getProblemMetadata(p);
    if (!m) return;
    if (p.kind === 'large_multiplication') return 'large_multiplication';
    switch (m.type) {
        case 'missing_addition':
            return 'addition';
        case 'missing_subtraction':
            return 'subtraction';
        case 'missing_multiplication':
            return 'multiplication';
        case 'missing_division':
            return 'division';
        case 'divisor_request':
        case 'multiple_request':
            return 'multiples_divisors';
        case 'unit_conversion_sum':
            return 'unit_conversion';
        case 'arabic_to_roman':
        case 'roman_to_arabic':
            return 'roman_numerals';
        case 'logical_sequence':
            return 'logical_sequences';
        case 'number_line_read':
        case 'egyptian_decompose':
            return 'egyptian_fractions';
        case 'addition':
        case 'subtraction':
        case 'multiplication':
        case 'division':
        case 'order_operations':
        case 'word_problem':
        case 'number_comparison':
        case 'divisibility':
        case 'geometry_area':
        case 'long_division':
        case 'indian_division':
        case 'indian_multiplication':
        case 'unit_conversion':
        case 'rounding':
        case 'money_coins':
            return m.type;
        default:
            if (m.type.startsWith('fraction_')) return 'fractions_intro';
            if (m.type.startsWith('decimal_')) return 'decimals_intro';
            if (m.type.startsWith('cube_')) return 'cube_solids';
            if (m.type.startsWith('coin_')) return 'coin_equations';
    }
}

export function tablePairs(settings: Constraints, division: boolean) {
    const limit = division
        ? settings.maxDivisionResult ?? 10
        : settings.maxMulOperand ?? settings.maxOneNumberInMul;
    const selected = division ? settings.allowedDivisionDivisors : settings.allowedMultiplicationTables;
    const max = division ? settings.maxDivisor : limit;
    const options = selected?.length ? selected : Array.from({ length: Math.min(10, max) }, (_, i) => i + 1);
    const pairs = options.flatMap((table) => {
        if (table > max) return [];
        const pairs: number[][] = [];
        for (let other = 2; other <= Math.min(10, limit); other++) {
            if (!division && table * other > settings.maxMulProduct) continue;
            if (suitableCalculation(settings.schoolGrade, '*', table, other)) pairs.push([table, other]);
        }
        return pairs;
    });
    if (!pairs.length) throw new Error('Zvoľ vyšší limit alebo inú násobilku.');
    return pairs;
}

export function tablePair(settings: Constraints, division: boolean) {
    const pairs = tablePairs(settings, division);
    return pairs[Math.floor(Math.random() * pairs.length)];
}
