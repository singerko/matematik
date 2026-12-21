import { suitableCalculation, suitableProblem, tablePair, tablePairs, practiceTopic } from './difficulty';
import { buildLattice, generateLatticeProblem, generateLatticeProblems } from './indianMultiplication';
import { type Constraints, type FractionQuantityContext, type Problem, type MathOperation, type ProblemMetadata, type SchoolTopic, type UnitConversionCategory, type VisualSequenceFrame, type VisualSequenceOption, type WordProblemBaseTopic } from './types';
import { arabicToRoman } from './romanNumerals';
import { getMultiplicationTableFromTopic, isMultiplicationTableTopic } from './schoolRules';

// Helper to get random int between min and max (inclusive)
const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

// Helper to get random int, biased towards max
const randomIntBiased = (min: number, max: number) => {
    // Square root distribution favors higher numbers
    // 75% of values will be in upper half
    return Math.floor(min + (max - min) * Math.sqrt(Math.random()));
};

// Helper to pick random item from array
const randomChoice = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const uniqueId = () => Date.now().toString(36) + Math.random().toString(36).substring(2);

const resolveMissingMode = (settings: Constraints): 'off' | 'only' | 'mixed' => {
    if (settings.missingOperandMode) return settings.missingOperandMode;
    return settings.missingOperand ? 'mixed' : 'off';
};

const shouldGenerateMissingOperand = (settings: Constraints) => {
    const mode = resolveMissingMode(settings);
    if (mode === 'only') return true;
    if (mode === 'mixed') return Math.random() < 0.5;
    return false;
};

// Pick a difficulty band only for train orders. Keep the normal topic generator,
// including its parental limits and rules for avoiding repeated facts.
function lessonTask(settings: Constraints, draw: () => Problem): Problem {
    if (!settings.expressLevel) return draw();
    const pool = Array.from({ length: 7 }, draw);
    const score = (p: Problem) => {
        const m = p.metadata;
        if (m?.type === 'addition' || m?.type === 'subtraction') {
            const carry = m.type === 'addition' ? m.left % 10 + m.right % 10 >= 10 : m.left % 10 < m.right % 10;
            return Math.max(p.result, m.left) + Math.min(m.left, m.right) + (carry ? 10 : 0);
        }
        return challengeScore(p);
    };
    return pool.sort((a,b) => score(a) - score(b))[(settings.expressLevel - 1) * 2];
}

export const generateProblem = (settings: Constraints): Problem =>
    lessonTask(settings, () => drawProblem(settings));

const drawProblem = (settings: Constraints): Problem => {
    if (settings.schoolTopics?.length) {
        return generateSchoolTopicProblem(settings);
    }

    if (settings.exactOperationCount === 1 && settings.maxNumbers === 2) {
        return generateSingleOperationProblem(settings);
    }

    let attempts = 0;
    const MAX_ATTEMPTS = 50;

    while (attempts < MAX_ATTEMPTS) {
        attempts++;
        try {
            // Build a tree.
            const root = buildTree(settings, settings.maxNumbers);
            const expr = treeToString(root);
            // Final verification (just in case)
            const result = evaluateExpressionSimple(expr);

            if (!settings.allowNegativeResult && result < 0) continue;
            if (settings.maxSumResult && result > settings.maxSumResult) continue; // Basic check, though construction should handle it

            // If missingOperand is enabled, we mix it up (e.g. 50% chance)
            // User request: "bude ponukat oba druhy prikladov"
            if (shouldGenerateMissingOperand(settings)) {
                // Find all leaves
                const leaves: Node[] = [];
                collectLeaves(root, leaves);

                if (leaves.length > 0) {
                    const targetLeaf = randomChoice(leaves);
                    const newExpr = treeToString(root, targetLeaf);
                    // For UI, we want "3 + ? = 5" format? 
                    // Or just "3 + ?" and the user inputs the result?
                    // The user request said: "napriklad 1 + ? = 2".
                    // The current UI displays "Problem: [Expression]". User types input.
                    // If I set expression to "1 + ? = 2", the user sees "1 + ? = 2". And types what?
                    // Ah, the game loop expects "result".
                    // If the problem is "1 + ? = 2", the user should type the missing number.

                    // Current UI asks: "Calculate: [Expression] = [InputBox]"
                    // If I change expression to "1 + ? = 5", then the UI shows "1 + ? = 5 = [InputBox]". That's confusing.
                    // The user wants "dopocitat clen". "1 + ? = 2".
                    // Ideally the UI formats it.
                    // But if I return expression "1 + ? = 2", and result is the missing number.
                    // The UI might show "1 + ? = 2 = ?"

                    // Let's assume for now I just return "1 + ?" and the UI adds "= ?".
                    // Or I return "1 + ? = 5" and the UI is robust enough? 
                    // The user said: "vypocet clenu ... napriklad 1 + ? = 2".
                    // If I act as if the expression is "1 + ?", the UI likely shows "1 + ?". 
                    // The user knows to solve for ?.
                    // BUT, providing the *result* of the full equation is crucial for context.
                    // "1 + ?" is ambiguous without "= 2".
                    // So the expression MUST be "1 + ? = [OriginalResult]".

                    const originalResult = evaluateExpressionSimple(treeToString(root));
                    return {
                        id: uniqueId(),
                        expression: `${newExpr} = ${originalResult}`,
                        result: targetLeaf.value!, // The hidden number is the new answer
                        steps: []
                    };
                }
            }

            // Basic string formatting
            return {
                id: uniqueId(),
                expression: expr,
                result: result,
                steps: [] // We will populate steps during evaluation relative to user input or just verify
            };

        } catch {
            // Retry if generation failed (e.g. constraints couldn't be met)
            continue;
        }
    }
    throw new Error("Could not generate a valid problem with current settings.");
};

const createProblem = (expression: string, result: number, metadata?: ProblemMetadata): Problem => ({
    id: uniqueId(),
    kind: 'standard',
    expression,
    result,
    steps: [],
    metadata,
});

const generateLargeMultiplicationProblem = (settings: Constraints): Problem => {
    const tables = settings.allowedMultiplicationTables?.filter(table => table >= 2 && table <= 9);
    const multiplier = randomChoice(tables?.length ? tables : [2, 3, 4, 5, 6, 7, 8, 9]);
    const multiplicand = randomInt(100, Math.max(100, Math.min(settings.maxSumResult ?? 999, 999)));
    const product = multiplicand * multiplier;
    const digits = multiplicand.toString().split('').reverse().map(Number);
    let carry = 0;
    const steps = digits.map((digit, position) => {
        const carryIn = carry;
        const partialProduct = digit * multiplier + carryIn;
        const resultDigit = partialProduct % 10;
        const carryOut = Math.floor(partialProduct / 10);
        carry = carryOut;
        return {
            position,
            digit,
            carryIn,
            partialProduct,
            resultDigit,
            carryOut,
        };
    });

    return {
        id: uniqueId(),
        kind: 'large_multiplication',
        expression: `${multiplicand} * ${multiplier}`,
        result: product,
        steps: [],
        largeMultiplication: {
            multiplicand,
            multiplier,
            product,
            steps,
        },
        metadata: { type: 'multiplication', left: multiplicand, right: multiplier },
    };
};

const generateLargeDivisionProblem = (settings: Constraints): Problem => {
    return generateLongDivisionProblem({
        ...settings,
        maxLongDividend: Math.max(100, Math.min(settings.maxLongDividend ?? settings.maxSumResult ?? 999, 999)),
        maxLongDivisor: 9,
        allowLongDivisionRemainder: true,
    });
};

const generateBiasedIndianDividend = (maxDividend: number) => {
    const maxText = maxDividend.toString();
    const maxDigits = maxText.length;
    const preferredDigits = /^10+$/.test(maxText) ? maxDigits - 1 : maxDigits;
    const fallbackDigits = Math.max(2, preferredDigits - 1);
    const targetDigits = preferredDigits > 2 && Math.random() < 0.85 ? preferredDigits : fallbackDigits;
    const min = Math.pow(10, targetDigits - 1);
    const maxForDigits = Math.min(maxDividend, Math.pow(10, targetDigits) - 1);
    return randomInt(min, maxForDigits);
};

const generateLongDivisionProblem = (settings: Constraints): Problem => {
    const maxDividend = Math.max(10, settings.maxLongDividend ?? (settings.schoolGrade==='grade5'?9999:100));
    const maxDivisor = Math.max(2, settings.maxLongDivisor ?? 9);
    const allowFinalRemainder = settings.allowLongDivisionRemainder ?? false;
    const divisorOptions = settings.allowedDivisionDivisors?.filter(divisor => divisor >= 2 && divisor <= maxDivisor);

    for (let attempt = 0; attempt < 200; attempt++) {
        const divisor = randomChoice(divisorOptions?.length ? divisorOptions : Array.from({ length: maxDivisor - 1 }, (_, index) => index + 2));
        const dividend = generateBiasedIndianDividend(maxDividend);
        const digits = dividend.toString().split('').map(Number);

        if (digits[0] < divisor) continue;

        let carry = 0;
        let quotientText = '';
        const steps = [];

        for (const digit of digits) {
            const partialDividend = carry * 10 + digit;
            const quotientDigit = Math.floor(partialDividend / divisor);
            const remainder = partialDividend % divisor;
            steps.push({ partialDividend, quotientDigit, remainder });
            quotientText += quotientDigit.toString();
            carry = remainder;
        }

        const quotient = parseInt(quotientText, 10);
        if (!allowFinalRemainder && carry !== 0) continue;

        return {
            id: uniqueId(),
            kind: 'long_division',
            expression: `${dividend} / ${divisor}`,
            result: quotient,
            finalRemainder: carry,
            steps: [],
            longDivision: {
                dividend,
                divisor,
                quotient,
                remainder: carry,
                allowFinalRemainder,
                steps,
            },
            metadata: { type: 'long_division' },
        };
    }

    throw new Error("Could not generate long division problem.");
};

const generateIndianDivisionProblem = (settings: Constraints): Problem => {
    const maxDividend = Math.max(10, settings.maxIndianDividend ?? 100);
    const maxDivisor = Math.max(2, settings.maxIndianDivisor ?? 9);
    const allowFinalRemainder = settings.allowIndianDivisionRemainder ?? false;

    for (let attempt = 0; attempt < 200; attempt++) {
        const divisor = randomInt(2, maxDivisor);
        const dividend = generateBiasedIndianDividend(maxDividend);
        const digits = dividend.toString().split('').map(Number);

        if (digits[0] < divisor) continue;

        let carry = 0;
        let quotientText = '';
        const steps = [];

        for (const digit of digits) {
            const partialDividend = carry * 10 + digit;
            const quotientDigit = Math.floor(partialDividend / divisor);
            const remainder = partialDividend % divisor;
            steps.push({ partialDividend, quotientDigit, remainder });
            quotientText += quotientDigit.toString();
            carry = remainder;
        }

        const quotient = parseInt(quotientText, 10);
        if (!allowFinalRemainder && carry !== 0) continue;

        return {
            id: uniqueId(),
            kind: 'indian_division',
            expression: `${dividend} / ${divisor}`,
            result: quotient,
            finalRemainder: carry,
            steps: [],
            indianDivision: {
                dividend,
                divisor,
                quotient,
                remainder: carry,
                allowFinalRemainder,
                steps,
            },
            metadata: { type: 'indian_division' },
        };
    }

    throw new Error("Could not generate Indian division problem.");
};

const generateNumberComparisonProblem = (settings: Constraints): Problem => {
    const maxValue = Math.max(10, settings.maxSumResult ?? 100);
    let a = randomInt(1, maxValue);
    let b = randomInt(1, maxValue);
    while (b === a) b = randomInt(1, maxValue);

    const variant: 'larger' | 'smaller' = Math.random() < 0.5 ? 'larger' : 'smaller';
    const result = variant === 'larger' ? (a > b ? 1 : 0) : (a < b ? 1 : 0);
    const stepRel = a > b ? '>' : '<';
    const expression = variant === 'larger'
        ? `Ktoré číslo je väčšie: ${a} alebo ${b}? 1=prvý, 0=druhý`
        : `Ktoré číslo je menšie: ${a} alebo ${b}? 1=prvý, 0=druhý`;

    return {
        id: uniqueId(),
        kind: 'standard',
        expression,
        result,
        steps: [
            `${a} ${stepRel} ${b}`,
            variant === 'larger'
                ? `Väčšie je ${Math.max(a, b)}.`
                : `Menšie je ${Math.min(a, b)}.`,
            `Správna odpoveď je ${result}.`,
        ],
        metadata: { type: 'number_comparison', variant, left: a, right: b },
    };
};

const generateRoundingProblem = (settings: Constraints): Problem => {
    const maxValue = settings.schoolGrade==='grade5' ? 9999 : Math.max(20, settings.maxSumResult ?? 100);
    const useHundreds = maxValue >= 200 && Math.random() < 0.5;
    const place = settings.schoolGrade==='grade5' ? (useHundreds?1000:100) : useHundreds ? 100 : 10;
    const placeLabel = place===1000 ? 'tisícky' : place===100 ? 'stovky' : 'desiatky';
    const min = settings.schoolGrade==='grade5' ? 1001 : place === 100 ? 100 : 11;
    let value = randomInt(min, maxValue);

    for (let attempt = 0; attempt < 100 && value % place === 0; attempt++) {
        value = randomInt(min, maxValue);
    }

    if (value % place === 0) {
        value = Math.max(min, value - 1);
    }

    const lower = Math.floor(value / place) * place;
    const upper = lower + place;
    const rounded = (value - lower) >= place / 2 ? upper : lower;

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Zaokrúhli ${value} na ${placeLabel}`,
        result: rounded,
        steps: [
            `Najbližšie ${placeLabel}: ${lower} a ${upper}.`,
            `Číslo ${value} je bližšie k ${rounded}.`,
        ],
        metadata: { type: 'rounding', value, place },
    };
};

const UNIT_CONVERSIONS: ReadonlyArray<{
    from: 'm' | 'km' | 'h' | 'eur' | 'cm' | 'dm' | 'min' | 'kg' | 'g' | 'l' | 'dl' | 'ml';
    to: 'cm' | 'dm' | 'm' | 'min' | 'cent' | 'h' | 'km' | 'g' | 'kg' | 'dl' | 'ml' | 'l';
    factor: number;
    operation: 'multiply' | 'divide';
    fromLabel: string;
    toLabel: string;
    category: UnitConversionCategory | 'time';
}> = [
    { from: 'm', to: 'cm', factor: 100, operation: 'multiply', fromLabel: 'm', toLabel: 'cm', category: 'length' },
    { from: 'm', to: 'dm', factor: 10, operation: 'multiply', fromLabel: 'm', toLabel: 'dm', category: 'length' },
    { from: 'dm', to: 'cm', factor: 10, operation: 'multiply', fromLabel: 'dm', toLabel: 'cm', category: 'length' },
    { from: 'km', to: 'm', factor: 1000, operation: 'multiply', fromLabel: 'km', toLabel: 'm', category: 'length' },
    { from: 'kg', to: 'g', factor: 1000, operation: 'multiply', fromLabel: 'kg', toLabel: 'g', category: 'weight' },
    { from: 'l', to: 'ml', factor: 1000, operation: 'multiply', fromLabel: 'l', toLabel: 'ml', category: 'volume' },
    { from: 'l', to: 'dl', factor: 10, operation: 'multiply', fromLabel: 'l', toLabel: 'dl', category: 'volume' },
    { from: 'dl', to: 'ml', factor: 100, operation: 'multiply', fromLabel: 'dl', toLabel: 'ml', category: 'volume' },
    { from: 'h', to: 'min', factor: 60, operation: 'multiply', fromLabel: 'h', toLabel: 'min', category: 'time' },
    { from: 'eur', to: 'cent', factor: 100, operation: 'multiply', fromLabel: 'eur', toLabel: 'centov', category: 'money' },
    { from: 'cm', to: 'm', factor: 100, operation: 'divide', fromLabel: 'cm', toLabel: 'm', category: 'length' },
    { from: 'dm', to: 'm', factor: 10, operation: 'divide', fromLabel: 'dm', toLabel: 'm', category: 'length' },
    { from: 'cm', to: 'dm', factor: 10, operation: 'divide', fromLabel: 'cm', toLabel: 'dm', category: 'length' },
    { from: 'm', to: 'km', factor: 1000, operation: 'divide', fromLabel: 'm', toLabel: 'km', category: 'length' },
    { from: 'g', to: 'kg', factor: 1000, operation: 'divide', fromLabel: 'g', toLabel: 'kg', category: 'weight' },
    { from: 'ml', to: 'l', factor: 1000, operation: 'divide', fromLabel: 'ml', toLabel: 'l', category: 'volume' },
    { from: 'dl', to: 'l', factor: 10, operation: 'divide', fromLabel: 'dl', toLabel: 'l', category: 'volume' },
    { from: 'ml', to: 'dl', factor: 100, operation: 'divide', fromLabel: 'ml', toLabel: 'dl', category: 'volume' },
    { from: 'min', to: 'h', factor: 60, operation: 'divide', fromLabel: 'min', toLabel: 'h', category: 'time' },
];

const COMPOSITE_UNIT_CONVERSIONS: ReadonlyArray<{
    category: UnitConversionCategory;
    to: 'cm' | 'g' | 'ml';
    terms: ReadonlyArray<{ unit: 'm' | 'dm' | 'cm' | 'kg' | 'g' | 'l' | 'dl' | 'ml'; factor: number; min: number; max: number }>;
}> = [
    {
        category: 'length',
        to: 'cm',
        terms: [
            { unit: 'm', factor: 100, min: 1, max: 5 },
            { unit: 'dm', factor: 10, min: 2, max: 30 },
            { unit: 'cm', factor: 1, min: 15, max: 250 },
        ],
    },
    {
        category: 'weight',
        to: 'g',
        terms: [
            { unit: 'kg', factor: 1000, min: 1, max: 5 },
            { unit: 'g', factor: 1, min: 100, max: 900 },
        ],
    },
    {
        category: 'volume',
        to: 'ml',
        terms: [
            { unit: 'l', factor: 1000, min: 1, max: 5 },
            { unit: 'dl', factor: 100, min: 2, max: 20 },
            { unit: 'ml', factor: 1, min: 50, max: 900 },
        ],
    },
];

const getEnabledUnitConversionCategories = (settings: Constraints): UnitConversionCategory[] =>
    settings.unitConversionCategories?.length
        ? settings.unitConversionCategories
        : ['length', 'weight', 'money', 'volume'];

const generateCompositeUnitConversionProblem = (settings: Constraints): Problem => {
    const enabledCategories = getEnabledUnitConversionCategories(settings);
    const conversions = COMPOSITE_UNIT_CONVERSIONS.filter(conversion => enabledCategories.includes(conversion.category));
    const conversion = randomChoice(conversions.length ? [...conversions] : [...COMPOSITE_UNIT_CONVERSIONS]);
    const selectedTerms = conversion.terms
        .map(term => ({ ...term, value: randomInt(term.min, term.max) }))
        .filter(() => Math.random() < 0.85);
    const terms = selectedTerms.length >= 2
        ? selectedTerms
        : conversion.terms.slice(0, 2).map(term => ({ ...term, value: randomInt(term.min, term.max) }));
    const converted = terms.map(term => ({
        value: term.value,
        unit: term.unit,
        converted: term.value * term.factor,
    }));
    const result = converted.reduce((sum, term) => sum + term.converted, 0);

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `${converted.map(term => `${term.value} ${term.unit}`).join(' + ')} = ? ${conversion.to}`,
        result,
        steps: [
            ...converted.map(term => `${term.value} ${term.unit} = ${term.converted} ${conversion.to}`),
            `${converted.map(term => term.converted).join(' + ')} = ${result}`,
        ],
        metadata: {
            type: 'unit_conversion_sum',
            terms: converted.map(term => ({ value: term.value, unit: term.unit })),
            to: conversion.to,
            result,
        },
    };
};

const generateUnitConversionProblem = (settings: Constraints): Problem => {
    const enabledCategories = getEnabledUnitConversionCategories(settings);
    const compositeConversions = COMPOSITE_UNIT_CONVERSIONS.filter(conversion => enabledCategories.includes(conversion.category));
    const compositeRate = settings.schoolGrade === 'grade5' ? 1 : settings.schoolGrade === 'grade4' ? 0.7 : 0.35;
    if (compositeConversions.length > 0 && Math.random() < compositeRate) {
        return generateCompositeUnitConversionProblem(settings);
    }

    const conversions = UNIT_CONVERSIONS.filter(conversion =>
        conversion.category !== 'time' && enabledCategories.includes(conversion.category)
    );
    const conv = randomChoice(conversions.length ? [...conversions] : [...UNIT_CONVERSIONS]);
    const factor = conv.factor;

    if (conv.operation === 'multiply') {
        const value = settings.schoolGrade==='grade5' ? randomInt(12,99) : randomInt(2, factor === 1000 ? 9 : 12);
        const result = value * factor;
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `${value} ${conv.fromLabel} = ? ${conv.toLabel}`,
            result,
            steps: [
                `1 ${conv.fromLabel} = ${factor} ${conv.toLabel}`,
                `${value} × ${factor} = ${result}`,
            ],
            metadata: { type: 'unit_conversion', from: conv.from, to: conv.to, value, result },
        };
    }

    const baseValue = randomInt(2, 9);
    const value = baseValue * factor;
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `${value} ${conv.fromLabel} = ? ${conv.toLabel}`,
        result: baseValue,
        steps: [
            `${factor} ${conv.fromLabel} = 1 ${conv.toLabel}`,
            `${value} : ${factor} = ${baseValue}`,
        ],
        metadata: { type: 'unit_conversion', from: conv.from, to: conv.to, value, result: baseValue },
    };
};

const generateGeometryAreaProblem = (): Problem => {
    const leftRows = randomInt(2, 5);
    const leftCols = randomInt(2, 5);
    const rightRows = randomInt(2, 5);
    const rightCols = randomInt(2, 5);

    const leftArea = leftRows * leftCols;
    const rightArea = rightRows * rightCols;

    // Avoid equality too often to keep it a "larger" question
    if (leftArea === rightArea && Math.random() < 0.8) {
        return generateGeometryAreaProblem();
    }

    const result = leftArea > rightArea ? 1 : 0;

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Ktorý obdĺžnik má väčšiu plochu? 1=Prvý (${leftRows}x${leftCols}), 0=Druhý (${rightRows}x${rightCols})`,
        result,
        steps: [
            `Prvý obdĺžnik: ${leftRows} × ${leftCols} = ${leftArea} kociek`,
            `Druhý obdĺžnik: ${rightRows} × ${rightCols} = ${rightArea} kociek`,
            leftArea > rightArea ? `${leftArea} > ${rightArea}` : leftArea < rightArea ? `${rightArea} > ${leftArea}` : 'Rovnaké',
        ],
        metadata: { type: 'geometry_area', leftRows, leftCols, rightRows, rightCols },
    };
};

const generateRomanNumeralProblem = (settings: Constraints): Problem => {
    const maxValue = Math.min(100, Math.max(20, settings.maxSumResult ?? 100));
    const value = randomInt(1, maxValue);
    const roman = arabicToRoman(value);

    if (Math.random() < 0.5) {
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `Rímske číslo ${roman} zapíš arabsky`,
            result: value,
            steps: [`${roman} = ${value}`],
            metadata: { type: 'roman_to_arabic', roman, value },
        };
    }

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Arabské číslo ${value} zapíš rímsky`,
        result: value,
        steps: [`${value} = ${roman}`],
        metadata: { type: 'arabic_to_roman', value, roman },
    };
};

const generateMoneyCoinsProblem = (settings: Constraints): Problem => {
    const max = Math.min(20, settings.maxSumResult || 20);
    const coins: number[] = [];
    let currentSum = 0;
    
    // Fill with 1 and 2 euro coins
    while (currentSum < max - 1) {
        const c = Math.random() > 0.6 ? 2 : 1;
        if (currentSum + c > max) {
            coins.push(1);
            currentSum += 1;
        } else {
            coins.push(c);
            currentSum += c;
        }
        if (coins.length >= 8) break; // Keep it visual
    }
    
    if (currentSum < max && Math.random() > 0.4) {
        const remaining = max - currentSum;
        const next = Math.random() > 0.5 ? 2 : 1;
        if (next <= remaining) {
             coins.push(next);
             currentSum += next;
        }
    }

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Koľko eur je na obrázku?`,
        result: currentSum,
        steps: coins.map(c => `${c}€`).concat([`Spolu: ${currentSum}€`]),
        metadata: { type: 'money_coins', coins },
    };
};

const generateLogicalSequenceProblem = (settings:Constraints): Problem => {
    const symbols = ['🔴', '🔵', '🟢', '🟡', '🟠', '🟣', '🟥', '🟦', '🟩', '🟨', '🟧', '🟪', '⭐', '💎', '🍀'];
    
    // Pick 2 or 3 distinct symbols
    const s1 = randomChoice(symbols);
    const s2 = randomChoice(symbols.filter(s => s !== s1));
    const s3 = randomChoice(symbols.filter(s => s !== s1 && s !== s2));

    const patterns = [
        [s1, s2], // ABAB
        [s1, s1, s2], // AABAAB
        [s1, s2, s2], // ABBABB
        [s1, s2, s3], // ABCABC
    ];

    if(settings.schoolGrade==='grade3' || settings.schoolGrade==='grade4') {
        patterns.push([s1,s2,s2,s3],[s1,s2,s3,s2],[s1,s1,s2,s3,s2]);
    }
    const pattern = randomChoice(patterns);
    const fullSequence: string[] = [];
    const iterations = 3;
    for (let i = 0; i < iterations; i++) {
        fullSequence.push(...pattern);
    }

    const sequenceToShow = fullSequence.slice(0, -1);
    const targetValue = fullSequence[fullSequence.length - 1];

    // Options: target + some randoms
    const options = [targetValue, ...symbols.filter(s => !pattern.includes(s)).slice(0, 3)].sort(() => Math.random() - 0.5);

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Doplň chýbajúci tvar: ${sequenceToShow.join(' ')} ... ?`,
        result: 0, // Not used when using directAnswer
        steps: [`Vzor je: ${pattern.join(' ')}`, `Nasleduje: ${targetValue}`],
        metadata: { type: 'logical_sequence', pattern, fullSequence, options },
    };
};

const generateVisualLogicalSequenceProblem = (): Problem => {
    const frames: VisualSequenceFrame[] = [
        { grid: 'x', redLine: 'right', dot: 'bottomCenter' },
        { grid: 'quadrants', redLine: 'diagDown', dot: 'bottomLeft' },
        { grid: 'x', redLine: 'down', dot: 'centerLeft' },
        { grid: 'quadrants', redLine: 'diagUp', dot: 'topLeft' },
    ];

    const options: VisualSequenceOption[] = [
        { label: 'A', frame: { grid: 'quadrants', redLine: 'diagUp', dot: 'topRight' } },
        { label: 'B', frame: { grid: 'quadrants', redLine: 'diagDown', dot: 'topRight' } },
        { label: 'C', frame: { grid: 'x', redLine: 'right', dot: 'topCenter' } },
        { label: 'D', frame: { grid: 'x', redLine: 'left', dot: 'topCenter' } },
    ];
    const correct = 'C';

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: 'Ktorý obrázok by mohol v postupnosti nasledovať?',
        result: 0,
        steps: [
            'Typ mriežky sa strieda: uhlopriečky, štvorce, uhlopriečky, štvorce.',
            'Červená čiara sa posúva po stranách/smeroch a zelená bodka sa posúva ďalej.',
            `Nasleduje možnosť ${correct}.`,
        ],
        metadata: {
            type: 'logical_sequence',
            pattern: ['obrázková postupnosť'],
            fullSequence: [...frames.map((_, index) => `obrázok ${index + 1}`), correct],
            options: options.map(option => option.label),
            visual: { frames, options },
        },
    };
};

const availableSchoolTopics = (settings: Constraints) => {
    const topics = settings.schoolTopics?.filter(topic => {
        if (topic === 'addition') return settings.allowedOperations.includes('+');
        if (topic === 'subtraction') return settings.allowedOperations.includes('-');
        if (topic === 'multiplication') return settings.allowedOperations.includes('*');
        if (isMultiplicationTableTopic(topic)) return settings.allowedOperations.includes('*');
        if (topic === 'division') return settings.allowedOperations.includes('/');
        if (topic === 'large_multiplication') return true;
        if (topic === 'large_division') return true;
        if (topic === 'indian_multiplication') return settings.schoolGrade === 'grade3';
        if (topic === 'indian_division') return true;
        if (topic === 'long_division') return true;
        if (topic === 'word_problem') return true;
        if (topic === 'order_operations') return true;
        if (topic === 'divisibility') return true;
        if (topic === 'multiples_divisors') return true;
        if (topic === 'fractions_intro') return true;
        if (topic === 'decimals_intro') return true;
        if (topic === 'cube_solids') return true;
        if (topic === 'coin_equations') return true;
        if (topic === 'egyptian_fractions') return true;
        if (topic === 'number_comparison') return true;
        if (topic === 'rounding') return true;
        if (topic === 'unit_conversion') return true;
        if (topic === 'geometry_area') return true;
        if (topic === 'roman_numerals') return true;
        if (topic === 'money_coins') return true;
        if (topic === 'logical_sequences') return true;
        return false;
    }) ?? [];

    if (topics.length === 0) {
        throw new Error("No school topics configured.");
    }

    return topics;
};

const generateSchoolTopicProblem = (settings: Constraints): Problem =>
    generateForTopic(settings, randomChoice(availableSchoolTopics(settings)));

// Draw each topic once per random round. Prepare all grids together to avoid reversed duplicates.
export const generateMixedSchoolSeries = (settings: Constraints, count: number): Problem[] => {
    const topics = availableSchoolTopics(settings);
    const order: SchoolTopic[] = [];
    while (order.length < count) {
        const remaining = [...topics];
        while (remaining.length && order.length < count) {
            const index = randomInt(0, remaining.length - 1);
            order.push(remaining.splice(index, 1)[0]);
        }
    }
    const gridCount = order.filter(topic => topic === 'indian_multiplication').length;
    const level = settings.expressLevel;
    const grids = gridCount ? generateLatticeProblems(level ? gridCount * 4 : gridCount, new Set(), settings.challengeTopics?.includes('indian_multiplication')) : [];
    if (level && grids.length >= gridCount * 4) grids.splice(0, (level - 1) * gridCount);
    const seen = new Map<string, number>();
    return order.map((topic, index) => {
        const problem = topic === 'indian_multiplication'
            ? { ...grids.shift()!, schoolTopic: topic }
            : lessonTask(settings, () => freshTask(settings, topic, seen));
        seen.set(taskKey(problem), index);
        return problem;
    });
};

export function taskKey(p: Problem): string {
    const m = p.metadata;
    if (m?.type === 'addition' || m?.type === 'multiplication' || m?.type === 'indian_multiplication') {
        return [m.type, Math.min(m.left, m.right), Math.max(m.left, m.right)].join(':');
    }
    if (m?.type === 'missing_addition' || m?.type === 'missing_multiplication') {
        return [m.type.slice('missing_'.length), Math.min(m.known, p.result), Math.max(m.known, p.result)].join(':');
    }
    return p.expression;
}

// When a narrow table is exhausted, prefer the least recently seen fact.
function freshTask(settings: Constraints, topic: SchoolTopic, seen: Map<string, number>): Problem {
    // A small table can be enumerated exactly, even when only one unused pair remains.
    if (topic === 'multiplication' || isMultiplicationTableTopic(topic)) {
        const table = getMultiplicationTableFromTopic(topic);
        const limits = table ? { ...settings, allowedMultiplicationTables: [table] } : settings;
        const pairs = tablePairs(limits, false);
        const age = ([a, b]: number[]) => seen.get(['multiplication', Math.min(a, b), Math.max(a, b)].join(':')) ?? -1;
        const oldest = Math.min(...pairs.map(age));
        const pool = pairs.filter(pair => age(pair) === oldest);
        let pair = randomChoice(pool);
        if (settings.challengeTopics?.includes(topic)) {
            for (let i = 0; i < 4; i++) {
                const candidate = randomChoice(pool);
                if (Math.min(...candidate) > Math.min(...pair)) pair = candidate;
            }
        }
        return { ...multiplicationFact(pair[0], pair[1], shouldGenerateMissingOperand(settings)), schoolTopic: topic };
    }
    let best = generateForTopic(settings, topic);
    let last = seen.get(taskKey(best));
    for (let i = 0; last !== undefined && i < 32; i++) {
        const next = generateForTopic(settings, topic);
        const previous = seen.get(taskKey(next));
        if (previous === undefined) return next;
        if (previous < last) {
            best = next;
            last = previous;
        }
    }
    return best;
}

// Revisit a mistake after two intervening questions without changing the planned topic counts.
export function revisitTopic(tasks: Problem[], index: number, settings: Constraints): Problem[] {
    const topic = tasks[index].schoolTopic;
    if (!topic || !settings.schoolTopics?.includes(topic)) return tasks;
    const target = Math.min(index + 3, tasks.length - 1);
    const later = tasks.findIndex((p, i) => i >= target && i > index && p.schoolTopic === topic);
    const source = later >= 0 ? later : tasks.findIndex((p, i) => i > index && p.schoolTopic === topic);
    if (source < 0 || source === target) return tasks;
    const next = [...tasks];
    [next[source], next[target]] = [next[target], next[source]];
    return next;
}

function challengeScore(p: Problem): number {
    const m = p.metadata;
    if (m?.type === 'indian_multiplication') return buildLattice(m.left, m.right).difficulty;
    if (m?.type === 'multiplication') return Math.min(m.left, m.right) * 10 + Math.log1p(p.result);
    if (m?.type === 'division') return Math.min(m.divisor, p.result) * 10 + Math.log1p(m.dividend);
    if (m?.type === 'addition' || m?.type === 'subtraction') {
        const carry = m.type === 'addition' ? m.left % 10 + m.right % 10 >= 10 : m.left % 10 < m.right % 10;
        return Number(carry) * 10000 + Math.min(m.right, m.type === 'addition' ? m.left : p.result);
    }
    if (m?.type === 'fraction_compare') return m.leftDen * m.rightDen;
    if (m?.type === 'decimal_compare') return -Math.abs(m.leftValue - m.rightValue);
    if (m?.type === 'cube_plan_count' || m?.type === 'cube_match' || m?.type === 'cube_solid_count')
        return m.grid.flat().reduce((sum, n) => sum + n, 0);
    const numbers = p.expression.match(/\d+/g) ?? [];
    return p.steps.length * 10 + numbers.reduce((score, n) => score + Math.log1p(Number(n)), 0);
}

function generateForTopic(settings: Constraints, topic: SchoolTopic): Problem {
    let best = gradeCandidate(settings, topic);
    if (settings.challengeTopics?.includes(topic)) {
        for (let i = 0; i < 4; i++) {
            const candidate = gradeCandidate(settings, topic);
            if (challengeScore(candidate) > challengeScore(best)) best = candidate;
        }
    }
    return { ...best, schoolTopic: topic };
}

const gradeCandidate = (settings:Constraints, topic:SchoolTopic):Problem => {
    const grade = settings.schoolGrade;
    const first = topicCandidate(settings,topic);
    if (!grade || suitableProblem(first,grade)) return first;
    // The part generator already finds the strongest pair under narrow parent limits.
    if (topic === 'addition' || topic === 'subtraction') return first;
    if (grade==='grade3' && topic==='word_problem' && (settings.allowRoundTensOperand || settings.maxSumResult<40 || (settings.maxSecondOperand ?? 20)<12)
        && /^\d+ [+-] /.test(first.steps[0])) return first;
    for(let i=0;i<80;i++){
        const candidate = topicCandidate(settings,topic);
        if(suitableProblem(candidate,grade)) return candidate;
    }
    // A small explicit upper bound can preclude the usual number of digits.
    if (['number_comparison','rounding','long_division','indian_division','large_division','large_multiplication'].includes(topic)) return first;
    throw new Error(`No suitable problem for ${grade} / ${topic}`);
};

export function adjustPractice(problem:Problem, settings:Constraints):Problem {
    const grade = settings.schoolGrade;
    if (!grade || suitableProblem(problem,grade)) return problem;
    const topic=practiceTopic(problem);
    if(!topic) return problem;
    const replacement=generateForTopic({...settings, schoolTopics:[topic],
        missingOperandMode:problem.expression.includes('?') && problem.expression.includes('=')?'only':'off'},topic);
    return {...replacement,isAdaptiveFollowUp:problem.isAdaptiveFollowUp};
}

const topicCandidate = (settings:Constraints,topic:SchoolTopic):Problem => {

    if (topic === 'indian_multiplication') {
        return generateLatticeProblem();
    }

    if (topic === 'indian_division') {
        return generateIndianDivisionProblem(settings);
    }

    if (topic === 'long_division') {
        return generateLongDivisionProblem(settings);
    }

    if (topic === 'large_multiplication') {
        return generateLargeMultiplicationProblem(settings);
    }

    if (topic === 'large_division') {
        return generateLargeDivisionProblem(settings);
    }

    if (topic === 'word_problem') {
        return generateWordProblem(settings);
    }

    if (topic === 'order_operations') {
        return generateOrderOperationsProblem();
    }

    if (topic === 'divisibility') {
        return generateDivisibilityProblem();
    }

    if (topic === 'multiples_divisors') {
        return generateMultiplesDivisorsProblem(settings.schoolGrade === 'grade5');
    }

    if (topic === 'fractions_intro') {
        return generateFractionIntroProblem();
    }

    if (topic === 'decimals_intro') {
        return generateDecimalIntroProblem();
    }

    if (topic === 'cube_solids') {
        return generateCubeSolidProblem();
    }

    if (topic === 'coin_equations') {
        return generateCoinEquationProblem();
    }

    if (topic === 'egyptian_fractions') {
        return generateEgyptianProblem();
    }

    if (topic === 'number_comparison') {
        return generateNumberComparisonProblem(settings);
    }

    if (topic === 'rounding') {
        return generateRoundingProblem(settings);
    }

    if (topic === 'unit_conversion') {
        return generateUnitConversionProblem(settings);
    }

    if (topic === 'geometry_area') {
        return generateGeometryAreaProblem();
    }

    if (topic === 'roman_numerals') {
        return generateRomanNumeralProblem(settings);
    }

    if (topic === 'money_coins') {
        return generateMoneyCoinsProblem(settings);
    }

    if (topic === 'logical_sequences') {
        if (settings.schoolGrade === 'grade4' && Math.random() < 0.65) {
            return generateVisualLogicalSequenceProblem();
        }
        return generateLogicalSequenceProblem(settings);
    }

    if (isMultiplicationTableTopic(topic)) {
        const table = getMultiplicationTableFromTopic(topic);
        return generateSingleOperationProblem({
            ...settings,
            schoolTopics: undefined,
            allowedOperations: ['*'],
            allowedMultiplicationTables: table ? [table] : settings.allowedMultiplicationTables,
        });
    }

    const operationMap: Partial<Record<SchoolTopic, MathOperation>> = {
        addition: '+',
        subtraction: '-',
        multiplication: '*',
        division: '/',
    };
    const operation = operationMap[topic];
    if (!operation) throw new Error(`Unsupported school topic: ${topic}`);

    return generateSingleOperationProblem({
        ...settings,
        schoolTopics: undefined,
        allowedOperations: [operation],
    });
};

const generateMultiplesDivisorsProblem = (proper:boolean): Problem => {
    const base = randomInt(2, 10);

    if (Math.random() < 0.5) {
        const multiplier = randomInt(2, 10);
        const result = base * multiplier;
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `Napíš ${multiplier}. násobok čísla ${base}`,
            result,
            steps: [`${base} × ${multiplier} = ${result}`],
            metadata: { type: 'multiple_request', order: multiplier, base },
        };
    }

    const divisor = randomInt(2, 10);
    const result = divisor * randomInt(2, 10);
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Napíš jedného deliteľa čísla ${result} väčšieho ako 1${proper ? ` a menšieho ako ${result}` : ''}`,
        result: divisor,
        steps: [`${result} : ${divisor} = ${result / divisor}`],
        metadata: { type: 'divisor_request', number: result, proper },
    };
};

// Zlomok zapíšeme lomkou U+2044 (⁄), nie ASCII '/', aby ho zobrazenie nenahradilo za ÷.
const formatFraction = (numerator: number, denominator: number) => `${numerator}⁄${denominator}`;

const generateFractionIntroProblem = (): Problem => {
    const denominator = randomChoice([2, 3, 4, 5, 6, 8]);
    const numerator = randomInt(1, denominator - 1);
    // Výpočtové typy (zlomok z počtu, zlomok hodiny) sú jadro učebnice — majú väčšiu váhu.
    const mode = randomChoice([
        'quantity', 'quantity', 'quantity',
        'time', 'time',
        'answer_part', 'answer_part',
        'answer_time',
        'equal_parts',
        'compare', 'name', 'denominator', 'numerator',
    ] as const);

    if (mode === 'quantity') {
        return generateFractionOfQuantityProblem();
    }

    if (mode === 'time') {
        return generateFractionOfTimeProblem();
    }

    if (mode === 'answer_part') {
        return randomChoice([true, false]) ? generateFractionAnswerShapeProblem() : generateFractionAnswerSetProblem();
    }

    if (mode === 'answer_time') {
        return generateFractionAnswerTimeProblem();
    }

    if (mode === 'equal_parts') {
        return generateFractionEqualPartsProblem();
    }

    if (mode === 'denominator') {
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `Zlomok: celok je rozdelený na ${denominator} rovnakých častí. Aký je menovateľ?`,
            result: denominator,
            steps: [`Menovateľ hovorí, na koľko rovnakých častí je rozdelený celok: ${denominator}.`],
            metadata: { type: 'fraction_denominator', denominator },
        };
    }

    if (mode === 'name') {
        const named = randomChoice([
            { label: 'polovica' as const, denominator: 2 },
            { label: 'tretina' as const, denominator: 3 },
            { label: 'štvrtina' as const, denominator: 4 },
        ]);
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `Zlomok: akú hodnotu má menovateľ pri slove ${named.label}?`,
            result: named.denominator,
            steps: [`${named.label} znamená, že celok je rozdelený na ${named.denominator} rovnaké časti.`],
            metadata: { type: 'fraction_name', label: named.label },
        };
    }

    if (mode === 'compare') {
        return generateFractionCompareProblem();
    }

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Zlomok: z ${denominator} rovnakých častí sú vyfarbené ${numerator}. Aký je čitateľ?`,
        result: numerator,
        steps: [`Čitateľ hovorí, koľko častí je vyfarbených: ${numerator}.`],
        metadata: { type: 'fraction_numerator', denominator, numerator },
    };
};

// Porovnanie dvoch zlomkov (aj s rôznym menovateľom) — žiak sa oprie o obrázok (stena zlomkov).
const generateFractionCompareProblem = (): Problem => {
    const pool = [2, 3, 4, 5, 6, 8];
    const sameDenominator = Math.random() < 0.4;
    let leftDen = randomChoice(pool);
    let rightDen = sameDenominator ? leftDen : randomChoice(pool);
    let leftNum = randomInt(1, leftDen - 1);
    let rightNum = randomInt(1, rightDen - 1);
    // Zabráň rovnakej hodnote (napr. 1/2 = 2/4) — porovnanie musí mať jednoznačnú odpoveď.
    let guard = 0;
    while (leftNum * rightDen === rightNum * leftDen && guard++ < 20) {
        leftDen = randomChoice(pool);
        rightDen = sameDenominator ? leftDen : randomChoice(pool);
        leftNum = randomInt(1, leftDen - 1);
        rightNum = randomInt(1, rightDen - 1);
    }

    const result = leftNum * rightDen > rightNum * leftDen ? 1 : 0;
    const steps = leftDen === rightDen
        ? [
            `Menovateľ je rovnaký (${leftDen}), tak porovnáme čitateľov: ${leftNum} a ${rightNum}.`,
            result === 1 ? `Väčší je prvý zlomok ${leftNum}⁄${leftDen}.` : `Väčší je druhý zlomok ${rightNum}⁄${rightDen}.`,
        ]
        : [
            `Menovatele sú rôzne — pomôž si obrázkom, ktorý zlomok zaberá väčšiu časť celku.`,
            `${leftNum}⁄${leftDen} ${result === 1 ? '>' : '<'} ${rightNum}⁄${rightDen}.`,
            result === 1 ? `Väčší je prvý zlomok.` : `Väčší je druhý zlomok.`,
        ];

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Ktorý zlomok je väčší: ${leftNum}⁄${leftDen} alebo ${rightNum}⁄${rightDen}? 1=prvý, 0=druhý`,
        result,
        steps,
        metadata: { type: 'fraction_compare', leftNum, leftDen, rightNum, rightDen },
    };
};

// Zlomok z počtu: "Koľko je 2⁄3 z 18?" → najprv celok vydelíme menovateľom, potom násobíme čitateľom.
const generateFractionOfQuantityProblem = (): Problem => {
    const context = randomChoice<FractionQuantityContext>(['generic', 'sharing', 'chocolate', 'students', 'pizza']);
    const denominator = randomChoice([2, 3, 4, 5, 6]);
    const perPart = randomInt(2, 6);
    const whole = denominator * perPart;
    // Pri delení na rovnaké časti (sharing) sa pýtame na jeden diel → čitateľ 1.
    const numerator = context === 'sharing' ? 1 : randomInt(1, denominator - 1);
    const result = perPart * numerator;
    const frac = formatFraction(numerator, denominator);

    const expression = (() => {
        switch (context) {
            case 'sharing':
                return `Spravodlivo rozdelíme ${whole} banánov medzi ${denominator} kamarátov. Koľko dostane každý?`;
            case 'chocolate':
                return `Čokoláda má ${whole} kociek. Koľko kociek tvorí ${frac} čokolády?`;
            case 'students':
                return `V triede je ${whole} žiakov. ${frac} z nich nosí okuliare. Koľko je to žiakov?`;
            case 'pizza':
                return `Pizza má ${whole} rovnakých kúskov. Koľko kúskov je ${frac} pizze?`;
            default:
                return `Koľko je ${frac} z čísla ${whole}?`;
        }
    })();

    return {
        id: uniqueId(),
        kind: 'standard',
        expression,
        result,
        steps: [
            `Celok rozdelíme na ${denominator} rovnakých častí: ${whole} : ${denominator} = ${perPart}.`,
            numerator === 1
                ? `Jedna časť je ${perPart}.`
                : `Vezmeme ${numerator} také časti: ${perPart} × ${numerator} = ${result}.`,
        ],
        metadata: { type: 'fraction_of_quantity', numerator, denominator, whole, context },
    };
};

// Zlomok hodiny v minútach: hodina má 60 minút, 1⁄4 hodiny = 60 : 4 = 15 minút.
const generateFractionOfTimeProblem = (): Problem => {
    const denominator = randomChoice([2, 3, 4, 5, 6]);
    const numerator = randomInt(1, denominator - 1);
    const perPart = 60 / denominator;
    const result = perPart * numerator;
    const frac = formatFraction(numerator, denominator);

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Koľko minút je ${frac} hodiny?`,
        result,
        steps: [
            `Hodina má 60 minút.`,
            `Jedna ${denominator}-tina hodiny je 60 : ${denominator} = ${perPart} minút.`,
            numerator === 1
                ? `${frac} hodiny je ${perPart} minút.`
                : `${frac} hodiny je ${perPart} × ${numerator} = ${result} minút.`,
        ],
        metadata: { type: 'fraction_of_time', numerator, denominator },
    };
};

// Odpoveď je zlomok: "Z 6 dlaždíc sú 2 žlté. Akú časť tvoria žlté?" → žiak zadá 2/6.
const generateFractionAnswerSetProblem = (): Problem => {
    const total = randomInt(3, 8);
    const part = randomInt(1, total - 1);
    const theme = randomChoice([
        { noun: 'dlaždíc', color: randomChoice(['žlté', 'modré', 'zelené']) },
        { noun: 'guľôčok', color: randomChoice(['červené', 'modré', 'zelené']) },
        { noun: 'políčok', color: randomChoice(['žlté', 'modré']) },
    ]);

    const verb = part === 1 ? 'je' : 'sú';
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Z ${total} ${theme.noun} ${verb} ${part} ${theme.color}. Akú časť tvoria ${theme.color}?`,
        result: part / total,
        steps: [
            `Všetkých častí je ${total} → menovateľ.`,
            `Vybraných (${theme.color}) je ${part} → čitateľ.`,
            `Odpoveď je ${part}/${total}.`,
        ],
        metadata: { type: 'fraction_answer', numerator: part, denominator: total, context: 'set' },
    };
};

// Odpoveď je zlomok: "Akú časť hodiny tvorí 15 minút?" → žiak zadá 15/60 (alebo skrátene 1/4).
const generateFractionAnswerTimeProblem = (): Problem => {
    const denominator = randomChoice([2, 3, 4, 5, 6]);
    const numerator = randomInt(1, denominator - 1);
    const minutes = (60 / denominator) * numerator;

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Akú časť hodiny tvorí ${minutes} minút?`,
        result: minutes / 60,
        steps: [
            `Celá hodina má 60 minút → menovateľ 60.`,
            `Počet minút je čitateľ → ${minutes}.`,
            `Odpoveď je ${minutes}/60 (skrátene ${numerator}/${denominator}).`,
        ],
        metadata: { type: 'fraction_answer', numerator: minutes, denominator: 60, context: 'time' },
    };
};

// Odpoveď je zlomok prečítaný z vyfarbeného útvaru v zadaní.
const generateFractionAnswerShapeProblem = (): Problem => {
    const shape = (() => {
        const kind = randomChoice(['bar', 'grid', 'circle'] as const);
        if (kind === 'grid') {
            const rows = randomInt(2, 3);
            const cols = randomInt(2, 4);
            const total = rows * cols;
            return { kind: 'grid' as const, rows, cols, shaded: randomInt(1, total - 1), total };
        }
        if (kind === 'circle') {
            const parts = randomChoice([2, 3, 4, 6, 8]);
            return { kind: 'circle' as const, parts, shaded: randomInt(1, parts - 1), total: parts };
        }
        const parts = randomInt(2, 8);
        return { kind: 'bar' as const, parts, shaded: randomInt(1, parts - 1), total: parts };
    })();

    const { total, ...shapeMeta } = shape;
    const shaded = shape.shaded;

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Akú časť obrázka je vyfarbená?`,
        result: shaded / total,
        steps: [
            `Útvar je rozdelený na ${total} rovnakých častí → menovateľ ${total}.`,
            `Vyfarbených je ${shaded} častí → čitateľ ${shaded}.`,
            `Odpoveď je ${shaded}/${total}.`,
        ],
        metadata: { type: 'fraction_answer', numerator: shaded, denominator: total, context: 'shape', shape: shapeMeta },
    };
};

// "Ktoré rozdelenie kruhu na N rovnakých častí je správne?" — porovnanie rovnosti dielov.
const generateFractionEqualPartsProblem = (): Problem => {
    const parts = randomChoice([3, 4]);
    const base = 360 / parts;

    const makeUnequal = (): number[] => {
        const arr = Array<number>(parts).fill(base);
        const delta = randomChoice([20, 30, 40]);
        const i = randomInt(0, parts - 1);
        let j = randomInt(0, parts - 1);
        while (j === i) j = randomInt(0, parts - 1);
        arr[i] += delta;
        arr[j] -= delta;
        return arr;
    };

    const correctIndex = randomInt(0, 2);
    const options: number[][] = [];
    for (let k = 0; k < 3; k++) {
        options.push(k === correctIndex ? Array<number>(parts).fill(base) : makeUnequal());
    }

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Ktoré rozdelenie kruhu na ${parts} rovnakých častí je správne?`,
        result: correctIndex,
        steps: [
            `Na ${parts} rovnakých častí znamená, že všetky kúsky sú rovnako veľké.`,
            `Správny je obrázok ${String.fromCharCode(65 + correctIndex)}, kde sú všetky časti rovnaké.`,
        ],
        metadata: { type: 'fraction_equal_parts', parts, options, correctIndex },
    };
};

// Desatinné číslo zobrazujeme s čiarkou (slovenský zápis).
const formatDecimal = (value: number) => String(Math.round(value * 1000) / 1000).replace('.', ',');

const ONES_FEM = ['jedna', 'dve', 'tri', 'štyri', 'päť', 'šesť', 'sedem', 'osem', 'deväť'];
const tenthsWord = (count: number) => (count === 1 ? 'desatina' : count >= 2 && count <= 4 ? 'desatiny' : 'desatín');

const generateDecimalIntroProblem = (): Problem => {
    const mode = randomChoice([
        'to_fraction', 'to_fraction',
        'from_fraction', 'from_fraction',
        'read_to_decimal',
        'read_to_count', 'read_to_count',
        'compare', 'compare',
        'order', 'order',
        'sequence', 'sequence',
        'number_line', 'number_line',
        'arithmetic', 'arithmetic', 'arithmetic',
    ] as const);

    if (mode === 'to_fraction') return generateDecimalToFractionProblem();
    if (mode === 'from_fraction') return generateFractionToDecimalProblem();
    if (mode === 'read_to_decimal') return generateDecimalWordsToNumberProblem();
    if (mode === 'compare') return generateDecimalCompareProblem();
    if (mode === 'order') return generateDecimalOrderProblem();
    if (mode === 'sequence') return generateDecimalSequenceProblem();
    if (mode === 'number_line') return generateDecimalNumberLineProblem();
    if (mode === 'arithmetic') return generateDecimalArithmeticProblem();
    return generateDecimalToCountProblem();
};

const formatEuro = (value: number) => value.toFixed(2).replace('.', ',');

// Sčítanie/odčítanie desatinných čísel — jednoduché aj slovné (peniaze €).
const generateDecimalArithmeticProblem = (): Problem => {
    const money = Math.random() < 0.45;

    if (money) {
        const sum = Math.random() < 0.5;
        if (sum) {
            const aCents = randomInt(2, 60) * 10; // násobky 0,10 €
            const bCents = randomInt(2, 60) * 10;
            const result = (aCents + bCents) / 100;
            return {
                id: uniqueId(),
                kind: 'standard',
                expression: `Polievka stojí ${formatEuro(aCents / 100)} € a rezeň ${formatEuro(bCents / 100)} €. Koľko zaplatíš spolu?`,
                result,
                steps: [`Spočítaj ceny: ${formatEuro(aCents / 100)} + ${formatEuro(bCents / 100)} = ${formatEuro(result)} €.`],
                metadata: { type: 'decimal_arithmetic', left: aCents / 100, right: bCents / 100, op: '+', result, context: 'money' },
            };
        }
        const priceCents = randomInt(5, 90) * 10;
        const paid = priceCents <= 500 ? 5 : 10;
        const result = (paid * 100 - priceCents) / 100;
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `Nákup stojí ${formatEuro(priceCents / 100)} €. Zaplatíš ${paid} €. Koľko ti vrátia?`,
            result,
            steps: [`Odčítaj od zaplatenej sumy: ${formatEuro(paid)} − ${formatEuro(priceCents / 100)} = ${formatEuro(result)} €.`],
            metadata: { type: 'decimal_arithmetic', left: paid, right: priceCents / 100, op: '-', result, context: 'money' },
        };
    }

    // Jednoduché desatiny.
    const op = randomChoice(['+', '-'] as const);
    if (op === '+') {
        const a = randomInt(1, 20);
        const b = randomInt(1, 20);
        const result = roundTo((a + b) / 10);
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `${formatDecimal(a / 10)} + ${formatDecimal(b / 10)}`,
            result,
            steps: [`${formatDecimal(a / 10)} + ${formatDecimal(b / 10)} = ${formatDecimal(result)}.`],
            metadata: { type: 'decimal_arithmetic', left: a / 10, right: b / 10, op: '+', result, context: 'plain' },
        };
    }
    const a = randomInt(5, 25);
    const b = randomInt(1, a - 1);
    const result = roundTo((a - b) / 10);
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `${formatDecimal(a / 10)} − ${formatDecimal(b / 10)}`,
        result,
        steps: [`${formatDecimal(a / 10)} − ${formatDecimal(b / 10)} = ${formatDecimal(result)}.`],
        metadata: { type: 'decimal_arithmetic', left: a / 10, right: b / 10, op: '-', result, context: 'plain' },
    };
};

const roundTo = (value: number, places = 3) => Math.round(value * 10 ** places) / 10 ** places;

// Postupnosť s desatinným krokom: "Pokračuj v rade: 0,6; 0,7; 0,8; ?" → 0,9.
const generateDecimalSequenceProblem = (): Problem => {
    const step = randomChoice([0.1, 0.2, 0.5]);
    const start = roundTo(randomInt(0, 15) / 10);
    const terms = [0, 1, 2].map(i => roundTo(start + i * step));
    const answer = roundTo(start + 3 * step);
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Pokračuj v rade: ${terms.map(formatDecimal).join('; ')}; ?`,
        result: answer,
        steps: [
            `Každé ďalšie číslo je o ${formatDecimal(step)} väčšie.`,
            `${formatDecimal(terms[2])} + ${formatDecimal(step)} = ${formatDecimal(answer)}.`,
        ],
        metadata: { type: 'decimal_sequence', terms, step, answer },
    };
};

// Desatinné číslo na číselnej osi: žiak prečíta, kde je značka.
const generateDecimalNumberLineProblem = (): Problem => {
    const config = randomChoice([
        { min: 0, max: 1, step: 0.1 },
        { min: 0, max: 2, step: 0.2 },
        { min: 1, max: 2, step: 0.1 },
    ]);
    const stepCount = Math.round((config.max - config.min) / config.step);
    const markIndex = randomInt(1, stepCount - 1);
    const mark = roundTo(config.min + markIndex * config.step);
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Aké číslo je na číselnej osi označené šípkou?`,
        result: mark,
        steps: [
            `Os je rozdelená po ${formatDecimal(config.step)}.`,
            `Značka je na ${formatDecimal(mark)}.`,
        ],
        metadata: { type: 'decimal_number_line', min: config.min, max: config.max, step: config.step, mark },
    };
};

// Hodnota na porovnanie: buď desatinné číslo, alebo zlomok (s textovým štítkom).
interface DecimalQuantity { label: string; value: number; }

const decimalQuantity = (): DecimalQuantity => {
    const hundredth = Math.random() < 0.35;
    const count = hundredth ? randomChoice([5, 15, 25, 35, 45, 75]) : randomInt(1, 9);
    const value = hundredth ? count / 100 : count / 10;
    return { label: formatDecimal(value), value };
};

const fractionQuantity = (): DecimalQuantity => {
    const choice = randomChoice([
        { n: 1, d: 2 }, { n: 1, d: 4 }, { n: 3, d: 4 }, { n: 1, d: 5 }, { n: 2, d: 5 }, { n: 3, d: 5 }, { n: 4, d: 5 },
        { n: 3, d: 10 }, { n: 7, d: 10 }, { n: 1, d: 10 },
    ]);
    return { label: `${choice.n}⁄${choice.d}`, value: choice.n / choice.d };
};

const anyQuantity = (): DecimalQuantity => (Math.random() < 0.5 ? decimalQuantity() : fractionQuantity());

// Porovnanie dvoch čísel (desatinné aj zlomky) — pozor na pascu "viac cifier = väčšie".
const generateDecimalCompareProblem = (): Problem => {
    const left = anyQuantity();
    let right = anyQuantity();
    let guard = 0;
    while (left.value === right.value && guard++ < 20) {
        right = anyQuantity();
    }
    const result = left.value > right.value ? 1 : 0;
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Ktoré číslo je väčšie: ${left.label} alebo ${right.label}? 1=prvý, 0=druhý`,
        result,
        steps: [
            `Porovnaj hodnoty: ${left.label} a ${right.label}.`,
            `Pomôž si rovnakým počtom desatinných miest alebo prevodom zlomku na desatinné číslo.`,
            result === 1 ? `Väčšie je prvé číslo ${left.label}.` : `Väčšie je druhé číslo ${right.label}.`,
        ],
        metadata: { type: 'decimal_compare', leftLabel: left.label, rightLabel: right.label, leftValue: left.value, rightValue: right.value },
    };
};

// Vyber najmenšie / najväčšie z troch čísel (desatinné aj zlomky).
const generateDecimalOrderProblem = (): Problem => {
    const extreme = randomChoice(['smallest', 'largest'] as const);
    const options: DecimalQuantity[] = [];
    let guard = 0;
    while (options.length < 3 && guard++ < 60) {
        const q = anyQuantity();
        if (!options.some(o => o.value === q.value)) options.push(q);
    }
    const target = extreme === 'smallest'
        ? Math.min(...options.map(o => o.value))
        : Math.max(...options.map(o => o.value));
    const correctIndex = options.findIndex(o => o.value === target);

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Ktoré číslo je ${extreme === 'smallest' ? 'najmenšie' : 'najväčšie'}?`,
        result: correctIndex,
        steps: [
            `Porovnaj všetky tri čísla.`,
            `${extreme === 'smallest' ? 'Najmenšie' : 'Najväčšie'} je ${options[correctIndex].label} (možnosť ${String.fromCharCode(65 + correctIndex)}).`,
        ],
        metadata: { type: 'decimal_order', options, correctIndex, extreme },
    };
};

// Desatinné → zlomok (využíva grafický zlomkový vstup; akceptuje ekvivalenty).
const generateDecimalToFractionProblem = (): Problem => {
    const useHundredths = Math.random() < 0.3;
    if (useHundredths) {
        const choice = randomChoice([{ n: 25, d: 100 }, { n: 75, d: 100 }, { n: 5, d: 100 }, { n: 15, d: 100 }, { n: 35, d: 100 }]);
        const value = choice.n / choice.d;
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `Zapíš ${formatDecimal(value)} ako zlomok.`,
            result: value,
            steps: [
                `Za desatinnou čiarkou sú dve miesta → stotiny → menovateľ 100.`,
                `${formatDecimal(value)} = ${choice.n}/100.`,
            ],
            metadata: { type: 'fraction_answer', numerator: choice.n, denominator: choice.d, context: 'decimal' },
        };
    }
    const count = randomInt(1, 9) + (Math.random() < 0.3 ? 10 : 0);
    const value = count / 10;
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Zapíš ${formatDecimal(value)} ako zlomok.`,
        result: value,
        steps: [
            `Za desatinnou čiarkou je jedno miesto → desatiny → menovateľ 10.`,
            `${formatDecimal(value)} = ${count}/10.`,
        ],
        metadata: { type: 'fraction_answer', numerator: count, denominator: 10, context: 'decimal' },
    };
};

// Zlomok → desatinné číslo (odpoveď je číslo s čiarkou/bodkou).
const generateFractionToDecimalProblem = (): Problem => {
    const choice = randomChoice([
        { n: randomInt(1, 9), d: 10 },
        { n: 1, d: 2 }, { n: 3, d: 2 },
        { n: 1, d: 4 }, { n: 3, d: 4 }, { n: 5, d: 4 },
        { n: randomInt(1, 4), d: 5 },
        { n: randomChoice([5, 15, 25, 35, 75]), d: 100 },
    ]);
    const value = choice.n / choice.d;
    const widen = choice.d === 2 ? 5 : choice.d === 4 ? 25 : choice.d === 5 ? 2 : choice.d === 100 ? 1 : 1;
    const widenedNumerator = choice.d === 10 ? choice.n : choice.d === 100 ? choice.n : choice.n * widen;
    const widenedDen = choice.d === 2 || choice.d === 5 || choice.d === 10 ? 10 : 100;
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Zapíš ${choice.n}⁄${choice.d} ako desatinné číslo.`,
        result: value,
        steps: [
            `Zlomok upravíme na desatiny alebo stotiny: ${choice.n}⁄${choice.d} = ${widenedNumerator}⁄${widenedDen}.`,
            `${widenedNumerator}⁄${widenedDen} = ${formatDecimal(value)}.`,
        ],
        metadata: { type: 'decimal_from_fraction', numerator: choice.n, denominator: choice.d, value },
    };
};

// Slovom → desatinné číslo: "sedem desatín" → 0,7.
const generateDecimalWordsToNumberProblem = (): Problem => {
    const count = randomInt(1, 9);
    const value = count / 10;
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Zapíš desatinným číslom: ${ONES_FEM[count - 1]} ${tenthsWord(count)}.`,
        result: value,
        steps: [
            `${ONES_FEM[count - 1]} ${tenthsWord(count)} = ${count}/10.`,
            `${count}/10 = ${formatDecimal(value)}.`,
        ],
        metadata: { type: 'decimal_place', value, unit: 'desatiny', count, direction: 'to_decimal' },
    };
};

// Desatinné číslo → počet desatín/stotín: "Koľko desatín má 0,7?" → 7.
const generateDecimalToCountProblem = (): Problem => {
    const useHundredths = Math.random() < 0.4;
    if (useHundredths) {
        const count = randomChoice([5, 15, 25, 35, 45, 75, 85]);
        const value = count / 100;
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `Koľko stotín má číslo ${formatDecimal(value)}?`,
            result: count,
            steps: [
                `Stotiny sú dve miesta za čiarkou.`,
                `${formatDecimal(value)} = ${count} stotín.`,
            ],
            metadata: { type: 'decimal_place', value, unit: 'stotiny', count, direction: 'to_count' },
        };
    }
    const count = randomInt(1, 9);
    const value = count / 10;
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Koľko desatín má číslo ${formatDecimal(value)}?`,
        result: count,
        steps: [
            `Desatiny sú prvé miesto za čiarkou.`,
            `${formatDecimal(value)} = ${count} ${tenthsWord(count)}.`,
        ],
        metadata: { type: 'decimal_place', value, unit: 'desatiny', count, direction: 'to_count' },
    };
};

// Súvislý pôdorys telesa z kociek: mriežka výšok (0 = prázdne, inak počet kociek na sebe).
const generateCubeGrid = (): number[][] => {
    const rows = randomInt(2, 3);
    const cols = randomInt(2, 3);
    const total = rows * cols;
    const cellCount = randomInt(Math.min(3, total), total);
    const grid = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
    const occupied = new Set<string>();
    const startR = randomInt(0, rows - 1);
    const startC = randomInt(0, cols - 1);
    grid[startR][startC] = randomInt(1, 3);
    occupied.add(`${startR},${startC}`);
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    let guard = 0;
    while (occupied.size < cellCount && guard++ < 100) {
        const cells = [...occupied].map(s => s.split(',').map(Number));
        const [br, bc] = randomChoice(cells);
        const [dr, dc] = randomChoice(dirs);
        const nr = br + dr;
        const nc = bc + dc;
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
        if (occupied.has(`${nr},${nc}`)) continue;
        grid[nr][nc] = randomInt(1, 3);
        occupied.add(`${nr},${nc}`);
    }
    return grid;
};

const cubeGridTotal = (grid: number[][]) => grid.flat().reduce((a, b) => a + b, 0);
const cubeGridMax = (grid: number[][]) => Math.max(...grid.flat());
const cubeGridColumns = (grid: number[][]) => grid.flat().filter(v => v > 0).length;

const generateCubeSolidProblem = (): Problem => {
    const mode = randomChoice(['plan', 'plan', 'solid', 'solid', 'match', 'match'] as const);
    if (mode === 'solid') return generateCubeSolidCountProblem();
    if (mode === 'match') return generateCubeMatchProblem();
    return generateCubePlanCountProblem();
};

const cloneGrid = (grid: number[][]) => grid.map(row => [...row]);
const gridKey = (grid: number[][]) => grid.map(row => row.join(',')).join('|');

// Zmeň výšku jedného stĺpca (distraktor s iným počtom kociek).
const changeOneHeight = (grid: number[][]): number[][] => {
    const next = cloneGrid(grid);
    const cells: [number, number][] = [];
    next.forEach((row, r) => row.forEach((v, c) => { if (v > 0) cells.push([r, c]); }));
    const [r, c] = randomChoice(cells);
    next[r][c] = next[r][c] >= 3 ? next[r][c] - 1 : next[r][c] + (Math.random() < 0.5 && next[r][c] > 1 ? -1 : 1);
    return next;
};

// Vymeň výšky dvoch stĺpcov (distraktor s rovnakým počtom, iné rozloženie).
const swapTwoHeights = (grid: number[][]): number[][] => {
    const next = cloneGrid(grid);
    const cells: [number, number][] = [];
    next.forEach((row, r) => row.forEach((v, c) => { if (v > 0) cells.push([r, c]); }));
    for (let attempt = 0; attempt < 20; attempt++) {
        const [r1, c1] = randomChoice(cells);
        const [r2, c2] = randomChoice(cells);
        if (next[r1][c1] !== next[r2][c2]) {
            const tmp = next[r1][c1];
            next[r1][c1] = next[r2][c2];
            next[r2][c2] = tmp;
            return next;
        }
    }
    return changeOneHeight(next);
};

// 3D teleso → vyber jeho správny podlažný plán (A/B/C).
const generateCubeMatchProblem = (): Problem => {
    const grid = generateCubeGrid();
    const options: number[][][] = [grid];
    const seen = new Set([gridKey(grid)]);
    let guard = 0;
    while (options.length < 3 && guard++ < 40) {
        const distractor = Math.random() < 0.5 ? changeOneHeight(grid) : swapTwoHeights(grid);
        if (!seen.has(gridKey(distractor))) {
            seen.add(gridKey(distractor));
            options.push(distractor);
        }
    }
    // premiešaj
    for (let i = options.length - 1; i > 0; i--) {
        const j = randomInt(0, i);
        [options[i], options[j]] = [options[j], options[i]];
    }
    const correctIndex = options.findIndex(o => gridKey(o) === gridKey(grid));

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Ktorý podlažný plán patrí k tomuto telesu?`,
        result: correctIndex,
        steps: [
            `V pláne je v každom políčku počet kociek na sebe.`,
            `Správny je plán ${String.fromCharCode(65 + correctIndex)}.`,
        ],
        metadata: { type: 'cube_match', grid, options, correctIndex },
    };
};

// 3D teleso (izometrické) → spočítaj všetky kocky vrátane skrytých.
const generateCubeSolidCountProblem = (): Problem => {
    const grid = generateCubeGrid();
    const total = cubeGridTotal(grid);
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Koľko kociek má toto teleso?`,
        result: total,
        steps: [
            `Číslo v políčku pôdorysu ukazuje, koľko kociek je v danom stĺpci na sebe.`,
            `Spočítaj kocky po stĺpcoch: spolu ${total} kociek.`,
        ],
        metadata: { type: 'cube_solid_count', grid },
    };
};

// Z podlažného plánu (mriežka s číslami) urči počet kociek / najvyšší stĺpec / počet stĺpcov.
const generateCubePlanCountProblem = (): Problem => {
    const grid = generateCubeGrid();
    const question = randomChoice(['total', 'total', 'max', 'columns'] as const);
    const total = cubeGridTotal(grid);
    const max = cubeGridMax(grid);
    const columns = cubeGridColumns(grid);
    const answer = question === 'total' ? total : question === 'max' ? max : columns;

    const expression = question === 'total'
        ? `Koľko kociek má teleso s týmto podlažným plánom?`
        : question === 'max'
            ? `Koľko kociek je na sebe v najvyššom stĺpci?`
            : `Z koľkých stĺpcov (políčok) sa teleso skladá?`;

    const steps = question === 'total'
        ? [`Číslo v políčku = počet kociek na sebe.`, `Spočítaj všetky čísla: spolu ${total} kociek.`]
        : question === 'max'
            ? [`Hľadaj najväčšie číslo v pláne.`, `Najvyšší stĺpec má ${max} kociek.`]
            : [`Spočítaj políčka, kde je aspoň jedna kocka.`, `Teleso stojí na ${columns} stĺpcoch.`];

    return {
        id: uniqueId(),
        kind: 'standard',
        expression,
        result: answer,
        steps,
        metadata: { type: 'cube_plan_count', grid, question },
    };
};

// Rozlož sumu na mince/závažia (greedy od najväčších) — vráti zoznam hodnôt.
const COIN_SET = [50, 20, 10, 5, 2, 1];
const WEIGHT_SET = [10, 5, 2, 1];
const greedyCoins = (amount: number, set: number[]): number[] => {
    const coins: number[] = [];
    let rem = amount;
    for (const c of set) {
        while (rem >= c) { coins.push(c); rem -= c; }
    }
    return coins;
};

const generateCoinEquationProblem = (): Problem => {
    const r = Math.random();
    if (r < 0.3) return generateCoinPaymentProblem();
    if (r < 0.6) return generateCoinEquationWithTermProblem();
    return generateCoinEquationBasicProblem();
};

// Dá sa suma zaplatiť práve `k` mincami? (DP cez počet mincí)
const canPayExactly = (amount: number, k: number): boolean => {
    let reachable = new Set<number>([0]);
    for (let j = 0; j < k; j++) {
        const next = new Set<number>();
        for (const a of reachable) {
            for (const c of COIN_SET) {
                if (a + c <= amount) next.add(a + c);
            }
        }
        reachable = next;
    }
    return reachable.has(amount);
};

// Platenie mincami: najmenší počet mincí / dá sa práve k mincami.
const generateCoinPaymentProblem = (): Problem => {
    const fewest = Math.random() < 0.5;
    if (fewest) {
        const amount = randomInt(3, 30);
        const count = greedyCoins(amount, COIN_SET).length;
        return {
            id: uniqueId(),
            kind: 'standard',
            expression: `Najmenej koľkými mincami zaplatíš ${amount} c?`,
            result: count,
            steps: [
                `Ber vždy najväčšiu mincu, ktorá sa zmestí.`,
                `${amount} c sa dá zaplatiť už ${count} mincami.`,
            ],
            metadata: { type: 'coin_payment', amount, variant: 'fewest', answer: count },
        };
    }
    const amount = randomInt(3, 25);
    const exactCount = randomInt(2, 5);
    const possible = canPayExactly(amount, exactCount);
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Dá sa zaplatiť ${amount} c práve ${exactCount} mincami? 1=áno, 0=nie`,
        result: possible ? 1 : 0,
        steps: [
            `Najmenej treba ${greedyCoins(amount, COIN_SET).length} mincí, najviac ${amount} (samé 1 c).`,
            possible
                ? `${amount} c sa práve ${exactCount} mincami zaplatiť dá.`
                : `${amount} c sa práve ${exactCount} mincami zaplatiť nedá.`,
        ],
        metadata: { type: 'coin_payment', amount, variant: 'exact_possible', exactCount, answer: possible ? 1 : 0 },
    };
};

// Rovnica s pridaným známym členom: n·x + známa minca = súčet známych vľavo.
const generateCoinEquationWithTermProblem = (): Problem => {
    const unknownCount = randomInt(2, 3);
    const x = randomChoice([2, 5, 10]);
    const extra = randomChoice([1, 2, 5]);
    const leftSum = unknownCount * x + extra;
    const leftValues = greedyCoins(leftSum, COIN_SET);

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Rovnaké mince majú rovnakú hodnotu. Koľko centov má jedna neznáma minca?`,
        result: x,
        steps: [
            `Vľavo je spolu ${leftSum} c, vpravo ${unknownCount} neznámych a minca ${extra} c.`,
            `Obe strany zmenši o ${extra} c: zostane ${leftSum - extra} c = ${unknownCount} neznámych.`,
            `${leftSum - extra} : ${unknownCount} = ${x} c má jedna neznáma.`,
        ],
        metadata: { type: 'coin_equation', leftValues, knownOnRight: [extra], unknownCount, unit: 'c', answer: x },
    };
};

// Mincová/váhová rovnica n·x = súčet známych → nájdi hodnotu jednej neznámej.
const generateCoinEquationBasicProblem = (): Problem => {
    const weight = Math.random() < 0.3;
    const unit: 'c' | 'kg' = weight ? 'kg' : 'c';
    const set = weight ? WEIGHT_SET : COIN_SET;
    const unknownCount = randomInt(2, 4);
    const x = weight ? randomChoice([1, 2, 3, 5]) : randomChoice([1, 2, 5, 10]);
    const sum = unknownCount * x;
    const leftValues = greedyCoins(sum, set);

    const expression = weight
        ? `Rovnaké kocky sú rovnako ťažké. Koľko kg váži jedna kocka?`
        : `Rovnaké mince majú rovnakú hodnotu. Koľko centov má jedna neznáma minca?`;

    return {
        id: uniqueId(),
        kind: 'standard',
        expression,
        result: x,
        steps: [
            `Vľavo je spolu ${sum} ${unit}.`,
            `Vpravo je ${unknownCount} rovnakých, preto ${sum} : ${unknownCount} = ${x} ${unit}.`,
        ],
        metadata: { type: 'coin_equation', leftValues, knownOnRight: [], unknownCount, unit, answer: x },
    };
};

const breadWord = (n: number) => (n >= 2 && n <= 4 ? 'chleby' : 'chlebov');

const generateEgyptianProblem = (): Problem => {
    const r = Math.random();
    if (r < 0.3) return generateEgyptianDecomposeProblem();
    if (r < 0.5) return generateNumberLineReadProblem();
    return generateEgyptShareProblem();
};

// Číselná os s dielikmi na každej jednotke: dva body sú olabelované, jeden označený šípkou.
// Žiak dopočíta hodnotu odrátaním dielikov od známeho bodu.
const generateNumberLineReadProblem = (): Problem => {
    const count = randomInt(5, 7);
    const start = randomInt(-2, 3);
    const ticks = Array.from({ length: count }, (_, i) => start + i);

    // vyber 3 rôzne indexy: dva olabelované, jeden hľadaný (šípka)
    const idxs: number[] = [];
    while (idxs.length < 3) {
        const k = randomInt(0, count - 1);
        if (!idxs.includes(k)) idxs.push(k);
    }
    const askIndex = idxs[0];
    const labeledIndices = [idxs[1], idxs[2]].sort((a, b) => a - b);
    const answer = ticks[askIndex];

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Aké číslo patrí na číselnej osi k šípke?`,
        result: answer,
        steps: [
            `Jeden dielik na osi znamená 1.`,
            `Od známeho čísla odrátaj alebo priráta dieliky po šípku.`,
            `Pri šípke je číslo ${answer}.`,
        ],
        metadata: { type: 'number_line_read', ticks, labeledIndices, askIndex, answer },
    };
};

const gcd2 = (a: number, b: number): number => (b === 0 ? a : gcd2(b, a % b));
// Rodiny menovateľov – v rámci jednej rodiny sú súčty „pekné" a dobre porovnateľné.
const EGYPT_FAMILIES = [[2, 3, 4, 6, 12], [2, 5, 10]];
const unitPairValue = (a: number, b: number) => 1 / a + 1 / b;
const unitPairLabel = (a: number, b: number) => {
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    return `1⁄${lo} + 1⁄${hi}`;
};

// Egyptský rozklad: vyber súčet jednotkových zlomkov rovný danému zlomku.
const generateEgyptianDecomposeProblem = (): Problem => {
    const family = Math.random() < 0.7 ? EGYPT_FAMILIES[0] : EGYPT_FAMILIES[1];
    // správny pár rôznych jednotkových zlomkov
    const a = randomChoice(family);
    let b = randomChoice(family);
    while (a === b) b = randomChoice(family);
    const value = unitPairValue(a, b);
    const rawNum = b + a;
    const rawDen = a * b;
    const g = gcd2(rawNum, rawDen);
    const numerator = rawNum / g;
    const denominator = rawDen / g;

    const correctLabel = unitPairLabel(a, b);
    const labels = [correctLabel];
    let guard = 0;
    while (labels.length < 3 && guard++ < 200) {
        const c = randomChoice(family);
        let d = randomChoice(family);
        while (c === d) d = randomChoice(family);
        if (Math.abs(unitPairValue(c, d) - value) < 1e-9) continue; // nesmie sa rovnať
        const label = unitPairLabel(c, d);
        if (!labels.includes(label)) labels.push(label);
    }

    // premiešaj
    for (let i = labels.length - 1; i > 0; i--) {
        const j = randomInt(0, i);
        [labels[i], labels[j]] = [labels[j], labels[i]];
    }
    const correctIndex = labels.indexOf(correctLabel);

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Ktorý zápis sa rovná ${numerator}⁄${denominator}?`,
        result: correctIndex,
        steps: [
            `Egypťania písali zlomky ako súčet jednotkových zlomkov.`,
            `${numerator}⁄${denominator} = ${correctLabel} (možnosť ${String.fromCharCode(65 + correctIndex)}).`,
        ],
        metadata: { type: 'egyptian_decompose', numerator, denominator, options: labels, correctIndex },
    };
};

// Egyptské delenie: N chlebov medzi M podielnikov → každý dostane N/M chleba (zlomok, akceptuje ekvivalenty).
const generateEgyptShareProblem = (): Problem => {
    const denominator = randomInt(3, 13);
    const numerator = randomInt(2, denominator - 1);
    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `${numerator} ${breadWord(numerator)} rozdelíme medzi ${denominator} ľudí. Akú časť dostane každý?`,
        result: numerator / denominator,
        steps: [
            `Každý chlieb rozdelíme na ${denominator} rovnakých častí.`,
            `Z ${numerator} chlebov dostane každý ${numerator} takých častí → ${numerator}/${denominator} chleba.`,
        ],
        metadata: { type: 'fraction_answer', numerator, denominator, context: 'share' },
    };
};

const generateDivisibilityProblem = (): Problem => {
    const divisor = randomChoice([2, 3, 4, 5, 6, 9, 10]);
    const quotient = randomInt(2, 15);
    const divisible = Math.random() < 0.65;
    const number = divisible ? divisor * quotient : divisor * quotient + randomInt(1, divisor - 1);
    const result = divisible ? 1 : 0;

    return {
        id: uniqueId(),
        kind: 'standard',
        expression: `Je ${number} deliteľné číslom ${divisor}? 1=áno, 0=nie`,
        result,
        steps: [
            divisible
                ? `${number} = ${divisor} × ${quotient}, preto áno.`
                : `${number} nie je násobok čísla ${divisor}, preto nie.`,
        ],
        metadata: { type: 'divisibility', number, divisor },
    };
};

const generateOrderOperationsProblem = (): Problem => {
    const a = randomInt(2, 9);
    const b = randomInt(2, 9);
    const c = randomInt(2, 9);

    if (Math.random() < 0.5) {
        return createProblem(`${a} + ${b} * ${c}`, a + b * c, { type: 'order_operations', hasParentheses: false, a, b, c });
    }

    return createProblem(`(${a} + ${b}) * ${c}`, (a + b) * c, { type: 'order_operations', hasParentheses: true, a, b, c });
};

const pickWordProblemFallbackTopic = (settings: Constraints): SchoolTopic => {
    if (settings.allowedOperations.includes('*')) return 'multiplication';
    if (settings.allowedOperations.includes('/')) return 'division';
    if (settings.allowedOperations.includes('-')) return 'subtraction';
    return 'addition';
};

const isAdvancedGrade = (settings: Constraints) =>
    settings.schoolGrade === 'grade3' || settings.schoolGrade === 'grade4' || settings.schoolGrade === 'grade5';
const isUpperPrimary = (settings: Constraints) =>
    settings.schoolGrade === 'grade4' || settings.schoolGrade === 'grade5';

const wordProblem = (expression: string, result: number, steps: string[], baseTopic?: WordProblemBaseTopic): Problem => ({
    id: uniqueId(),
    kind: 'word_problem',
    expression,
    result,
    steps,
    metadata: { type: 'word_problem', baseTopic },
});

// --- Simple 1-step templates ---
const buildSimpleAddition = (left: number, right: number, result: number) => randomChoice([
    { expression: `Na ihrisku bolo ${left} detí. Prišlo ešte ${right} detí. Koľko detí je na ihrisku spolu?`, steps: [`${left} + ${right} = ${result}`] },
    { expression: `Ema mala ${left} kociek. Adam jej dal ešte ${right}. Koľko kociek má Ema spolu?`, steps: [`${left} + ${right} = ${result}`] },
    { expression: `V košíku je ${left} hrušiek a ${right} jabĺk. Koľko kusov ovocia je v košíku?`, steps: [`${left} + ${right} = ${result}`] },
    { expression: `Na stole sú ${left} modré kocky, ${right} červených kociek a 1 prázdna krabica. Koľko kociek je na stole?`, steps: [`${left} + ${right} = ${result}`] },
]);

const buildSimpleSubtraction = (left: number, right: number, result: number) => randomChoice([
    { expression: `Miška mala ${left} ceruziek. ${right} ceruziek požičala spolužiakom. Koľko ceruziek jej zostalo?`, steps: [`${left} - ${right} = ${result}`] },
    { expression: `Na strome bolo ${left} jabĺk. ${right} jabĺk spadlo. Koľko jabĺk ostalo na strome?`, steps: [`${left} - ${right} = ${result}`] },
    { expression: `V autobuse sedelo ${left} ľudí. Na zastávke vystúpilo ${right}. Koľko ľudí zostalo v autobuse?`, steps: [`${left} - ${right} = ${result}`] },
    { expression: `Miška mala ${left} ceruziek a 2 gumy. ${right} ceruziek požičala. Koľko ceruziek jej zostalo?`, steps: [`${left} - ${right} = ${result}`] },
]);

const buildSimpleMultiplication = (left: number, right: number, result: number) => randomChoice([
    { expression: `V ${left} vreckách je po ${right} guľôčok. Koľko guľôčok je spolu?`, steps: [`${left} * ${right} = ${result}`] },
    { expression: `${left} detí má po ${right} nálepiek. Koľko nálepiek majú spolu?`, steps: [`${left} * ${right} = ${result}`] },
    { expression: `Na ${left} tanieroch sú po ${right} koláče. Koľko koláčov je spolu?`, steps: [`${left} * ${right} = ${result}`] },
    { expression: `V triede sú ${left} rady lavíc. V každej rade sedí ${right} detí. Pri okne sú ešte 2 prázdne stoličky. Koľko detí sedí v laviciach?`, steps: [`${left} * ${right} = ${result}`] },
]);

const buildSimpleDivision = (dividend: number, divisor: number, quotient: number) => randomChoice([
    { expression: `${dividend} cukríkov rozdelíme rovnako medzi ${divisor} detí. Koľko cukríkov dostane každé dieťa?`, steps: [`${dividend} / ${divisor} = ${quotient}`] },
    { expression: `${dividend} kariet rozdelíme do ${divisor} rovnakých kôpok. Koľko kariet bude v jednej kôpke?`, steps: [`${dividend} / ${divisor} = ${quotient}`] },
    { expression: `${dividend} kociek rozdelíme do ${divisor} krabíc rovnako. Koľko kociek bude v jednej krabici?`, steps: [`${dividend} / ${divisor} = ${quotient}`] },
    { expression: `${dividend} obrázkov rozdelíme rovnako na ${divisor} nástenky. Dve nástenky sú červené. Koľko obrázkov bude na jednej nástenke?`, steps: [`${dividend} / ${divisor} = ${quotient}`] },
]);

// --- Comparison templates ("o N viac/menej", "N-krát toľko") ---
const buildComparisonAddSub = (settings: Constraints): Problem => {
    const useAddition = Math.random() < 0.5 && settings.allowedOperations.includes('+');
    const ops = useAddition
        ? generateAdditionOperands(settings)
        : generateSubtractionOperands(settings);
    const { left: base, right: diff, result } = ops;

    if (useAddition) {
        const template = randomChoice([
            { expression: `Peter má ${base} jabĺk. Anna má o ${diff} jabĺk viac. Koľko jabĺk má Anna?`, steps: [`${base} + ${diff} = ${result}`] },
            { expression: `V triede A je ${base} žiakov. V triede B je o ${diff} žiakov viac. Koľko žiakov je v triede B?`, steps: [`${base} + ${diff} = ${result}`] },
            { expression: `Knižka stála ${base} eur. Lego stálo o ${diff} eur viac. Koľko eur stálo Lego?`, steps: [`${base} + ${diff} = ${result}`] },
        ]);
        return wordProblem(template.expression, result, template.steps);
    }

    const template = randomChoice([
        { expression: `Anna má ${base} jabĺk. Peter má o ${diff} jabĺk menej. Koľko jabĺk má Peter?`, steps: [`${base} - ${diff} = ${result}`] },
        { expression: `Tomáš ušiel ${base} kilometrov. Lucia ušla o ${diff} kilometrov menej. Koľko kilometrov ušla Lucia?`, steps: [`${base} - ${diff} = ${result}`] },
        { expression: `V akváriu je ${base} rybičiek. V druhom je o ${diff} rybičiek menej. Koľko rybičiek je v druhom akváriu?`, steps: [`${base} - ${diff} = ${result}`] },
    ]);
    return wordProblem(template.expression, result, template.steps);
};

const buildComparisonMul = (settings: Constraints): Problem => {
    const maxOperand = settings.maxMulOperand ?? settings.maxOneNumberInMul;
    const base = randomInt(2, Math.min(10, maxOperand));
    const factor = randomInt(2, Math.min(9, maxOperand));
    const result = base * factor;
    const template = randomChoice([
        { expression: `Anna má ${base} jabĺk. Peter má ${factor}-krát toľko. Koľko jabĺk má Peter?`, steps: [`${base} * ${factor} = ${result}`] },
        { expression: `Maťo prečítal ${base} kníh. Mama prečítala ${factor}-krát toľko. Koľko kníh prečítala mama?`, steps: [`${base} * ${factor} = ${result}`] },
        { expression: `V malej krabici je ${base} kociek. Vo veľkej je ${factor}-krát viac kociek. Koľko kociek je vo veľkej krabici?`, steps: [`${base} * ${factor} = ${result}`] },
    ]);
    return wordProblem(template.expression, result, template.steps);
};

// --- Multi-step (shopping with change) ---
const buildMultiStepShopping = (settings: Constraints): Problem => {
    const maxOperand = Math.min(10, settings.maxMulOperand ?? settings.maxOneNumberInMul ?? 10);
    const count = randomInt(2, Math.min(5, maxOperand));
    const price = randomInt(2, Math.min(9, maxOperand));
    const spent = count * price;
    const start = spent + randomInt(5, 30);
    const result = start - spent;
    const template = randomChoice([
        {
            expression: `Anna mala ${start} eur. Kúpila si ${count} knihy po ${price} eur. Koľko eur jej zostalo?`,
            steps: [`${count} * ${price} = ${spent}`, `${start} - ${spent} = ${result}`],
        },
        {
            expression: `Peter mal ${start} eur. Kúpil ${count} pier po ${price} eur. Koľko eur mu zostalo?`,
            steps: [`${count} * ${price} = ${spent}`, `${start} - ${spent} = ${result}`],
        },
        {
            expression: `V pokladni bolo ${start} mincí. Roztriedili sme ich do ${count} kôpok po ${price}, zvyšok ostal v pokladni. Koľko mincí ostalo v pokladni?`,
            steps: [`${count} * ${price} = ${spent}`, `${start} - ${spent} = ${result}`],
        },
    ]);
    return wordProblem(template.expression, result, template.steps);
};

const buildMultiStepGroups = (settings: Constraints): Problem => {
    const maxOperand = Math.min(10, settings.maxMulOperand ?? settings.maxOneNumberInMul ?? 10);
    const groups = randomInt(2, Math.min(6, maxOperand));
    const perGroup = randomInt(3, Math.min(9, maxOperand));
    const total = groups * perGroup;
    const subset = randomInt(2, Math.max(2, total - 2));
    const result = total - subset;
    const template = randomChoice([
        {
            expression: `V škole je ${groups} tried po ${perGroup} žiakov. Z nich ${subset} ide na výlet. Koľko žiakov nejde na výlet?`,
            steps: [`${groups} * ${perGroup} = ${total}`, `${total} - ${subset} = ${result}`],
        },
        {
            expression: `Včera bolo na trhu ${groups} stánkov a v každom mali po ${perGroup} jabĺk. ${subset} jabĺk sa predalo. Koľko ich zostalo?`,
            steps: [`${groups} * ${perGroup} = ${total}`, `${total} - ${subset} = ${result}`],
        },
    ]);
    return wordProblem(template.expression, result, template.steps);
};

// --- Units (money, time, length) ---
const buildUnitsMoney = (settings: Constraints): Problem => {
    const maxOperand = Math.min(10, settings.maxMulOperand ?? settings.maxOneNumberInMul ?? 10);
    const count = randomInt(2, Math.min(9, maxOperand));
    const price = randomInt(2, Math.min(12, maxOperand));
    const result = count * price;
    const template = randomChoice([
        { expression: `Auto v obchode stojí ${price} eur. Koľko eur zaplatím za ${count} áut?`, steps: [`${count} * ${price} = ${result}`] },
        { expression: `Jedna zmrzlina stojí ${price} eur. Koľko eur stojí ${count} zmrzlín?`, steps: [`${count} * ${price} = ${result}`] },
        { expression: `Lístok do kina stojí ${price} eur. Koľko eur stojí ${count} lístkov?`, steps: [`${count} * ${price} = ${result}`] },
    ]);
    return wordProblem(template.expression, result, template.steps);
};

const buildUnitsTime = (): Problem => {
    if (Math.random() < 0.5) {
        const hours = randomInt(2, 9);
        const result = hours * 60;
        return wordProblem(
            `Hodina má 60 minút. Koľko minút trvá ${hours} hodín?`,
            result,
            [`${hours} * 60 = ${result}`],
        );
    }
    const days = randomInt(2, 7);
    const result = days * 24;
    return wordProblem(
        `Deň má 24 hodín. Koľko hodín trvá ${days} dní?`,
        result,
        [`${days} * 24 = ${result}`],
    );
};

const buildUnitsLength = (): Problem => {
    if (Math.random() < 0.5) {
        const meters = randomInt(2, 9);
        const result = meters * 100;
        return wordProblem(
            `Jeden meter má 100 centimetrov. Koľko centimetrov je ${meters} metrov?`,
            result,
            [`${meters} * 100 = ${result}`],
        );
    }
    const km = randomInt(2, 9);
    const result = km * 1000;
    return wordProblem(
        `Jeden kilometer má 1000 metrov. Koľko metrov je ${km} kilometrov?`,
        result,
        [`${km} * 1000 = ${result}`],
    );
};

const buildGrade4SavingsProblem = (): Problem => {
    const price = randomInt(18, 45) * 10;
    const saved = price - randomInt(4, 12) * 10;
    const dailyPay = randomChoice([5, 10, 20]);
    const missing = price - saved;
    const result = Math.ceil(missing / dailyPay);

    return wordProblem(
        `Teo si chce kúpiť kolobežku za ${price} eur. Už má nasporených ${saved} eur. Za jeden deň brigády zarobí ${dailyPay} eur. Najmenej koľko dní musí pracovať, aby mal dosť peňazí?`,
        result,
        [`${price} - ${saved} = ${missing}`, `${missing} : ${dailyPay} = ${result}`],
        'multistep',
    );
};

const buildGrade4ProductionProblem = (): Problem => {
    const january = randomInt(1200, 3800);
    const febMore = randomInt(120, 480);
    const marLess = randomInt(180, 900);
    const february = january + febMore;
    const march = january - marLess;
    const result = january + february + march;

    return wordProblem(
        `Vo firme vyrobili v januári ${january} bicyklov, vo februári o ${febMore} bicyklov viac ako v januári a v marci o ${marLess} bicyklov menej ako v januári. Koľko bicyklov vyrobili spolu za prvé tri mesiace?`,
        result,
        [`${january} + ${febMore} = ${february}`, `${january} - ${marLess} = ${march}`, `${january} + ${february} + ${march} = ${result}`],
        'multistep',
    );
};

const buildGrade4SeatsProblem = (): Problem => {
    const seatsPerCompartment = randomChoice([6, 8]);
    const knights = randomInt(12, 28);
    const giants = randomInt(2, 6);
    const giantSeats = randomInt(2, 3);
    const occupiedSeats = knights + giants * giantSeats;
    const result = Math.ceil(occupiedSeats / seatsPerCompartment);

    return wordProblem(
        `Kupé vo vlaku má ${seatsPerCompartment} sedadiel. Rytier zaberie jedno sedadlo, obor zaberie ${giantSeats} sedadlá. Koľko kupé obsadí spolu ${knights} rytierov a ${giants} obri?`,
        result,
        [`${giants} * ${giantSeats} = ${giants * giantSeats}`, `${knights} + ${giants * giantSeats} = ${occupiedSeats}`, `${occupiedSeats} : ${seatsPerCompartment} = ${result} zvyšok ${occupiedSeats % seatsPerCompartment}`],
        'multistep',
    );
};

const buildGrade4WeeksProblem = (): Problem => {
    const totalDays = randomChoice([28, 30, 31]);
    const remainingDays = randomInt(1, 6);
    const completedDays = totalDays - remainingDays;
    const result = Math.floor(completedDays / 7);

    return wordProblem(
        `Filip si dal záväzok, že bude ${totalDays} dní každé ráno cvičiť. Chýbajú mu posledné ${remainingDays} dni. Koľko celých týždňov už cvičil?`,
        result,
        [`${totalDays} - ${remainingDays} = ${completedDays}`, `${completedDays} : 7 = ${result} zvyšok ${completedDays % 7}`],
        'units',
    );
};

const buildGrade4SquarePerimeterProblem = (): Problem => {
    const side = randomInt(4, 25);
    const perimeter = side * 4;

    return wordProblem(
        `Detské ihrisko má tvar štvorca, ktorého obvod je ${perimeter} m. Koľko metrov meria strana tohto štvorcového ihriska?`,
        side,
        [`${perimeter} : 4 = ${side}`],
        'units',
    );
};

const buildGrade4FractionGroupProblem = (): Problem => {
    const third = randomInt(3, 12);
    const total = third * 3;
    const result = total - third;

    return wordProblem(
        `Na programátorský krúžok chodí ${total} detí. Tretinu z nich tvoria dievčatá. Koľko chlapcov chodí na krúžok?`,
        result,
        [`${total} : 3 = ${third}`, `${total} - ${third} = ${result}`],
        'multistep',
    );
};

const buildGrade4YearProblem = (): Problem => {
    const birthYear = randomInt(1200, 1900);
    const elapsedYears = randomInt(80, 650);
    const result = birthYear + elapsedYears;

    return wordProblem(
        `Ján sa narodil v roku ${birthYear}. V ktorom roku uplynulo ${elapsedYears} rokov od jeho narodenia?`,
        result,
        [`${birthYear} + ${elapsedYears} = ${result}`],
        'addition',
    );
};

const buildGrade4OperationChainProblem = (): Problem => {
    const result = randomInt(1500, 4500);
    const sub = randomInt(300, 900);
    const add = randomInt(700, 1800);
    const hidden = result + sub - add;

    return wordProblem(
        `Ktoré číslo patrí do modrého krúžku? Najprv k nemu pripočítame ${add}, potom odpočítame ${sub} a dostaneme ${result}.`,
        hidden,
        [`${result} + ${sub} = ${result + sub}`, `${result + sub} - ${add} = ${hidden}`],
        'multistep',
    );
};

const buildGrade4DigitRiddleProblem = (): Problem => {
    const thousands = 3;
    const hundreds = 8;
    const units = 1;
    const digitSum = randomInt(14, 21);
    const tens = digitSum - thousands - hundreds - units;
    const result = thousands * 1000 + hundreds * 100 + tens * 10 + units;

    return wordProblem(
        `Eliškine šťastné číslo je štvorciferné. Na mieste tisícok má číslicu ${thousands}, na mieste stoviek najväčšiu párnu číslicu, na mieste jednotiek najmenšiu nepárnu číslicu a súčet všetkých číslic je ${digitSum}. Ktoré číslo je Eliškine šťastné číslo?`,
        result,
        [`Najväčšia párna číslica je ${hundreds}.`, `Najmenšia nepárna číslica je ${units}.`, `${digitSum} - ${thousands} - ${hundreds} - ${units} = ${tens}`, `Číslo je ${result}.`],
        'multistep',
    );
};

const buildGrade4KomparoInspiredWordProblem = (): Problem => randomChoice([
    buildGrade4SavingsProblem,
    buildGrade4ProductionProblem,
    buildGrade4SeatsProblem,
    buildGrade4WeeksProblem,
    buildGrade4SquarePerimeterProblem,
    buildGrade4FractionGroupProblem,
    buildGrade4YearProblem,
    buildGrade4OperationChainProblem,
    buildGrade4DigitRiddleProblem,
])();

const railwayProblem = (settings: Constraints): Problem => {
    if (isAdvancedGrade(settings)) {
        const divide = Math.random() < 0.5;
        const [wagons, boxes] = tablePair(settings, divide);
        const total = wagons * boxes;
        const cars = wagons + (wagons < 5 ? ' vagóny' : ' vagónov');
        if (isUpperPrimary(settings)) {
            const extra = randomInt(5, Math.min(24, total - 3));
            if (divide) return wordProblem(
                `Na stanici je ${total + extra} debien. V sklade nechajú ${extra} debien a zvyšok rovnomerne naložia na ${cars}. Koľko debien bude v každom vagóne?`,
                boxes, [`${total + extra} - ${extra} = ${total}`, `${total} : ${wagons} = ${boxes}`], 'multistep');
            return wordProblem(
                `Nákladný vlak má ${cars}. Každý vezie ${boxes} ${boxes < 5 ? 'debny' : 'debien'}. Na prvej stanici vyložia ${extra} debien. Koľko ich zostane vo vlaku?`,
                total - extra, [`${wagons} * ${boxes} = ${total}`, `${total} - ${extra} = ${total - extra}`], 'multistep');
        }
        if (divide) return wordProblem(
            `Na stanici rozdelili ${total} balíkov rovnomerne na ${cars}. Koľko balíkov je v jednom vagóne?`,
            boxes, [`${total} : ${wagons} = ${boxes}`], 'division');
        return wordProblem(
            `Vlak má ${cars}. V každom sedí ${boxes} ${boxes < 5 ? 'deti' : 'detí'}. Koľko detí cestuje vlakom spolu?`,
            total, [`${wagons} * ${boxes} = ${total}`], 'multiplication');
    }
    const subtract = Math.random() < 0.5;
    const {left, right, result} = subtract ? generateSubtractionOperands(settings) : generateAdditionOperands(settings);
    const children = left === 1 ? 'dieťa' : left >= 2 && left < 5 ? 'deti' : 'detí';
    return subtract
        ? wordProblem(`Vlak vezie ${left} ${children}. Na stanici ${right} ${right === 1 ? 'dieťa vystúpi' : right < 5 ? 'deti vystúpia' : 'detí vystúpi'}. Koľko detí zostane vo vlaku?`,
            result, [`${left} - ${right} = ${result}`], 'subtraction')
        : wordProblem(`V prvom vagóne ${left >= 2 && left < 5 ? 'sedia' : 'sedí'} ${left} ${children} a v druhom ${right}. Koľko detí sedí v oboch vagónoch spolu?`,
            result, [`${left} + ${right} = ${result}`], 'addition');
};

const generateWordProblem = (settings: Constraints): Problem => {
    if (settings.railwayStory) return railwayProblem(settings);
    const possibleTopics = settings.schoolTopics?.filter(topic => topic !== 'word_problem' && topic !== 'indian_division' && topic !== 'indian_multiplication') ?? [];
    const topic = possibleTopics.length ? randomChoice(possibleTopics) : pickWordProblemFallbackTopic(settings);
    const multiplicationTable = getMultiplicationTableFromTopic(topic);

    if (settings.schoolGrade === 'grade5') {
        const packs = randomInt(12, 38);
        const size = randomChoice([6,7,8,9,12,16,24]);
        const total = packs * size;
        const used = randomInt(15, total-15);
        const teams = randomChoice([3,4,6,7,8,9]);
        const perTeam = randomInt(13,49);
        return randomChoice([
            () => wordProblem(`V sklade je ${packs} balení po ${size} zošitov. Škola rozdá ${used} zošitov. Koľko zostane?`,
                total-used,[`${packs} * ${size} = ${total}`,`${total} - ${used} = ${total-used}`],'multistep'),
            () => wordProblem(`Z ${teams*perTeam+used} bodov si rozhodca nechal ${used} ako rezervu. Ostatné rozdelil rovnako medzi ${teams} tímov. Koľko bodov získal každý tím?`,
                perTeam,[`${teams*perTeam+used} - ${used} = ${teams*perTeam}`,`${teams*perTeam} : ${teams} = ${perTeam}`],'multistep'),
            buildGrade4ProductionProblem, buildGrade4OperationChainProblem,
        ])();
    }

    // Advanced variants for grade3+
    if (isAdvancedGrade(settings) && Math.random() < 0.35) {
        if ((topic === 'addition' || topic === 'subtraction') && settings.allowedOperations.some(op => op === '+' || op === '-')) {
            try { return buildComparisonAddSub(settings); } catch { /* fall through */ }
        }
        if (topic === 'multiplication' || multiplicationTable !== null) {
            return buildComparisonMul(settings);
        }
    }

    // Multi-step + units for grade4+
    if (isUpperPrimary(settings)) {
        const roll = Math.random();
        if (settings.schoolGrade === 'grade4' && roll < 0.55) return buildGrade4KomparoInspiredWordProblem();
        if (roll < 0.67) return buildMultiStepShopping(settings);
        if (roll < 0.76) return buildMultiStepGroups(settings);
        if (roll < 0.80) return buildUnitsMoney(settings);
        if (roll < 0.85) return buildUnitsTime();
        if (roll < 0.90) return buildUnitsLength();
    } else if (settings.schoolGrade === 'grade3') {
        const roll = Math.random();
        if (roll < 0.18) return buildUnitsMoney(settings);
    }

    if (topic === 'subtraction') {
        const { left, right, result } = generateSubtractionOperands(settings);
        const template = buildSimpleSubtraction(left, right, result);
        return wordProblem(template.expression, result, template.steps);
    }

    if (topic === 'multiplication' || multiplicationTable !== null) {
        const maxOperand = settings.maxMulOperand ?? settings.maxOneNumberInMul;
        const left = multiplicationTable ?? randomInt(2, Math.min(10, maxOperand));
        const right = randomInt(2, Math.min(10, maxOperand));
        const result = left * right;
        const template = buildSimpleMultiplication(left, right, result);
        return wordProblem(template.expression, result, template.steps);
    }

    if (topic === 'division') {
        const divisor = settings.allowedDivisionDivisors?.length ? randomChoice(settings.allowedDivisionDivisors) : randomInt(2, settings.maxDivisor);
        const quotient = randomInt(2, settings.maxDivisionResult ?? 10);
        const dividend = divisor * quotient;
        const template = buildSimpleDivision(dividend, divisor, quotient);
        return wordProblem(template.expression, quotient, template.steps);
    }

    const { left, right, result } = generateAdditionOperands(settings);
    const template = buildSimpleAddition(left, right, result);
    return wordProblem(template.expression, result, template.steps);
};

const pickRoundTensOperand = (limit: number) => {
    const maxTens = Math.floor(limit / 10);
    if (maxTens <= 0) return 10;
    return randomInt(1, maxTens) * 10;
};

const shouldCrossTensInAddition = (left: number, right: number) =>
    (left % 10) + (right % 10) >= 10;

const shouldCrossTensInSubtraction = (left: number, right: number) =>
    (left % 10) < (right % 10);

// Use the same two positive parts in both directions. Enumerating from a random
// offset also handles tight bounds without a lucky draw in a retry loop.
const schoolParts = (settings:Constraints, subtract:boolean) => {
    const max = settings.maxSumResult;
    const limit = Math.min(max-2,Math.max(2,settings.maxSecondOperand ?? max));
    const mode = settings.allowRoundTensOperand ? 'non_crossing' : settings.crossingTensMode ?? 'any';
    const offset = randomInt(2,limit);
    let alternative: {left:number;right:number;result:number} | undefined;
    let best = -1;
    for(let i=0;i<limit-1;i++){
        const b = 2+(offset-2+i)%(limit-1);
        if(settings.allowRoundTensOperand && subtract && b%10!==0) continue;
        const size=max-b-1;
        const start=randomInt(0,size-1);
        for(let j=0;j<size;j++){
            const a=2+(start+j)%size;
            if(settings.allowRoundTensOperand && a%10!==0 && b%10!==0) continue;
            const crosses=shouldCrossTensInAddition(a,b);
            if(mode!=='any' && crosses!==(mode==='crossing')) continue;
            const candidate=subtract?{left:a+b,right:b,result:a}:{left:a,right:b,result:a+b};
            const roundExercise = settings.allowRoundTensOperand && Math.min(a,b)>=10 && Math.max(a,b)>=12;
            if(roundExercise || suitableCalculation(settings.schoolGrade,'+',a,b)) return candidate;
            const score=Math.min(a,b)*2+Number(a%10!==0 && b%10!==0);
            if(score>best){
                best=score;
                alternative=candidate;
            }
        }
    }
    if(alternative) return alternative;
    throw new Error('Zvýš rozsah alebo zmeň nastavenie prechodu cez desiatku.');
};

// Two single-digit parts with a real second step, e.g. 8 + 5 or 13 − 5.
function firstGradeBridge(settings: Constraints, subtract: boolean) {
    if (settings.schoolGrade !== 'grade1' || settings.crossingTensMode !== 'crossing'
        || settings.maxSumResult <= 10 || settings.maxSecondOperand === 1 || settings.allowRoundTensOperand) return;
    const right = randomInt(2, Math.min(9, settings.maxSecondOperand ?? 9));
    const part = randomInt(11 - right, Math.min(9, settings.maxSumResult - right));
    return subtract ? { left: part + right, right, result: part } : { left: part, right, result: part + right };
}

const generateAdditionOperands = (settings: Constraints) => {
    if (settings.schoolGrade && settings.schoolGrade !== 'grade1') return schoolParts(settings,false);
    const bridge = firstGradeBridge(settings, false);
    if (bridge) return bridge;
    const maxValue = settings.maxSumResult;
    const crossingMode = settings.schoolGrade === 'grade1' ? 'non_crossing' : settings.crossingTensMode ?? (settings.allowCrossingTens ? 'any' : 'non_crossing');
    const restrictToRoundTens = settings.allowRoundTensOperand ?? false;

    const maxRight = settings.maxSecondOperand ?? maxValue;

    for (let attempt = 0; attempt < 100; attempt++) {
        let left = randomInt(1, Math.max(1, maxValue - 1));
        let right = randomInt(1, Math.max(1, Math.min(maxValue - left, maxRight)));

        if (restrictToRoundTens) {
            if (Math.random() < 0.5) {
                right = pickRoundTensOperand(Math.min(maxValue - left, maxRight));
            } else {
                left = pickRoundTensOperand(maxValue - 1);
                right = randomInt(1, Math.max(1, Math.min(maxValue - left, maxRight)));
            }
        } else if (settings.allowRoundTensOperand && Math.random() < 0.4) {
            if (Math.random() < 0.5) {
                right = pickRoundTensOperand(Math.min(maxValue - left, maxRight));
            } else {
                left = pickRoundTensOperand(maxValue - 1);
                right = randomInt(1, Math.max(1, Math.min(maxValue - left, maxRight)));
            }
        }

        if (left + right > maxValue || right <= 0) continue;
        if (restrictToRoundTens && left % 10 !== 0 && right % 10 !== 0) continue;

        const crosses = shouldCrossTensInAddition(left, right) && !(settings.schoolGrade === 'grade1' && left + right === 10);
        if (crossingMode === 'crossing' && !crosses) continue;
        if (crossingMode === 'non_crossing' && crosses) continue;

        return { left, right, result: left + right };
    }

    throw new Error("Could not generate addition operands.");
};

const generateSubtractionOperands = (settings: Constraints) => {
    if (settings.schoolGrade && settings.schoolGrade !== 'grade1') return schoolParts(settings,true);
    const bridge = firstGradeBridge(settings, true);
    if (bridge) return bridge;
    const maxValue = settings.maxSumResult;
    const crossingMode = settings.schoolGrade === 'grade1' ? 'non_crossing' : settings.crossingTensMode ?? (settings.allowCrossingTens ? 'any' : 'non_crossing');
    const restrictToRoundTens = settings.allowRoundTensOperand ?? false;

    const maxRight = settings.maxSecondOperand ?? maxValue;

    for (let attempt = 0; attempt < 100; attempt++) {
        const left = randomInt(1, maxValue);
        let right = randomInt(1, Math.min(left, maxRight));

        if (restrictToRoundTens) {
            right = Math.min(left, maxRight, pickRoundTensOperand(Math.min(left, maxRight)));
        } else if (settings.allowRoundTensOperand && Math.random() < 0.4) {
            right = Math.min(left, maxRight, pickRoundTensOperand(Math.min(left, maxRight)));
        }

        if (right <= 0 || left - right < 0) continue;
        if (restrictToRoundTens && right % 10 !== 0) continue;

        const crosses = shouldCrossTensInSubtraction(left, right);
        if (crossingMode === 'crossing' && !crosses) continue;
        if (crossingMode === 'non_crossing' && crosses) continue;

        return { left, right, result: left - right };
    }

    throw new Error("Could not generate subtraction operands.");
};

function multiplicationFact(factor: number, other: number, missing: boolean, fixedTable = true): Problem {
    const swap = fixedTable && Math.random() < 0.5;
    const [left, right] = swap ? [other, factor] : [factor, other];
    const total = left * right;
    if (missing) {
        const hideLeft = fixedTable ? swap : Math.random() < 0.5;
        return createProblem(
            hideLeft ? `? * ${right} = ${total}` : `${left} * ? = ${total}`,
            hideLeft ? left : right,
            { type: 'missing_multiplication', known: hideLeft ? right : left, total, hideLeft },
        );
    }
    return createProblem(`${left} * ${right}`, total, { type: 'multiplication', left, right });
}

const generateSingleOperationProblem = (settings: Constraints): Problem => {
    const allowedOperations = settings.allowedOperations.filter(op => ['+', '-', '*', '/'].includes(op));
    if (allowedOperations.length === 0) {
        throw new Error("No supported operations configured.");
    }

    let attempts = 0;
    while (attempts < 100) {
        attempts++;
        const op = randomChoice(allowedOperations);
        const missingMode = resolveMissingMode(settings);
        const generateMissing = missingMode === 'only' || (missingMode === 'mixed' && Math.random() < 0.5);

        if (op === '*') {
            const tables = settings.allowedMultiplicationTables?.length
                ? settings.allowedMultiplicationTables
                : undefined;
            const maxOperand = settings.maxMulOperand ?? settings.maxOneNumberInMul;
            const tableLimit = maxOperand;
            const [tableOperand,otherOperand] = settings.schoolGrade && settings.schoolGrade !== 'grade1'
                ? tablePair(settings,false)
                : [tables?.length ? randomChoice(tables) : null, randomInt(1, tableLimit)];
            const factor = tableOperand ?? randomInt(1, tableLimit);
            if (factor * otherOperand > settings.maxMulProduct) continue;
            return multiplicationFact(factor, otherOperand, generateMissing, tableOperand !== null);
        }

        if (op === '/') {
            const divisors = settings.allowedDivisionDivisors?.length
                ? settings.allowedDivisionDivisors
                : undefined;
            const [divisor,quotient] = settings.schoolGrade && settings.schoolGrade !== 'grade1'
                ? tablePair(settings,true)
                : [divisors?.length ? randomChoice(divisors) : randomInt(1, settings.maxDivisor), randomInt(1, settings.maxDivisionResult ?? 10)];
            const dividend = divisor * quotient;

            if (divisor > settings.maxDivisor) continue;
            if (generateMissing) {
                const hideDividend = Math.random() < 0.5;
                return createProblem(
                    hideDividend ? `? / ${divisor} = ${quotient}` : `${dividend} / ? = ${quotient}`,
                    hideDividend ? dividend : divisor,
                    hideDividend
                        ? { type: 'missing_division', variant: 'dividend', known: divisor, quotient }
                        : { type: 'missing_division', variant: 'divisor', known: dividend, quotient },
                );
            }
            return createProblem(`${dividend} / ${divisor}`, quotient, { type: 'division', dividend, divisor });
        }

        if (op === '+') {
            const { left, right, result } = generateAdditionOperands(settings);
            if (generateMissing) {
                const hideLeft = Math.random() < 0.5;
                return createProblem(
                    hideLeft ? `? + ${right} = ${result}` : `${left} + ? = ${result}`,
                    hideLeft ? left : right,
                    { type: 'missing_addition', known: hideLeft ? right : left, total: result, hideLeft },
                );
            }
            return createProblem(`${left} + ${right}`, result, { type: 'addition', left, right });
        }

        if (op === '-') {
            const { left, right, result } = generateSubtractionOperands(settings);
            if (!settings.allowNegativeResult && result < 0) continue;
            if (generateMissing) {
                const hideLeft = Math.random() < 0.5;
                return createProblem(
                    hideLeft ? `? - ${right} = ${result}` : `${left} - ? = ${result}`,
                    hideLeft ? left : right,
                    hideLeft
                        ? { type: 'missing_subtraction', variant: 'minuend', known: right, result }
                        : { type: 'missing_subtraction', variant: 'subtrahend', known: left, result },
                );
            }
            return createProblem(`${left} - ${right}`, result, { type: 'subtraction', left, right });
        }
    }

    throw new Error("Could not generate a valid single-operation problem.");
};

// Simplified evaluator for generation phase
const evaluateExpressionSimple = (expr: string): number => {
    // safe eval for generation check - we trust our generator output to be safe
    // replacing x with * just in case, though we use * for internal
    try {
        return Function(`"use strict"; return (${expr})`)();
    } catch {
        return 0;
    }
};



// Expose root building for internal usage if needed, or just rely on generateProblem
// We need 'root' in generateProblem now. Refactoring generateExpression to return root or moving logic up.
// I will move logic up in generateProblem.

type Node = {
    type: 'op' | 'num';
    value?: number;
    op?: MathOperation;
    left?: Node;
    right?: Node;
    valueResult?: number; // Cached result of this subtree
};

const collectLeaves = (node: Node, leaves: Node[]) => {
    if (node.type === 'num') {
        leaves.push(node);
    }
    if (node.left) collectLeaves(node.left, leaves);
    if (node.right) collectLeaves(node.right, leaves);
};

// === buildTree helpers ===
// buildTree je orchestrátor — vyberie operáciu, alokuje rozpočet uzlov a deleguje
// na per-operáciu helpery (buildAdditionRight, ...). Helpery vedia, ako overiť
// constraints typu maxSumResult / crossingTens / requireIntegerDivision.

const computeLeftMax = (
    op: MathOperation,
    maxValueLimit: number | undefined,
    leftBudget: number,
    rightBudget: number,
): number | undefined => {
    if (maxValueLimit === undefined) return undefined;
    if (op === '+') {
        // left + right <= max, right >= rightBudget (každý uzol prispieva aspoň 1)
        const leftMax = maxValueLimit - rightBudget;
        if (leftMax < leftBudget) throw new Error('Impossible alloc');
        return leftMax;
    }
    return maxValueLimit;
};

const buildAdditionRight = (
    settings: Constraints,
    leftNode: Node,
    rightBudget: number,
    maxValueLimit: number | undefined,
): Node | null => {
    const valLeft = leftNode.valueResult!;
    const maxVal = (maxValueLimit ?? settings.maxSumResult) - valLeft;
    if (maxVal < rightBudget) return null;

    for (let k = 0; k < 5; k++) {
        try {
            const r = buildTree(settings, rightBudget, maxVal);
            if (!settings.allowCrossingTens) {
                if (Math.floor(valLeft / 10) !== Math.floor((valLeft + r.valueResult!) / 10)) continue;
            }
            return r;
        } catch { /* try another right subtree */ }
    }
    return null;
};

const buildSubtractionRight = (
    settings: Constraints,
    leftNode: Node,
    rightBudget: number,
    maxValueLimit: number | undefined,
): Node | null => {
    const valLeft = leftNode.valueResult!;
    const maxVal = settings.allowNegativeResult ? 9999 : valLeft;

    for (let k = 0; k < 5; k++) {
        try {
            const r = buildTree(settings, rightBudget, maxVal);
            if (!settings.allowCrossingTens) {
                if (Math.floor(valLeft / 10) !== Math.floor((valLeft - r.valueResult!) / 10)) continue;
            }
            const res = valLeft - r.valueResult!;
            if (maxValueLimit !== undefined && res > maxValueLimit) continue;
            if (!settings.allowNegativeResult && res < 0) continue;
            return r;
        } catch { /* try another right subtree */ }
    }
    return null;
};

const buildMultiplicationRight = (
    settings: Constraints,
    leftNode: Node,
    rightBudget: number,
    maxValueLimit: number | undefined,
): Node | null => {
    const valLeft = leftNode.valueResult!;
    const productLimit = Math.floor((maxValueLimit ?? settings.maxMulProduct) / (valLeft === 0 ? 1 : valLeft));
    try {
        return buildTree(settings, rightBudget, Math.min(productLimit, settings.maxOneNumberInMul));
    } catch {
        return null;
    }
};

const buildDivisionRight = (
    settings: Constraints,
    leftNode: Node,
    rightBudget: number,
): Node | null => {
    const valLeft = leftNode.valueResult!;
    try {
        const r = buildTree(settings, rightBudget, settings.maxDivisor);
        if (r.valueResult === 0) return null;
        if (settings.requireIntegerDivision && valLeft % r.valueResult! !== 0) return null;
        return r;
    } catch {
        return null;
    }
};

const isTrivialMulOrDiv = (op: MathOperation, leftNode: Node, rightNode: Node, maxNodesBudget: number) =>
    (op === '*' || op === '/') &&
    (leftNode.valueResult === 1 || rightNode.valueResult === 1) &&
    maxNodesBudget <= 4;

const combineNode = (op: MathOperation, leftNode: Node, rightNode: Node): Node => {
    const valLeft = leftNode.valueResult!;
    const valRight = rightNode.valueResult!;
    let res = 0;
    switch (op) {
        case '+': res = valLeft + valRight; break;
        case '-': res = valLeft - valRight; break;
        case '*': res = valLeft * valRight; break;
        case '/': res = valLeft / valRight; break;
    }
    return { type: 'op', op, left: leftNode, right: rightNode, valueResult: res };
};

const buildTree = (settings: Constraints, maxNodesBudget: number, maxValueLimit?: number): Node => {
    if (maxNodesBudget <= 1) return generateLeaf(settings, maxValueLimit);

    const realOps = settings.allowedOperations.filter(o => o !== '()');
    if (realOps.length === 0) return generateLeaf(settings, maxValueLimit);

    const selectedOp = randomChoice(realOps);

    let leftBudget: number;
    let rightBudget: number;
    if (!settings.allowParentheses && selectedOp !== '+') {
        // Bez zátvoriek vynútime ľavú asociativitu — pravý uzol je list
        rightBudget = 1;
        leftBudget = maxNodesBudget - 1;
    } else {
        leftBudget = randomInt(1, maxNodesBudget - 1);
        rightBudget = maxNodesBudget - leftBudget;
    }

    const maxRetries = maxNodesBudget > 5 ? 5 : 10;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            const leftMax = computeLeftMax(selectedOp, maxValueLimit, leftBudget, rightBudget);
            const leftNode = buildTree(settings, leftBudget, leftMax);

            let rightNode: Node | null = null;
            if (selectedOp === '+') rightNode = buildAdditionRight(settings, leftNode, rightBudget, maxValueLimit);
            else if (selectedOp === '-') rightNode = buildSubtractionRight(settings, leftNode, rightBudget, maxValueLimit);
            else if (selectedOp === '*') rightNode = buildMultiplicationRight(settings, leftNode, rightBudget, maxValueLimit);
            else if (selectedOp === '/') rightNode = buildDivisionRight(settings, leftNode, rightBudget);

            if (!rightNode) continue;
            if (isTrivialMulOrDiv(selectedOp, leftNode, rightNode, maxNodesBudget)) continue;

            return combineNode(selectedOp, leftNode, rightNode);
        } catch { /* retry whole iteration */ }
    }

    throw new Error('Retry');
};

// ... (Rest of file - specifically buildTreeWithLimit assumes standard buildTree)
// We replace buildTreeWithLimit usages with direct buildTree calls that now support the limit.

const treeToString = (node: Node, hiddenNode?: Node): string => {
    if (node === hiddenNode) return '?';

    if (node.type === 'num') return node.value!.toString();
    const l = treeToString(node.left!, hiddenNode);
    const r = treeToString(node.right!, hiddenNode);

    // Precedence: * / > + -
    const pParent = precedence(node.op!);
    const pLeft = node.left!.type === 'op' ? precedence(node.left!.op!) : 99;
    const pRight = node.right!.type === 'op' ? precedence(node.right!.op!) : 99;

    let lStr = l;
    let rStr = r;

    // Logic: If child op has lower precedence than current op, wrap child.
    if (pLeft < pParent) lStr = `(${l})`;
    if (pRight <= pParent && node.op !== '+') rStr = `(${r})`; // Logic for strict parsing (e.g. - or /)
    if (node.op === '*' || node.op === '/') {
        if (pRight < pParent) rStr = `(${r})`;
    }

    return `${lStr} ${node.op} ${rStr}`;
};

const precedence = (op: string) => {
    if (op === '*' || op === '/') return 2;
    if (op === '+' || op === '-') return 1;
    return 0;
};

// Helper for leaf generation
const generateLeaf = (settings: Constraints, maxValueLimit?: number): Node => {
    let max = maxValueLimit;

    // If no specific limit, use global
    if (max === undefined) {
        if (settings.allowedOperations.includes('+') || settings.allowedOperations.includes('-')) {
            max = settings.maxSumResult;
        } else if (settings.allowedOperations.includes('*')) {
            max = settings.maxOneNumberInMul;
        } else if (settings.allowedOperations.includes('/')) {
            max = settings.maxDivisor;
        } else {
            max = 10;
        }
    }

    // Heuristics to keep numbers interesting but valid
    if (max > settings.maxSumResult && (settings.allowedOperations.includes('+'))) max = settings.maxSumResult;

    if (!max || max < 1) max = 1;

    // Favor larger numbers, but respect limit
    const val = randomIntBiased(1, max);
    return { type: 'num', value: val, valueResult: val };
};

// We don't need buildTreeWithLimit anymore, remove it or alias it
// But generateProblem calls buildTree.
// We need to keep generateProblem intact.
