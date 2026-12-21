import { INDIAN_MULTIPLICATION_TOPIC } from './indianMultiplication';
import type { ErrorDiagnosisCode, Problem, ProblemMetadata } from './types';
import { getProblemMetadata } from './problemMetadata';
import { normalizeRomanAnswer, romanToArabic } from './romanNumerals';

export interface HintStrategy {
    id: string;
    title: string;
    text: string;
}

export interface ProblemExplanation {
    topic: string;
    hint: string;
    hints?: HintStrategy[];
    steps: string[];
    recommendation: string;
}

export interface AnswerDiagnosis {
    code: ErrorDiagnosisCode;
    title: string;
    message: string;
}

const formatExpression = (expression: string) => expression.replace(/\*/g, '×').replace(/\//g, '÷');

export const toNumericAnswer = (answer: number | string) => {
    if (typeof answer === 'number') return Number.isNaN(answer) ? null : answer;
    const normalized = answer.trim().toLowerCase();
    if (normalized === 'áno' || normalized === 'ano' || normalized === 'prvý' || normalized === 'prvy') return 1;
    if (normalized === 'nie' || normalized === 'druhý' || normalized === 'druhy') return 0;
    if (!/^-?(?:\d+|\d+[,.]\d+)$/.test(normalized)) return null;
    const parsed = Number(normalized.replace(',', '.'));
    return Number.isNaN(parsed) ? null : parsed;
};

// Zlomková odpoveď príde ako reťazec "čitateľ/menovateľ" (napr. "15/60").
export const parseFractionAnswer = (answer: number | string): { num: number; den: number } | null => {
    if (typeof answer !== 'string') return null;
    const match = answer.trim().match(/^(\d+)\/(\d+)$/);
    if (!match) return null;
    const num = Number(match[1]);
    const den = Number(match[2]);
    if (den === 0) return null;
    return { num, den };
};

// Správne je akékoľvek ekvivalentné vyjadrenie: 1/4 = 2/8 = 15/60 (porovnáme krížovým násobením).
export const isFractionAnswerCorrect = (expectedNum: number, expectedDen: number, answer: number | string): boolean => {
    const parsed = parseFractionAnswer(answer);
    if (!parsed) return false;
    return parsed.num * expectedDen === parsed.den * expectedNum;
};

export const isAnswerCorrect = (problem: Problem, userAnswer: number | string): boolean => {
    const metadata = getProblemMetadata(problem);
    if (metadata?.type === 'fraction_answer') {
        return isFractionAnswerCorrect(metadata.numerator, metadata.denominator, userAnswer);
    }
    if (metadata?.type === 'arabic_to_roman') {
        return typeof userAnswer === 'string' && normalizeRomanAnswer(userAnswer) === metadata.roman;
    }

    if (metadata?.type === 'roman_to_arabic' && typeof userAnswer === 'string') {
        const parsedRoman = romanToArabic(userAnswer);
        if (parsedRoman !== null) return parsedRoman === metadata.value;
    }

    const answer = toNumericAnswer(userAnswer);
    if (answer === null) return false;

    if (metadata?.type === 'divisor_request') {
        return Number.isInteger(answer) && answer > 1 && (!metadata.proper || answer < metadata.number) && metadata.number % answer === 0;
    }

    return Math.abs(answer - problem.result) < 0.001;
};

// === Hint text builders (legacy fallbacks; primary path uses HintStrategy[]) ===

const additionHint = (left: number, right: number) => {
    if ((left % 10) + (right % 10) >= 10) {
        const toTen = 10 - (left % 10);
        if (toTen > 0 && toTen < right) {
            return `Skús doplniť ${left} najprv do najbližšej desiatky. Z ${right} použi ${toTen} a zvyšok dopočítaj potom.`;
        }
    }
    return `Spočítaj najprv jednotky a potom skontroluj, či výsledok nie je väčší ako ${left + right}.`;
};

const subtractionHint = (left: number, right: number) => {
    if ((left % 10) < (right % 10)) {
        const toTen = left % 10;
        const rest = right - toTen;
        if (toTen > 0 && rest > 0) {
            return `Skús odčítať po častiach: najprv ${toTen}, aby si sa dostal na desiatku, potom ešte ${rest}.`;
        }
    }
    return `Predstav si ${left} predmetov a odober ${right}. Výsledok musí byť menší alebo rovnaký ako ${left}.`;
};

const buildAdditionSteps = (left: number, right: number) => {
    const result = left + right;
    const toTen = 10 - (left % 10);

    if ((left % 10) + (right % 10) >= 10 && toTen > 0 && toTen < right) {
        const rest = right - toTen;
        return [
            `${left} + ${right}`,
            `${left} + ${toTen} = ${left + toTen}`,
            `${left + toTen} + ${rest} = ${result}`,
            `Výsledok je ${result}.`,
        ];
    }

    return [
        `${left} + ${right}`,
        `Spočítame spolu ${left} a ${right}.`,
        `Výsledok je ${result}.`,
    ];
};

const buildSubtractionSteps = (left: number, right: number) => {
    const result = left - right;
    const toTen = left % 10;

    if ((left % 10) < (right % 10) && toTen > 0 && right > toTen) {
        const rest = right - toTen;
        return [
            `${left} - ${right}`,
            `${left} - ${toTen} = ${left - toTen}`,
            `${left - toTen} - ${rest} = ${result}`,
            `Výsledok je ${result}.`,
        ];
    }

    return [
        `${left} - ${right}`,
        `Od ${left} odoberieme ${right}.`,
        `Výsledok je ${result}.`,
    ];
};

// === Strategy generators (multi-hint flow) ===

const additionStrategies = (left: number, right: number): HintStrategy[] => {
    const strategies: HintStrategy[] = [];
    const crosses = (left % 10) + (right % 10) >= 10;

    if (crosses) {
        const toTen = 10 - (left % 10);
        if (toTen > 0 && toTen < right) {
            const rest = right - toTen;
            strategies.push({
                id: 'cross_decompose_right',
                title: 'Cez desiatku',
                text: `Rozdeľ ${right} na ${toTen} a ${rest}. Najprv ${left} + ${toTen} = ${left + toTen}, potom pripočítaj ${rest}.`,
            });
        }
        if (Math.abs(left - right) <= 2 && Math.min(left, right) >= 3) {
            const smaller = Math.min(left, right);
            const diff = Math.abs(left - right);
            if (diff === 0) {
                strategies.push({
                    id: 'double',
                    title: 'Cez dvojicu',
                    text: `${smaller} + ${smaller} si môžeš zapamätať ako dvojicu: ${smaller * 2}.`,
                });
            } else {
                strategies.push({
                    id: 'near_double',
                    title: 'Cez dvojicu',
                    text: `Spomeň si na ${smaller} + ${smaller} = ${smaller * 2}. Potom pripočítaj ${diff}.`,
                });
            }
        }
        if (left < right) {
            strategies.push({
                id: 'commute',
                title: 'Vymeň poradie',
                text: `${left} + ${right} sa rovná ${right} + ${left}. Skús počítať od väčšieho čísla — niekedy je to ľahšie.`,
            });
        }
    } else {
        strategies.push({
            id: 'simple_add',
            title: 'Po jednotkách',
            text: left < 10 && right < 10 ? (right === 1 ? `Ktoré číslo je hneď za číslom ${left}?` : `Začni na čísle ${left}. Pripočítaj ${right} po jednom.`) : 'Spočítaj jednotky a desiatky zvlášť. Potom si výsledok skontroluj odhadom.',
        });
    }

    return strategies;
};

const subtractionStrategies = (left: number, right: number): HintStrategy[] => {
    const strategies: HintStrategy[] = [];
    const crosses = (left % 10) < (right % 10);

    if (crosses) {
        const toTen = left % 10;
        const rest = right - toTen;
        if (toTen > 0 && rest > 0) {
            strategies.push({
                id: 'cross_decompose_left',
                title: 'Cez desiatku',
                text: `Rozdeľ ${right} na ${toTen} a ${rest}. Najprv odober ${toTen} (zostane ${left - toTen}), potom odober ešte ${rest}.`,
            });
        }
        strategies.push({
            id: 'count_up',
            title: 'Doplnenie zhora',
            text: `Namiesto odčítania si polož otázku: ${right} + ? = ${left}. Koľko treba pripočítať k ${right}, aby si dostal ${left}?`,
        });
        const k = 10 - (right % 10);
        if (k > 0 && k < 10 && (right + k) <= left + k) {
            strategies.push({
                id: 'equal_addition',
                title: 'Rovnaké pridanie',
                text: `Pridaj k obom číslam ${k}: ${left} − ${right} sa rovná ${left + k} − ${right + k}. Pravá strana je teraz desiatka, odčítanie je ľahšie.`,
            });
        }
    } else {
        strategies.push({
            id: 'simple_sub',
            title: 'Po jednotkách',
            text: 'Odčítaj jednotky a desiatky zvlášť. Výsledok musí byť menší alebo rovný prvému číslu.',
        });
    }

    return strategies;
};

const multiplicationStrategies = (left: number, right: number): HintStrategy[] => {
    const strategies: HintStrategy[] = [];
    strategies.push({
        id: 'mul_table',
        title: 'Rad násobilky',
        text: `Spomeň si na rad násobilky čísla ${left} alebo ${right}.`,
    });

    const harder = Math.max(left, right);
    const easier = Math.min(left, right);
    if (harder >= 6 && harder <= 10 && easier >= 2) {
        strategies.push({
            id: 'mul_decompose_via_5',
            title: 'Rozklad cez 5',
            text: `${harder} rozdeľ na 5 + ${harder - 5}. Najprv vypočítaj ${easier} × 5, potom ${easier} × ${harder - 5} a obe časti spočítaj.`,
        });
    }
    if (left !== right) {
        strategies.push({
            id: 'mul_commute',
            title: 'Vymeň poradie',
            text: `${left} × ${right} sa rovná ${right} × ${left}. Skús si ten rad, ktorý ti ide lepšie.`,
        });
    }

    return strategies;
};

const divisionStrategies = (left: number, right: number): HintStrategy[] => {
    const strategies: HintStrategy[] = [];
    strategies.push({
        id: 'div_inverse',
        title: 'Cez násobenie',
        text: `Hľadaj číslo, ktoré po vynásobení ${right} dá ${left}. Spomeň si na rad násobilky ${right}.`,
    });
    if (left <= 50 && right >= 2) {
        strategies.push({
            id: 'div_count',
            title: 'Koľkokrát sa zmestí',
            text: `Pýtaj sa: koľkokrát sa ${right} zmestí do ${left}? Postupne odčítavaj ${right}, kým sa dostaneš na 0.`,
        });
    }
    return strategies;
};

// === explainProblem ===

const explainStandardWordProblem = (problem: Problem): ProblemExplanation => ({
    topic: 'slovna uloha',
    hint: 'Najprv si povedz, čo v úlohe pribúda, ubúda, opakuje sa alebo sa delí na rovnaké časti.',
    steps: problem.steps.length ? [...problem.steps, `Odpoveď je ${problem.result}.`] : [`Odpoveď je ${problem.result}.`],
    recommendation: 'Precvič premenu textu na príklad a podčiarkovanie dôležitých čísel.',
});

const explainByMetadata = (problem: Problem, metadata: ProblemMetadata): ProblemExplanation => {
    switch (metadata.type) {
        case 'indian_multiplication':
            return {
                topic: INDIAN_MULTIPLICATION_TOPIC,
                hint: 'Vynásob číslice v bunkách a sčítaj po diagonálach sprava doľava.',
                steps: problem.steps,
                recommendation: 'Precvič zápis čiastkových súčinov a prenos po diagonálach.',
            };
        case 'addition': {
            const { left, right } = metadata;
            const hints = additionStrategies(left, right);
            return {
                topic: (left % 10) + (right % 10) >= 10 ? 'scitanie s prechodom cez desiatku' : 'scitanie',
                hint: hints[0]?.text ?? additionHint(left, right),
                hints,
                steps: buildAdditionSteps(left, right),
                recommendation: 'Precvič sčítanie a kontrolu výsledku odhadom.',
            };
        }
        case 'subtraction': {
            const { left, right } = metadata;
            const hints = subtractionStrategies(left, right);
            return {
                topic: (left % 10) < (right % 10) ? 'odcitanie s prechodom cez desiatku' : 'odcitanie',
                hint: hints[0]?.text ?? subtractionHint(left, right),
                hints,
                steps: buildSubtractionSteps(left, right),
                recommendation: 'Precvič odčítanie po častiach.',
            };
        }
        case 'multiplication': {
            const { left, right } = metadata;
            const hints = multiplicationStrategies(left, right);
            return {
                topic: 'nasobenie',
                hint: hints[0]?.text ?? `Násobenie znamená ${right}-krát zobrať číslo ${left}.`,
                hints,
                steps: [
                    `${left} × ${right}`,
                    `${left} zoberieme ${right}-krát.`,
                    `${left} × ${right} = ${left * right}`,
                ],
                recommendation: 'Precvič konkrétnu násobilku a kontrolu delením.',
            };
        }
        case 'division': {
            const { dividend, divisor } = metadata;
            const hints = divisionStrategies(dividend, divisor);
            return {
                topic: 'delenie',
                hint: hints[0]?.text ?? `Hľadaj číslo, ktoré po vynásobení ${divisor} dá ${dividend}.`,
                hints,
                steps: [
                    `${dividend} : ${divisor}`,
                    `Pýtame sa: koľkokrát sa ${divisor} zmestí do ${dividend}?`,
                    `${dividend} : ${divisor} = ${dividend / divisor}`,
                ],
                recommendation: 'Precvič delenie ako opačnú operáciu k násobeniu.',
            };
        }
        case 'missing_addition': {
            const { known, total } = metadata;
            return {
                topic: 'doplnovacka pri scitani',
                hint: `Hľadáme číslo, ktoré doplní ${known} do ${total}. Môžeš počítať ${total} − ${known}.`,
                steps: [
                    `${known} + ? = ${total}`,
                    `Chýbajúce číslo nájdeme opačnou operáciou: ${total} − ${known}.`,
                    `${total} − ${known} = ${total - known}`,
                    `Chýba ${total - known}.`,
                ],
                recommendation: 'Precvič dopĺňanie do výsledku a vzťah medzi sčítaním a odčítaním.',
            };
        }
        case 'missing_subtraction': {
            if (metadata.variant === 'minuend') {
                const { known: subtrahend, result } = metadata;
                return {
                    topic: 'doplnovacka pri odcitani',
                    hint: `Hľadáme pôvodné číslo. Keď po odčítaní ${subtrahend} zostane ${result}, pôvodné číslo získaš sčítaním.`,
                    steps: [
                        `? − ${subtrahend} = ${result}`,
                        `Pôvodné číslo je ${result} + ${subtrahend}.`,
                        `${result} + ${subtrahend} = ${result + subtrahend}`,
                        `Chýba ${result + subtrahend}.`,
                    ],
                    recommendation: 'Precvič vzťah medzi odčítaním a kontrolou sčítaním.',
                };
            }
            const { known: left, result } = metadata;
            return {
                topic: 'doplnovacka pri odcitani',
                hint: `Hľadáme, koľko treba odobrať z ${left}, aby zostalo ${result}. Počítaj ${left} − ${result}.`,
                steps: [
                    `${left} − ? = ${result}`,
                    `Chýbajúce číslo je rozdiel medzi ${left} a ${result}.`,
                    `${left} − ${result} = ${left - result}`,
                    `Chýba ${left - result}.`,
                ],
                recommendation: 'Precvič odčítanie ako hľadanie rozdielu.',
            };
        }
        case 'missing_multiplication': {
            const { known, total, hideLeft } = metadata;
            const leftDisplay = hideLeft ? '?' : known;
            const rightDisplay = hideLeft ? known : '?';
            return {
                topic: 'doplnovacka pri nasobeni',
                hint: `Hľadáme činiteľ. Použi opačnú operáciu: ${total} : ${known}.`,
                steps: [
                    `${leftDisplay} × ${rightDisplay} = ${total}`,
                    `${total} : ${known} = ${total / known}`,
                    `Chýba ${total / known}.`,
                ],
                recommendation: 'Precvič násobilku spolu s delením ako opačnou operáciou.',
            };
        }
        case 'missing_division': {
            if (metadata.variant === 'dividend') {
                const { known: divisor, quotient } = metadata;
                return {
                    topic: 'doplnovacka pri deleni',
                    hint: `Hľadáme delenec. Použi násobenie: ${quotient} × ${divisor}.`,
                    steps: [
                        `? : ${divisor} = ${quotient}`,
                        `${quotient} × ${divisor} = ${quotient * divisor}`,
                        `Chýba ${quotient * divisor}.`,
                    ],
                    recommendation: 'Precvič kontrolu delenia násobením.',
                };
            }
            const { known: dividend, quotient } = metadata;
            return {
                topic: 'doplnovacka pri deleni',
                hint: `Hľadáme deliteľ. Použi delenie ${dividend} : ${quotient}.`,
                steps: [
                    `${dividend} : ? = ${quotient}`,
                    `${dividend} : ${quotient} = ${dividend / quotient}`,
                    `Chýba ${dividend / quotient}.`,
                ],
                recommendation: 'Precvič vzťah delenec, deliteľ a podiel.',
            };
        }
        case 'order_operations': {
            return {
                topic: 'poradie operacii',
                hint: `Rozdeľ príklad ${formatExpression(problem.expression)} na menšie kroky a dodrž poradie operácií.`,
                steps: [`${formatExpression(problem.expression)} = ${problem.result}`],
                recommendation: 'Precvič poradie operácií a zápis medzikrokov.',
            };
        }
        case 'divisibility': {
            const { number, divisor } = metadata;
            const divisible = number % divisor === 0;
            return {
                topic: 'delitelnost',
                hint: `Hľadaj, či je ${number} násobkom čísla ${divisor}. Odpovedz 1 pre áno alebo 0 pre nie.`,
                steps: [
                    `${number} : ${divisor}`,
                    divisible
                        ? `${number} je násobok čísla ${divisor}.`
                        : `${number} nie je násobok čísla ${divisor}.`,
                    `Správna odpoveď je ${divisible ? 1 : 0}.`,
                ],
                recommendation: 'Precvič násobky a kontrolu deliteľnosti delením alebo násobením.',
            };
        }
        case 'multiple_request': {
            const { order, base } = metadata;
            return {
                topic: 'nasobky a delitele',
                hint: `Násobok nájdeš násobením: ${base} × ${order}.`,
                steps: [`${base} × ${order} = ${base * order}`, `Správna odpoveď je ${base * order}.`],
                recommendation: 'Precvič násobky ako výsledky násobenia.',
            };
        }
        case 'divisor_request': {
            const { number } = metadata;
            return {
                topic: 'nasobky a delitele',
                hint: `Deliteľ je číslo, ktorým vieme ${number} vydeliť bezo zvyšku.`,
                steps: problem.steps.length ? problem.steps : [`Hľadaj číslo, ktoré delí ${number} bezo zvyšku.`],
                recommendation: 'Precvič vzťah medzi násobkom a deliteľom.',
            };
        }
        case 'fraction_numerator': {
            const { denominator, numerator } = metadata;
            return {
                topic: 'uvod do zlomkov',
                hint: 'Čitateľ je počet vyfarbených častí. Menovateľ je počet všetkých častí.',
                steps: [
                    `Všetky časti: ${denominator}`,
                    `Vyfarbené časti: ${numerator}`,
                    `Čitateľ je ${numerator}.`,
                ],
                recommendation: 'Precvič rozlišovanie čitateľa a menovateľa.',
            };
        }
        case 'fraction_denominator': {
            const { denominator } = metadata;
            return {
                topic: 'uvod do zlomkov',
                hint: 'Menovateľ hovorí, na koľko rovnakých častí je rozdelený celok.',
                steps: [
                    `Celok je rozdelený na ${denominator} rovnakých častí.`,
                    `Menovateľ je ${denominator}.`,
                ],
                recommendation: 'Precvič rozlišovanie čitateľa a menovateľa.',
            };
        }
        case 'fraction_name': {
            const { label } = metadata;
            const denominator = label === 'polovica' ? 2 : label === 'tretina' ? 3 : 4;
            return {
                topic: 'uvod do zlomkov',
                hint: `${label} pomenúva, na koľko rovnakých častí delíme celok.`,
                steps: [
                    `${label} znamená ${denominator} rovnaké časti.`,
                    `Menovateľ je ${denominator}.`,
                ],
                recommendation: 'Precvič pomenovania polovica, tretina a štvrtina.',
            };
        }
        case 'fraction_compare': {
            const { leftNum, leftDen, rightNum, rightDen } = metadata;
            const result = leftNum * rightDen > rightNum * leftDen ? 1 : 0;
            if (leftDen === rightDen) {
                return {
                    topic: 'porovnavanie zlomkov',
                    hint: `Menovateľ je rovnaký (${leftDen}), preto porovnaj čitateľov ${leftNum} a ${rightNum}.`,
                    steps: [
                        `${leftNum}⁄${leftDen} a ${rightNum}⁄${rightDen} majú rovnaký menovateľ.`,
                        `Väčší čitateľ znamená väčší zlomok.`,
                        result === 1 ? 'Väčší je prvý zlomok.' : 'Väčší je druhý zlomok.',
                    ],
                    recommendation: 'Precvič porovnávanie zlomkov s rovnakým menovateľom.',
                };
            }
            return {
                topic: 'porovnavanie zlomkov',
                hint: `Menovatele sú rôzne. Predstav si oba zlomky ako vyfarbené pruhy a pozri, ktorý zaberá väčšiu časť.`,
                hints: [
                    { id: 'bars', title: 'obrázok', text: `Nakresli dva rovnako dlhé pruhy. Prvý rozdeľ na ${leftDen} častí a vyfarbi ${leftNum}, druhý na ${rightDen} častí a vyfarbi ${rightNum}.` },
                    { id: 'unit', title: 'veľkosť dielika', text: `Čím väčší menovateľ, tým menšie sú dieliky. Porovnaj, ktorý vyfarbený kus je dlhší.` },
                ],
                steps: [
                    `${leftNum}⁄${leftDen} a ${rightNum}⁄${rightDen} majú rôzny menovateľ.`,
                    `Porovnaj ich veľkosť pomocou obrázka (pruhov).`,
                    `${leftNum}⁄${leftDen} ${result === 1 ? '>' : '<'} ${rightNum}⁄${rightDen}, ${result === 1 ? 'väčší je prvý' : 'väčší je druhý'} zlomok.`,
                ],
                recommendation: 'Precvič porovnávanie zlomkov s rôznym menovateľom pomocou obrázka.',
            };
        }
        case 'fraction_of_quantity': {
            const { numerator, denominator, whole } = metadata;
            const perPart = whole / denominator;
            const result = perPart * numerator;
            return {
                topic: 'zlomok z počtu',
                hint: `Najprv celok ${whole} rozdeľ na ${denominator} rovnakých častí. Potom vezmi ${numerator} z nich.`,
                hints: [
                    { id: 'divide', title: 'rozdeľ celok', text: `${whole} : ${denominator} = ${perPart}. Toľko je jedna časť.` },
                    { id: 'take', title: 'vezmi časti', text: numerator === 1 ? `Hľadáme jednu časť, čiže ${perPart}.` : `${perPart} × ${numerator} = ${result}. Toľko je ${numerator} častí.` },
                ],
                steps: [
                    `Celok rozdelíme na ${denominator} rovnakých častí: ${whole} : ${denominator} = ${perPart}.`,
                    numerator === 1 ? `Jedna časť je ${perPart}.` : `Vezmeme ${numerator} časti: ${perPart} × ${numerator} = ${result}.`,
                ],
                recommendation: 'Precvič počítanie zlomku z počtu (najprv deliť, potom násobiť).',
            };
        }
        case 'fraction_of_time': {
            const { numerator, denominator } = metadata;
            const perPart = 60 / denominator;
            const result = perPart * numerator;
            return {
                topic: 'zlomky a čas',
                hint: `Hodina má 60 minút. Rozdeľ 60 na ${denominator} častí a vezmi ${numerator}.`,
                hints: [
                    { id: 'hour', title: 'hodina = 60 min', text: `60 : ${denominator} = ${perPart} minút je jedna ${denominator}-tina hodiny.` },
                    { id: 'take', title: 'vezmi časti', text: numerator === 1 ? `Hľadáme jednu časť, čiže ${perPart} minút.` : `${perPart} × ${numerator} = ${result} minút.` },
                ],
                steps: [
                    `Hodina má 60 minút.`,
                    `60 : ${denominator} = ${perPart} minút je jedna ${denominator}-tina hodiny.`,
                    numerator === 1 ? `Výsledok je ${perPart} minút.` : `${perPart} × ${numerator} = ${result} minút.`,
                ],
                recommendation: 'Precvič premenu zlomku hodiny na minúty.',
            };
        }
        case 'fraction_answer': {
            const { numerator, denominator, context } = metadata;
            if (context === 'share') {
                return {
                    topic: 'egyptské delenie chlebov',
                    hint: `Každý chlieb rozdeľ na toľko častí, koľko je podielnikov (${denominator}).`,
                    hints: [
                        { id: 'den', title: 'menovateľ', text: `Počet podielnikov je menovateľ: ${denominator}.` },
                        { id: 'num', title: 'čitateľ', text: `Počet chlebov je čitateľ: ${numerator}. Každý dostane ${numerator}/${denominator}.` },
                    ],
                    steps: [
                        `Každý chlieb rozdelíme na ${denominator} častí (podľa počtu podielnikov).`,
                        `Z ${numerator} chlebov dostane každý ${numerator}/${denominator} chleba.`,
                    ],
                    recommendation: 'Precvič spravodlivé delenie ako zlomok.',
                };
            }
            if (context === 'decimal') {
                return {
                    topic: 'desatinné čísla a zlomky',
                    hint: `Počet miest za čiarkou určuje menovateľ: jedno miesto → 10, dve miesta → 100.`,
                    hints: [
                        { id: 'den', title: 'menovateľ', text: `Za čiarkou je ${denominator === 10 ? 'jedno miesto → menovateľ 10' : 'viac miest → menovateľ 100'}.` },
                        { id: 'num', title: 'čitateľ', text: `Čitateľ sú cifry za čiarkou: ${numerator}. Zlomok ${numerator}/${denominator} môžeš aj skrátiť.` },
                    ],
                    steps: [
                        `Počet miest za čiarkou určuje menovateľ (${denominator}).`,
                        `Cifry za čiarkou sú čitateľ (${numerator}).`,
                        `Odpoveď je ${numerator}/${denominator}.`,
                    ],
                    recommendation: 'Precvič zápis desatinného čísla ako zlomku.',
                };
            }
            if (context === 'time') {
                return {
                    topic: 'zlomky a čas',
                    hint: `Hodina má 60 minút. Čitateľ je počet minút, menovateľ je 60.`,
                    hints: [
                        { id: 'den', title: 'menovateľ', text: `Celok je celá hodina = 60 minút, takže menovateľ je 60.` },
                        { id: 'num', title: 'čitateľ', text: `Čitateľ je počet minút, čiže ${numerator}. Zlomok ${numerator}/60 môžeš aj skrátiť.` },
                    ],
                    steps: [
                        `Celok je 60 minút → menovateľ 60.`,
                        `Počet minút je čitateľ → ${numerator}.`,
                        `Odpoveď je ${numerator}/60 (alebo skrátene).`,
                    ],
                    recommendation: 'Precvič zapísanie času ako zlomku hodiny.',
                };
            }
            return {
                topic: 'časť celku',
                hint: `Menovateľ je počet všetkých častí, čitateľ je počet vybraných častí.`,
                hints: [
                    { id: 'den', title: 'menovateľ', text: `Spočítaj všetky rovnaké časti: ${denominator}. To je menovateľ.` },
                    { id: 'num', title: 'čitateľ', text: `Spočítaj vybrané časti: ${numerator}. To je čitateľ.` },
                ],
                steps: [
                    `Všetkých rovnakých častí je ${denominator} → menovateľ.`,
                    `Vybraných častí je ${numerator} → čitateľ.`,
                    `Odpoveď je ${numerator}/${denominator}.`,
                ],
                recommendation: 'Precvič zápis časti celku ako zlomku.',
            };
        }
        case 'decimal_from_fraction': {
            const { numerator, denominator, value } = metadata;
            const decimalStr = String(Math.round(value * 1000) / 1000).replace('.', ',');
            return {
                topic: 'zlomok na desatinné číslo',
                hint: `Uprav zlomok na desatiny (menovateľ 10) alebo stotiny (menovateľ 100).`,
                hints: [
                    { id: 'widen', title: 'na desatiny/stotiny', text: `${numerator}⁄${denominator} rozšír alebo vydeľ tak, aby menovateľ bol 10 alebo 100.` },
                    { id: 'write', title: 'zápis', text: `Čitateľ nad 10 sú desatiny, nad 100 stotiny. Výsledok je ${decimalStr}.` },
                ],
                steps: [
                    `Zlomok ${numerator}⁄${denominator} uprav na desatiny alebo stotiny.`,
                    `Výsledok je ${decimalStr}.`,
                ],
                recommendation: 'Precvič premenu zlomku na desatinné číslo.',
            };
        }
        case 'decimal_place': {
            const { value, unit, count, direction } = metadata;
            const decimalStr = String(Math.round(value * 1000) / 1000).replace('.', ',');
            return {
                topic: 'rozklad desatinného čísla',
                hint: unit === 'desatiny'
                    ? `Desatiny sú prvé miesto za desatinnou čiarkou.`
                    : `Stotiny sú dve miesta za desatinnou čiarkou.`,
                steps: direction === 'to_decimal'
                    ? [`${count} ${unit === 'desatiny' ? 'desatín' : 'stotín'} = ${count}/${unit === 'desatiny' ? 10 : 100}.`, `Desatinným číslom je to ${decimalStr}.`]
                    : [`${decimalStr} má za čiarkou cifry, ktoré hovoria ${unit}.`, `${decimalStr} = ${count} ${unit === 'desatiny' ? 'desatín' : 'stotín'}.`],
                recommendation: 'Precvič rozklad desatinného čísla na desatiny a stotiny.',
            };
        }
        case 'decimal_compare': {
            const { leftLabel, rightLabel, leftValue, rightValue } = metadata;
            const result = leftValue > rightValue ? 1 : 0;
            return {
                topic: 'porovnávanie desatinných čísel',
                hint: `Pozor na pascu: viac cifier neznamená väčšie číslo. Porovnaj hodnoty na rovnakom počte miest.`,
                hints: [
                    { id: 'align', title: 'rovnaké miesta', text: `Dopíš nuly, aby mali rovnako veľa desatinných miest, napr. 0,3 = 0,30.` },
                    { id: 'convert', title: 'prevod', text: `Zlomok si premeň na desatinné číslo a potom porovnaj.` },
                ],
                steps: [
                    `Porovnaj ${leftLabel} a ${rightLabel} na rovnakom počte desatinných miest.`,
                    result === 1 ? `Väčšie je prvé číslo ${leftLabel}.` : `Väčšie je druhé číslo ${rightLabel}.`,
                ],
                recommendation: 'Precvič porovnávanie desatinných čísel a zlomkov.',
            };
        }
        case 'decimal_order': {
            const { options, correctIndex, extreme } = metadata;
            const letter = String.fromCharCode(65 + correctIndex);
            return {
                topic: 'usporiadanie čísel',
                hint: `Porovnaj všetky tri čísla. Zlomky si môžeš premeniť na desatinné.`,
                steps: [
                    `Premeň zlomky na desatinné a porovnaj.`,
                    `${extreme === 'smallest' ? 'Najmenšie' : 'Najväčšie'} je ${options[correctIndex].label} — možnosť ${letter}.`,
                ],
                recommendation: 'Precvič usporiadanie desatinných čísel a zlomkov.',
            };
        }
        case 'decimal_sequence': {
            const { terms, step, answer } = metadata;
            const dec = (v: number) => String(Math.round(v * 1000) / 1000).replace('.', ',');
            return {
                topic: 'desatinné postupnosti',
                hint: `Zisti, o koľko sa čísla menia, a pripočítaj ten istý krok.`,
                steps: [
                    `Rozdiel medzi susednými číslami je ${dec(step)}.`,
                    `${dec(terms[terms.length - 1])} + ${dec(step)} = ${dec(answer)}.`,
                ],
                recommendation: 'Precvič postupnosti s desatinným krokom.',
            };
        }
        case 'decimal_number_line': {
            const { step, mark } = metadata;
            const dec = (v: number) => String(Math.round(v * 1000) / 1000).replace('.', ',');
            return {
                topic: 'číselná os',
                hint: `Zisti, po koľko je os rozdelená, a spočítaj dieliky po značku.`,
                steps: [
                    `Jeden dielik je ${dec(step)}.`,
                    `Značka je na čísle ${dec(mark)}.`,
                ],
                recommendation: 'Precvič čítanie desatinných čísel z číselnej osi.',
            };
        }
        case 'decimal_arithmetic': {
            const { left, right, op, result, context } = metadata;
            const dec = (v: number) => (context === 'money' ? v.toFixed(2) : String(Math.round(v * 1000) / 1000)).replace('.', ',');
            return {
                topic: context === 'money' ? 'počítanie s peniazmi' : 'sčítanie a odčítanie desatinných',
                hint: `Desatinné čísla sčítavaj/odčítavaj pod sebou — čiarku pod čiarku.`,
                hints: [
                    { id: 'align', title: 'čiarka pod čiarku', text: `Zapíš čísla pod seba tak, aby boli desatinné čiarky nad sebou.` },
                    { id: 'calc', title: 'výpočet', text: `${dec(left)} ${op === '+' ? '+' : '−'} ${dec(right)} = ${dec(result)}${context === 'money' ? ' €' : ''}.` },
                ],
                steps: [
                    `Zarovnaj desatinné čiarky pod seba.`,
                    `${dec(left)} ${op === '+' ? '+' : '−'} ${dec(right)} = ${dec(result)}${context === 'money' ? ' €' : ''}.`,
                ],
                recommendation: 'Precvič sčítanie a odčítanie desatinných čísel.',
            };
        }
        case 'cube_plan_count': {
            const { grid, question } = metadata;
            const total = grid.flat().reduce((a, b) => a + b, 0);
            const max = Math.max(...grid.flat());
            const columns = grid.flat().filter(v => v > 0).length;
            if (question === 'total') {
                return {
                    topic: 'telesá z kociek',
                    hint: `Číslo v políčku hovorí, koľko kociek je na sebe. Spočítaj všetky čísla.`,
                    steps: [`Sčítaj čísla zo všetkých políčok.`, `Spolu je ${total} kociek.`],
                    recommendation: 'Precvič počítanie kociek z podlažného plánu.',
                };
            }
            if (question === 'max') {
                return {
                    topic: 'telesá z kociek',
                    hint: `Najvyšší stĺpec je políčko s najväčším číslom.`,
                    steps: [`Nájdi najväčšie číslo v pláne.`, `Najvyšší stĺpec má ${max} kociek.`],
                    recommendation: 'Precvič čítanie podlažného plánu.',
                };
            }
            return {
                topic: 'telesá z kociek',
                hint: `Stĺpec je každé políčko, kde je aspoň jedna kocka.`,
                steps: [`Spočítaj políčka s číslom väčším ako 0.`, `Teleso stojí na ${columns} stĺpcoch.`],
                recommendation: 'Precvič čítanie podlažného plánu.',
            };
        }
        case 'cube_solid_count': {
            const { grid } = metadata;
            const total = grid.flat().reduce((a, b) => a + b, 0);
            return {
                topic: 'telesá z kociek',
                hint: `Číslo v políčku pôdorysu hovorí, koľko kociek je v danom stĺpci na sebe. Spočítaj tieto počty.`,
                steps: [`Sčítaj čísla vo všetkých políčkach pôdorysu.`, `Spolu má teleso ${total} kociek.`],
                recommendation: 'Precvič počítanie kociek po stĺpcoch.',
            };
        }
        case 'coin_equation': {
            const { leftValues, knownOnRight, unknownCount, unit, answer } = metadata;
            const leftSum = leftValues.reduce((a, b) => a + b, 0);
            const rightKnown = knownOnRight.reduce((a, b) => a + b, 0);
            const net = leftSum - rightKnown;
            return {
                topic: 'mincové rovnice',
                hint: `Zisti, koľko ${unit} pripadá na neznáme, a rozdeľ to medzi ${unknownCount} rovnaké.`,
                hints: [
                    rightKnown > 0
                        ? { id: 'move', title: 'odober známe', text: `Od ľavej strany (${leftSum}) odober známe vpravo (${rightKnown}): zostane ${net} ${unit} na neznáme.` }
                        : { id: 'sum', title: 'spočítaj vľavo', text: `Vľavo je spolu ${leftSum} ${unit}.` },
                    { id: 'divide', title: 'rozdeľ', text: `${net} : ${unknownCount} = ${answer} ${unit} na jednu neznámu.` },
                ],
                steps: [
                    rightKnown > 0 ? `Obe strany zmenši o známe mince vpravo: zostane ${net} ${unit} = ${unknownCount} neznámych.` : `Vľavo je spolu ${net} ${unit}.`,
                    `${net} : ${unknownCount} = ${answer} ${unit} má jedna neznáma.`,
                ],
                recommendation: 'Precvič mincové rovnice (koľko pripadá na jednu neznámu).',
            };
        }
        case 'coin_payment': {
            const { amount, variant, exactCount, answer } = metadata;
            if (variant === 'fewest') {
                return {
                    topic: 'platenie mincami',
                    hint: `Ber vždy najväčšiu mincu, ktorá sa ešte zmestí (50, 20, 10, 5, 2, 1 c).`,
                    steps: [`Postupne ber najväčšie mince.`, `${amount} c sa dá zaplatiť ${answer} mincami.`],
                    recommendation: 'Precvič platenie najmenším počtom mincí.',
                };
            }
            return {
                topic: 'platenie mincami',
                hint: `Najmenej treba toľko mincí ako pri najväčších minciach, najviac ${amount} (samé 1 c).`,
                steps: [
                    `Zisti najmenší počet mincí a porovnaj s ${exactCount}.`,
                    answer === 1 ? `${amount} c sa práve ${exactCount} mincami dá.` : `${amount} c sa práve ${exactCount} mincami nedá.`,
                ],
                recommendation: 'Precvič, koľkými mincami sa dá zaplatiť suma.',
            };
        }
        case 'egyptian_decompose': {
            const { numerator, denominator, options, correctIndex } = metadata;
            const letter = String.fromCharCode(65 + correctIndex);
            return {
                topic: 'egyptský rozklad zlomku',
                hint: `Egypťania písali zlomky ako súčet jednotkových zlomkov (s čitateľom 1).`,
                steps: [
                    `Hľadaj súčet jednotkových zlomkov, ktorý sa rovná ${numerator}/${denominator}.`,
                    `Správny je ${options[correctIndex]} (možnosť ${letter}).`,
                ],
                recommendation: 'Precvič rozklad zlomku na jednotkové zlomky.',
            };
        }
        case 'number_line_read': {
            const { answer } = metadata;
            return {
                topic: 'čítanie z číselnej osi',
                hint: `Jeden dielik na osi je 1. Od olabelovaného čísla odrátaj alebo prirátaj dieliky po šípku.`,
                steps: [
                    `Každý dielik medzi čiarkami znamená 1.`,
                    `Spočítaj dieliky od známeho čísla po šípku.`,
                    `Pri šípke je číslo ${answer}.`,
                ],
                recommendation: 'Precvič čítanie hodnôt z číselnej osi.',
            };
        }
        case 'cube_match': {
            const { correctIndex } = metadata;
            const letter = String.fromCharCode(65 + correctIndex);
            return {
                topic: 'podlažný plán telesa',
                hint: `V pláne je v každom políčku toľko, koľko kociek je na sebe v danom stĺpci.`,
                steps: [`Pre každý stĺpec telesa zisti výšku a porovnaj s plánmi.`, `Správny je plán ${letter}.`],
                recommendation: 'Precvič priradenie podlažného plánu k telesu.',
            };
        }
        case 'fraction_equal_parts': {
            const { parts, correctIndex } = metadata;
            const letter = String.fromCharCode(65 + correctIndex);
            return {
                topic: 'rovnaké časti',
                hint: `Na ${parts} rovnakých častí znamená, že všetky kúsky musia byť rovnako veľké.`,
                steps: [
                    `Zlomok vzniká len z rovnako veľkých častí.`,
                    `Porovnaj veľkosť kúskov v každom obrázku.`,
                    `Správny je obrázok ${letter} — má ${parts} rovnakých častí.`,
                ],
                recommendation: 'Precvič rozpoznávanie rozdelenia na rovnaké časti.',
            };
        }
        case 'number_comparison': {
            const { variant, left, right } = metadata;
            const rel = left > right ? '>' : '<';
            const isLargerVariant = variant === 'larger';
            const winner = isLargerVariant ? Math.max(left, right) : Math.min(left, right);
            return {
                topic: 'porovnavanie cisel',
                hint: isLargerVariant
                    ? `Hľadáme väčšie číslo. Predstav si obe na číselnej osi alebo porovnaj cifry zľava.`
                    : `Hľadáme menšie číslo. Predstav si obe na číselnej osi alebo porovnaj cifry zľava.`,
                steps: [
                    `${left} ${rel} ${right}`,
                    `${isLargerVariant ? 'Väčšie' : 'Menšie'} je ${winner}.`,
                ],
                recommendation: 'Precvič porovnávanie čísel cez číselnú os a porovnávanie cifier zľava.',
            };
        }
        case 'rounding': {
            const { value, place } = metadata;
            const lower = Math.floor(value / place) * place;
            const upper = lower + place;
            const rounded = (value - lower) >= place / 2 ? upper : lower;
            return {
                topic: 'zaokruhlovanie',
                hint: `Pozri sa, ku ktorej ${place === 1000 ? 'tisícke' : place === 100 ? 'stovke' : 'desiatke'} je ${value} bližšie. Ak je rozdiel rovnaký, zaokrúhli nahor.`,
                steps: [
                    `Najbližšie ${place === 1000 ? 'tisícky' : place === 100 ? 'stovky' : 'desiatky'}: ${lower} a ${upper}.`,
                    `Rozdiel od ${lower} je ${value - lower}, od ${upper} je ${upper - value}.`,
                    `Bližšia hodnota je ${rounded}.`,
                ],
                recommendation: 'Precvič zaokrúhľovanie pomocou číselnej osi.',
            };
        }
        case 'unit_conversion': {
            const { from, to, value, result } = metadata;
            const factorMap: Record<string, number> = {
                'm->cm': 100,
                'm->dm': 10,
                'dm->cm': 10,
                'km->m': 1000,
                'kg->g': 1000,
                'l->ml': 1000,
                'l->dl': 10,
                'dl->ml': 100,
                'h->min': 60,
                'eur->cent': 100,
                'cm->m': 100,
                'dm->m': 10,
                'cm->dm': 10,
                'm->km': 1000,
                'g->kg': 1000,
                'ml->l': 1000,
                'dl->l': 10,
                'ml->dl': 100,
                'min->h': 60,
            };
            const key = `${from}->${to}`;
            const factor = factorMap[key] ?? 1;
            const isMultiply = ['m->cm', 'm->dm', 'dm->cm', 'km->m', 'kg->g', 'l->ml', 'l->dl', 'dl->ml', 'h->min', 'eur->cent'].includes(key);
            return {
                topic: 'jednotky',
                hint: isMultiply
                    ? `1 ${from} sa rovná ${factor} ${to}. Vypočítaj ${value} × ${factor}.`
                    : `${factor} ${from} sa rovná 1 ${to}. Vypočítaj ${value} : ${factor}.`,
                steps: isMultiply
                    ? [`1 ${from} = ${factor} ${to}`, `${value} × ${factor} = ${result}`]
                    : [`${factor} ${from} = 1 ${to}`, `${value} : ${factor} = ${result}`],
                recommendation: 'Precvič si vzťahy medzi jednotkami: 1 m = 10 dm = 100 cm, 1 km = 1000 m, 1 kg = 1000 g, 1 l = 10 dl = 1000 ml.',
            };
        }
        case 'unit_conversion_sum': {
            const { terms, to, result } = metadata;
            return {
                topic: 'jednotky',
                hint: `Premeň každú časť na ${to} a potom ich sčítaj.`,
                steps: [
                    ...terms.map(term => `${term.value} ${term.unit} premeň na ${to}`),
                    `Sčítaj všetky premenené hodnoty: ${result} ${to}.`,
                ],
                recommendation: 'Precvič skladané prevody tak, že najprv všetko prepíšeš do jednej jednotky a až potom sčítaš.',
            };
        }
        case 'roman_to_arabic': {
            const { roman, value } = metadata;
            return {
                topic: 'rimske cislice',
                hint: `Rozlož ${roman} zľava doprava. Väčšie značky sa sčítavajú, dvojice ako IV alebo IX znamenajú odčítanie.`,
                steps: [`${roman} = ${value}`],
                recommendation: 'Precvič hodnoty I, V, X, L, C a pravidlo odčítania pri IV, IX, XL, XC.',
            };
        }
        case 'arabic_to_roman': {
            const { value, roman } = metadata;
            return {
                topic: 'rimske cislice',
                hint: `Rozlož ${value} na desiatky, päťky a jednotky. Potom ich zapíš rímskymi značkami.`,
                steps: [`${value} = ${roman}`],
                recommendation: 'Precvič prevod arabských čísel na rímske po častiach.',
            };
        }
        case 'indian_division': {
            const indian = problem.indianDivision;
            if (!indian) break;
            return {
                topic: 'indicke delenie',
                hint: `V aktuálnom kroku deľ iba vyznačenú časť delenca číslom ${indian.divisor}. Zapíš jednu číslicu výsledku a zvyšok.`,
                steps: [
                    `${indian.dividend} : ${indian.divisor}`,
                    ...indian.steps.map(step => `${step.partialDividend} : ${indian.divisor} = ${step.quotientDigit}, zvyšok ${step.remainder}`),
                    `Celý výsledok je ${indian.quotient}, zvyšok ${indian.remainder}.`,
                ],
                recommendation: 'Precvič delenie po krokoch a zápis zvyšku pri každej číslici.',
            };
        }
        case 'long_division': {
            const long = problem.longDivision;
            if (!long) break;
            return {
                topic: 'klasicke delenie',
                hint: `V aktuálnom kroku deľ ${long.steps[0]?.partialDividend ?? ''} : ${long.divisor}. Zapíš cifru pod čiaru, mínus súčin a znesieme ďalšiu cifru.`,
                steps: [
                    `${long.dividend} : ${long.divisor}`,
                    ...long.steps.map(step => `${step.partialDividend} : ${long.divisor} = ${step.quotientDigit}, mínus ${step.quotientDigit * long.divisor}, zvyšok ${step.remainder}`),
                    `Celý výsledok je ${long.quotient}${long.remainder ? `, zvyšok ${long.remainder}` : ''}.`,
                ],
                recommendation: 'Precvič si zápis pod čiarou: cifra do podielu, mínus súčin, znesenie ďalšej cifry.',
            };
        }
        case 'word_problem':
            return explainStandardWordProblem(problem);
    }

    return {
        topic: problem.expression.includes('(') || /[*/].*[+-]|[+-].*[*/]/.test(problem.expression) ? 'poradie operacii' : 'zmiesany priklad',
        hint: `Rozdeľ príklad ${formatExpression(problem.expression)} na menšie kroky a dodrž poradie operácií.`,
        steps: [`${formatExpression(problem.expression)} = ${problem.result}`],
        recommendation: 'Precvič poradie operácií a zápis medzikrokov.',
    };
};

export const explainProblem = (problem: Problem): ProblemExplanation => {
    if (problem.kind === 'word_problem') return explainStandardWordProblem(problem);

    const metadata = getProblemMetadata(problem);
    if (metadata) return explainByMetadata(problem, metadata);

    return {
        topic: problem.expression.includes('(') || /[*/].*[+-]|[+-].*[*/]/.test(problem.expression) ? 'poradie operacii' : 'zmiesany priklad',
        hint: `Rozdeľ príklad ${formatExpression(problem.expression)} na menšie kroky a dodrž poradie operácií.`,
        steps: [`${formatExpression(problem.expression)} = ${problem.result}`],
        recommendation: 'Precvič poradie operácií a zápis medzikrokov.',
    };
};

export const getProblemTopic = (problem: Problem) => explainProblem(problem).topic;

const TOPIC_LABELS: Record<string, string> = {
    'scitanie': 'sčítanie',
    'scitanie s prechodom cez desiatku': 'sčítanie s prechodom cez desiatku',
    'odcitanie': 'odčítanie',
    'odcitanie s prechodom cez desiatku': 'odčítanie s prechodom cez desiatku',
    'nasobenie': 'násobenie',
    'delenie': 'delenie',
    [INDIAN_MULTIPLICATION_TOPIC]: 'indické násobenie',
    'indicke delenie': 'indické delenie',
    'klasicke delenie': 'klasické písomné delenie',
    'doplnovacka pri scitani': 'doplňovačka pri sčítaní',
    'doplnovacka pri odcitani': 'doplňovačka pri odčítaní',
    'doplnovacka pri nasobeni': 'doplňovačka pri násobení',
    'doplnovacka pri deleni': 'doplňovačka pri delení',
    'slovna uloha': 'slovná úloha',
    'poradie operacii': 'poradie operácií',
    'zmiesany priklad': 'zmiešaný príklad',
    'delitelnost': 'deliteľnosť',
    'nasobky a delitele': 'násobky a delitele',
    'uvod do zlomkov': 'úvod do zlomkov',
    'porovnavanie zlomkov': 'porovnávanie zlomkov',
    'porovnavanie cisel': 'porovnávanie čísel',
    'zaokruhlovanie': 'zaokrúhľovanie',
    'jednotky': 'premena jednotiek',
    'rimske cislice': 'rímske číslice',
};

export const getTopicLabel = (topic: string): string => {
    if (TOPIC_LABELS[topic]) return TOPIC_LABELS[topic];
    const multiplicationTable = topic.match(/^nasobilka (\d+)$/);
    if (multiplicationTable) return `násobilka ${multiplicationTable[1]}`;
    return topic;
};

// === diagnoseAnswer ===

const parseStep = (step?: string) => {
    const normalized = step?.replace(/\s+/g, '');
    const match = normalized?.match(/^(\d+)([+\-*/])(\d+)=(\d+)$/);
    if (!match) return null;
    return {
        left: Number(match[1]),
        op: match[2],
        right: Number(match[3]),
        result: Number(match[4]),
    };
};

const diagnoseWordProblemAnswer = (problem: Problem, userAnswer: number | string) => {
    if (typeof userAnswer !== 'number' || Number.isNaN(userAnswer)) {
        return 'Skús si ešte raz prečítať zadanie a zapíš výsledok ako číslo. Verím, že tie správne čísla tam nájdeš!';
    }

    if (problem.steps.length >= 2) {
        const firstStep = parseStep(problem.steps[0]);
        if (firstStep && Math.abs(firstStep.result - userAnswer) < 0.001) {
            return `Toto je medzivýsledok prvého kroku (${firstStep.result}). Výborne, že ho máš! Úloha má však ešte druhý krok — pokračuj a vypočítaj celkový výsledok.`;
        }
        const lastStep = parseStep(problem.steps[problem.steps.length - 1]);
        if (lastStep && Math.abs(lastStep.left - userAnswer) < 0.001) {
            return 'Vyzerá to, že si zostal pri jednom z čísel z úlohy a neurobil si druhý krok výpočtu. Skús to ešte raz.';
        }
        return 'Slovná úloha má dva kroky. Najprv vypočítaj medzivýsledok a potom z neho dopočítaj odpoveď. Skús na to prísť!';
    }

    const firstStep = parseStep(problem.steps[0]);
    if (!firstStep) return 'Skús sa zamyslieť, či sa v príbehu veci spájajú, uberajú alebo opakujú. To ti napovie správnu operáciu.';

    const { left, op, right } = firstStep;
    const alternates = [
        { op: '+', value: left + right, label: 'sčítanie' },
        { op: '-', value: left - right, label: 'odčítanie' },
        { op: '*', value: left * right, label: 'násobenie' },
        ...(right !== 0 ? [{ op: '/', value: left / right, label: 'delenie' }] : []),
    ].filter(item => item.op !== op);

    const usedAlternate = alternates.find(item => Math.abs(item.value - userAnswer) < 0.001);
    if (usedAlternate) {
        return `Dobrý pokus, ale použil si ${usedAlternate.label}. Prečítaj si ešte raz, či sa v texte niečo pridáva alebo naopak stráca.`;
    }

    return 'Skús si v texte podčiarknuť dôležité čísla. Niekedy sú tam aj také, ktoré na výpočet nepotrebuješ. Skús to ešte raz!';
};

const diagnoseStandardArithmetic = (
    op: '+' | '-' | '*' | '/',
    left: number,
    right: number,
    expectedResult: number,
    userAnswer: number,
): string => {
    const difference = Math.abs(userAnswer - expectedResult);
    const alternateResults = [
        { op: '+', value: left + right },
        { op: '-', value: left - right },
        { op: '*', value: left * right },
        ...(right !== 0 ? [{ op: '/', value: left / right }] : []),
    ].filter(item => item.op !== op);

    const matchingAlternate = alternateResults.find(item => Math.abs(item.value - userAnswer) < 0.001);
    if (matchingAlternate) {
        return `Vyzerá to, že si použil inú operáciu (${matchingAlternate.op}) namiesto správnej.`;
    }

    if ((op === '+' || op === '-') && difference === 1) {
        return 'Výsledok je veľmi blízko. Pravdepodobne ide o chybu o 1 pri počítaní jednotiek.';
    }

    if (op === '+' && (left % 10) + (right % 10) >= 10) {
        return 'Pravdepodobná chyba pri prechode cez desiatku.';
    }

    if (op === '-' && (left % 10) < (right % 10)) {
        return 'Pravdepodobná chyba pri odčítaní cez desiatku.';
    }

    if (op === '*' && userAnswer % left === 0 && userAnswer !== expectedResult) {
        return `Vyzerá to na chybu v násobilke ${left} alebo ${right}.`;
    }

    if (op === '/' && userAnswer * right !== left) {
        return 'Skontroluj delenie pomocou násobenia.';
    }

    return difference <= 2
        ? 'Výsledok je blízko, skontroluj posledný krok.'
        : 'Skontroluj zvolenú operáciu a zápis medzikrokov.';
};

export const diagnoseAnswer = (problem: Problem, userAnswer: number | string): string => {
    if (problem.kind === 'indian_division' || problem.kind === 'long_division') {
        return 'Skontroluj číslicu podielu aj zvyšok v aktuálnom kroku delenia.';
    }
    if (problem.kind === 'word_problem') {
        return diagnoseWordProblemAnswer(problem, userAnswer);
    }

    const numericAnswer = toNumericAnswer(userAnswer);
    const metadata = getProblemMetadata(problem);

    if (metadata) {
        switch (metadata.type) {
            case 'divisibility': {
                const { number, divisor } = metadata;
                const divisible = number % divisor === 0;
                if (numericAnswer !== null && numericAnswer !== 0 && numericAnswer !== 1) {
                    return 'Tu nehľadáme výsledok delenia, ale odpoveď áno/nie. Zadaj 1 pre áno alebo 0 pre nie.';
                }
                if (divisible) {
                    return `${number} je deliteľné číslom ${divisor}, lebo ${divisor} × ${number / divisor} = ${number}. Správna odpoveď je 1.`;
                }
                const lowerMultiple = Math.floor(number / divisor) * divisor;
                const upperMultiple = lowerMultiple + divisor;
                return `${number} nie je deliteľné číslom ${divisor}. Najbližšie násobky sú ${lowerMultiple} a ${upperMultiple}, preto správna odpoveď je 0.`;
            }
            case 'multiple_request': {
                const { order, base } = metadata;
                if (numericAnswer === base + order) {
                    return `Vyzerá to, že si čísla sčítal. ${order}. násobok čísla ${base} počítame ${base} × ${order}.`;
                }
                if (numericAnswer !== null && numericAnswer % base === 0) {
                    return `Toto je ${numericAnswer / base}. násobok čísla ${base}, ale úloha pýta ${order}. násobok.`;
                }
                return `${order}. násobok čísla ${base} nájdeš ako ${base} × ${order}.`;
            }
            case 'divisor_request': {
                const { number } = metadata;
                if (numericAnswer === 1) {
                    return 'Číslo 1 síce delí každé číslo, ale úloha pýta deliteľa väčšieho ako 1.';
                }
                if (numericAnswer === number) {
                    return `${number} je deliteľ čísla ${number}, ale skús nájsť menší deliteľ pomocou násobilky.`;
                }
                if (numericAnswer !== null && Number.isInteger(numericAnswer)) {
                    const remainder = number % numericAnswer;
                    return remainder === 0
                        ? `${numericAnswer} je správny deliteľ čísla ${number}.`
                        : `${numericAnswer} nie je deliteľ čísla ${number}, lebo po delení zostane zvyšok ${remainder}.`;
                }
                return 'Deliteľ musí byť celé číslo väčšie ako 1, ktorým sa dá deliť bezo zvyšku.';
            }
            case 'fraction_numerator': {
                const { denominator, numerator } = metadata;
                if (numericAnswer === denominator) {
                    return 'Zadal si menovateľ. Čitateľ je počet vyfarbených častí.';
                }
                if (numericAnswer !== null) {
                    return `Vyfarbených je ${numerator} z ${denominator} častí, preto čitateľ je ${numerator}.`;
                }
                return 'Pri zlomku najprv rozlíš čitateľ hore a menovateľ dole.';
            }
            case 'fraction_denominator': {
                const { denominator } = metadata;
                if (numericAnswer !== denominator) {
                    return `Menovateľ je počet všetkých rovnakých častí celku. Tu je to ${denominator}.`;
                }
                return 'Pri zlomku najprv rozlíš čitateľ hore a menovateľ dole.';
            }
            case 'fraction_name': {
                const { label } = metadata;
                const denominator = label === 'polovica' ? 2 : label === 'tretina' ? 3 : 4;
                return `${label} znamená, že celok je rozdelený na ${denominator} rovnaké časti. Menovateľ je ${denominator}.`;
            }
            case 'fraction_compare': {
                const { leftNum, leftDen, rightNum, rightDen } = metadata;
                const expected = leftNum * rightDen > rightNum * leftDen ? 1 : 0;
                if (numericAnswer !== null && numericAnswer !== 0 && numericAnswer !== 1) {
                    return 'Tu vyberáme prvý alebo druhý zlomok. Odpovedz 1 pre prvý alebo 0 pre druhý.';
                }
                if (leftDen === rightDen) {
                    return expected === 1
                        ? `Menovateľ je rovnaký (${leftDen}), porovnávame čitateľov. ${leftNum} > ${rightNum}, preto je väčší prvý zlomok.`
                        : `Menovateľ je rovnaký (${leftDen}), porovnávame čitateľov. ${rightNum} > ${leftNum}, preto je väčší druhý zlomok.`;
                }
                return `Menovatele sú rôzne — porovnaj veľkosť z obrázka. ${leftNum}⁄${leftDen} ${expected === 1 ? '>' : '<'} ${rightNum}⁄${rightDen}, väčší je ${expected === 1 ? 'prvý' : 'druhý'} zlomok.`;
            }
            case 'fraction_of_quantity': {
                const { numerator, denominator, whole } = metadata;
                const perPart = whole / denominator;
                const result = perPart * numerator;
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                if (numericAnswer === perPart && numerator !== 1) {
                    return `Vypočítal si len jednu časť (${whole} : ${denominator} = ${perPart}). Treba vziať ${numerator} také časti: ${perPart} × ${numerator} = ${result}.`;
                }
                if (numericAnswer === whole - result) {
                    return `Zvyšok celku je ${whole - result}, ale pýtame sa na ${numerator} z ${denominator} častí, čiže ${result}.`;
                }
                return `Najprv ${whole} : ${denominator} = ${perPart}, potom × ${numerator} = ${result}.`;
            }
            case 'fraction_of_time': {
                const { numerator, denominator } = metadata;
                const perPart = 60 / denominator;
                const result = perPart * numerator;
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                if (numericAnswer === perPart && numerator !== 1) {
                    return `To je jedna ${denominator}-tina hodiny. My chceme ${numerator} také časti: ${perPart} × ${numerator} = ${result} minút.`;
                }
                return `Hodina má 60 minút. 60 : ${denominator} = ${perPart}, potom × ${numerator} = ${result} minút.`;
            }
            case 'fraction_answer': {
                const { numerator, denominator, context } = metadata;
                const parsed = parseFractionAnswer(userAnswer);
                if (!parsed) return 'Zadaj čitateľ aj menovateľ zlomku.';
                if (context === 'share') {
                    return `Počet podielnikov je menovateľ (${denominator}), počet chlebov je čitateľ (${numerator}). Každý dostane ${numerator}/${denominator}.`;
                }
                if (context === 'decimal') {
                    return `Počet miest za čiarkou je menovateľ (${denominator}), cifry za čiarkou sú čitateľ (${numerator}). Odpoveď je ${numerator}/${denominator} (alebo skrátene).`;
                }
                if (context === 'time') {
                    if (parsed.den !== 60 && parsed.num === numerator) {
                        return `Čitateľ máš dobre, ale menovateľ je celá hodina = 60 minút. Správne je ${numerator}/60.`;
                    }
                    return `Celá hodina má 60 minút (menovateľ), počet minút je čitateľ: ${numerator}/60.`;
                }
                if (parsed.num === denominator && parsed.den === numerator) {
                    return `Máš prehodený čitateľ a menovateľ. Hore patrí počet vybraných častí (${numerator}), dole počet všetkých (${denominator}).`;
                }
                return `Menovateľ je počet všetkých častí (${denominator}), čitateľ je počet vybraných (${numerator}).`;
            }
            case 'fraction_equal_parts': {
                const { parts, correctIndex } = metadata;
                const letter = String.fromCharCode(65 + correctIndex);
                return `Zlomok potrebuje rovnako veľké časti. Správny je obrázok ${letter}, kde je ${parts} rovnakých kúskov.`;
            }
            case 'decimal_from_fraction': {
                const { numerator, denominator, value } = metadata;
                const decimalStr = String(Math.round(value * 1000) / 1000).replace('.', ',');
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return `Zlomok ${numerator}⁄${denominator} uprav na desatiny alebo stotiny. Výsledok je ${decimalStr}.`;
            }
            case 'decimal_place': {
                const { value, unit, count, direction } = metadata;
                const decimalStr = String(Math.round(value * 1000) / 1000).replace('.', ',');
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return direction === 'to_decimal'
                    ? `${count} ${unit === 'desatiny' ? 'desatín' : 'stotín'} zapíšeš ako ${decimalStr}.`
                    : `${decimalStr} má ${count} ${unit === 'desatiny' ? 'desatín' : 'stotín'} (${unit === 'desatiny' ? 'prvé miesto' : 'dve miesta'} za čiarkou).`;
            }
            case 'decimal_compare': {
                const { leftLabel, rightLabel, leftValue, rightValue } = metadata;
                const expected = leftValue > rightValue ? 1 : 0;
                return `Pozor, viac cifier neznamená väčšie číslo. ${expected === 1 ? `Väčšie je ${leftLabel} (prvé).` : `Väčšie je ${rightLabel} (druhé).`}`;
            }
            case 'decimal_order': {
                const { options, correctIndex, extreme } = metadata;
                return `${extreme === 'smallest' ? 'Najmenšie' : 'Najväčšie'} číslo je ${options[correctIndex].label} — možnosť ${String.fromCharCode(65 + correctIndex)}.`;
            }
            case 'decimal_sequence': {
                const { step, answer } = metadata;
                const dec = (v: number) => String(Math.round(v * 1000) / 1000).replace('.', ',');
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return `Čísla rastú o ${dec(step)}. Ďalšie číslo je ${dec(answer)}.`;
            }
            case 'decimal_number_line': {
                const { step, mark } = metadata;
                const dec = (v: number) => String(Math.round(v * 1000) / 1000).replace('.', ',');
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return `Jeden dielik je ${dec(step)}. Spočítaj dieliky po šípku — značka je na ${dec(mark)}.`;
            }
            case 'decimal_arithmetic': {
                const { left, right, op, result, context } = metadata;
                const dec = (v: number) => (context === 'money' ? v.toFixed(2) : String(Math.round(v * 1000) / 1000)).replace('.', ',');
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return `Zarovnaj desatinné čiarky pod seba: ${dec(left)} ${op === '+' ? '+' : '−'} ${dec(right)} = ${dec(result)}${context === 'money' ? ' €' : ''}.`;
            }
            case 'cube_plan_count': {
                const { grid, question } = metadata;
                const total = grid.flat().reduce((a, b) => a + b, 0);
                const max = Math.max(...grid.flat());
                const columns = grid.flat().filter(v => v > 0).length;
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return question === 'total'
                    ? `Sčítaj čísla zo všetkých políčok — spolu je ${total} kociek.`
                    : question === 'max'
                        ? `Najvyšší stĺpec je najväčšie číslo v pláne: ${max}.`
                        : `Spočítaj políčka s kockou — teleso má ${columns} stĺpcov.`;
            }
            case 'cube_solid_count': {
                const { grid } = metadata;
                const total = grid.flat().reduce((a, b) => a + b, 0);
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return `Sčítaj čísla v políčkach pôdorysu. Spolu je to ${total} kociek.`;
            }
            case 'cube_match': {
                const { correctIndex } = metadata;
                return `Porovnaj výšku každého stĺpca s plánmi. Správny je plán ${String.fromCharCode(65 + correctIndex)}.`;
            }
            case 'egyptian_decompose': {
                const { options, correctIndex } = metadata;
                return `Hľadáme súčet jednotkových zlomkov. Správny je ${options[correctIndex]} (možnosť ${String.fromCharCode(65 + correctIndex)}).`;
            }
            case 'number_line_read': {
                const { answer } = metadata;
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return `Jeden dielik je 1. Spočítaj dieliky od známeho čísla po šípku — pri šípke je ${answer}.`;
            }
            case 'coin_equation': {
                const { leftValues, knownOnRight, unknownCount, unit, answer } = metadata;
                const net = leftValues.reduce((a, b) => a + b, 0) - knownOnRight.reduce((a, b) => a + b, 0);
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return `Na neznáme pripadá ${net} ${unit}, rozdelené medzi ${unknownCount}: ${net} : ${unknownCount} = ${answer} ${unit}.`;
            }
            case 'coin_payment': {
                const { amount, variant, exactCount, answer } = metadata;
                return variant === 'fewest'
                    ? `Postupne ber najväčšie mince — ${amount} c sa dá zaplatiť ${answer} mincami.`
                    : answer === 1
                        ? `${amount} c sa práve ${exactCount} mincami zaplatiť dá.`
                        : `${amount} c sa práve ${exactCount} mincami zaplatiť nedá.`;
            }
            case 'order_operations': {
                const { hasParentheses, a, b, c } = metadata;
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                const ignoredPrecedence = (a + b) * c;
                const ignoredParentheses = a + b * c;
                if (!hasParentheses && Math.abs(numericAnswer - ignoredPrecedence) < 0.001) {
                    return 'Pravdepodobne si počítal zľava doprava. Násobenie má prednosť pred sčítaním.';
                }
                if (hasParentheses && Math.abs(numericAnswer - ignoredParentheses) < 0.001) {
                    return 'Pravdepodobne si preskočil zátvorku. Najprv sa počíta to, čo je v zátvorke.';
                }
                return 'Skontroluj poradie operácií.';
            }
            case 'addition': {
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return diagnoseStandardArithmetic('+', metadata.left, metadata.right, problem.result, numericAnswer);
            }
            case 'subtraction': {
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return diagnoseStandardArithmetic('-', metadata.left, metadata.right, problem.result, numericAnswer);
            }
            case 'multiplication': {
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return diagnoseStandardArithmetic('*', metadata.left, metadata.right, problem.result, numericAnswer);
            }
            case 'division': {
                if (numericAnswer === null) return 'Odpoveď nebola čitateľné číslo.';
                return diagnoseStandardArithmetic('/', metadata.dividend, metadata.divisor, problem.result, numericAnswer);
            }
            case 'missing_addition':
            case 'missing_subtraction':
            case 'missing_multiplication':
            case 'missing_division':
                return 'Skontroluj, či hľadáš chýbajúce číslo, nie výsledok celého príkladu.';
            case 'number_comparison': {
                const { variant, left, right } = metadata;
                if (numericAnswer !== null && numericAnswer !== 0 && numericAnswer !== 1) {
                    return 'Vyber prvé alebo druhé číslo: 1 pre prvé, 0 pre druhé.';
                }
                const rel = left > right ? '>' : '<';
                return variant === 'larger'
                    ? `${left} ${rel} ${right}, takže väčšie je ${Math.max(left, right)}.`
                    : `${left} ${rel} ${right}, takže menšie je ${Math.min(left, right)}.`;
            }
            case 'rounding': {
                const { value, place } = metadata;
                const lower = Math.floor(value / place) * place;
                const upper = lower + place;
                const correct = (value - lower) >= place / 2 ? upper : lower;
                if (numericAnswer === lower || numericAnswer === upper) {
                    return numericAnswer === correct
                        ? `${numericAnswer} je správne zaokrúhlenie.`
                        : `Zvolil si druhú stranu — ${value} je bližšie k ${correct}, nie k ${numericAnswer}.`;
                }
                return `Najbližšie hodnoty sú ${lower} a ${upper}. Bližšia je ${correct}.`;
            }
            case 'unit_conversion': {
                const { from, to, value, result } = metadata;
                const fromSmallerToLarger = (from === 'm' && (to === 'dm' || to === 'cm')) || (from === 'dm' && to === 'cm') || (from === 'km' && to === 'm') || (from === 'kg' && to === 'g') || (from === 'l' && (to === 'dl' || to === 'ml')) || (from === 'dl' && to === 'ml') || (from === 'eur' && to === 'cent');
                if (numericAnswer === value) {
                    return 'Toto je číslo zo zadania. Treba ho ešte premeniť na inú jednotku.';
                }
                return fromSmallerToLarger || (from === 'h' && to === 'min')
                    ? `Premeňuj cez násobenie: 1 ${from} = ${result / value} ${to}.`
                    : `Premeňuj cez delenie: ${value / result} ${from} = 1 ${to}.`;
            }
            case 'unit_conversion_sum':
                return `Najprv premeň každú časť na ${metadata.to}, až potom hodnoty sčítaj.`;
            case 'roman_to_arabic': {
                const { roman, value } = metadata;
                return `${roman} má hodnotu ${value}. Skontroluj značky zľava doprava.`;
            }
            case 'arabic_to_roman': {
                const { value, roman } = metadata;
                return `${value} sa rímsky zapisuje ${roman}. Skús číslo rozložiť na desiatky, päťky a jednotky.`;
            }
            case 'indian_division':
                return 'Skontroluj číslicu podielu aj zvyšok v aktuálnom kroku delenia.';
            case 'word_problem':
                return diagnoseWordProblemAnswer(problem, userAnswer);
        }
    }

    if (numericAnswer === null) {
        return 'Odpoveď nebola čitateľné číslo.';
    }

    const difference = Math.abs(numericAnswer - problem.result);
    return difference <= 2
        ? 'Výsledok je blízko, skontroluj posledný krok.'
        : 'Skontroluj zvolenú operáciu a zápis medzikrokov.';
};

const DIAGNOSIS_LABELS: Record<ErrorDiagnosisCode, string> = {
    lattice_partial_product: 'čiastkový súčin v mriežke',
    lattice_diagonal_sum: 'súčet po diagonálach',
    timeout: 'časový limit',
    unreadable_answer: 'nečitateľná odpoveď',
    wrong_operation: 'zamenená operácia',
    off_by_one: 'chyba o 1',
    crossing_tens_addition: 'prechod cez desiatku pri sčítaní',
    crossing_tens_subtraction: 'prechod cez desiatku pri odčítaní',
    multiplication_table: 'násobilka',
    division_inverse: 'kontrola delenia násobením',
    step_division: 'krok písomného delenia',
    step_division_quotient: 'cifra podielu v delení',
    step_division_remainder: 'zvyšok v kroku delenia',
    step_division_both: 'cifra aj zvyšok v delení',
    word_problem_operation: 'výber operácie v slovnej úlohe',
    word_problem_multistep: 'dvojkroková slovná úloha',
    word_problem_intermediate: 'medzivýsledok slovnej úlohy',
    missing_operand: 'hľadanie chýbajúceho čísla',
    order_operations: 'poradie operácií',
    divisibility_yes_no: 'deliteľnosť áno/nie',
    multiple_order: 'poradie násobku',
    divisor_remainder: 'deliteľ a zvyšok',
    fraction_parts: 'čitateľ a menovateľ',
    fraction_of_quantity: 'zlomok z počtu',
    fraction_of_time: 'zlomky a čas',
    fraction_answer: 'zápis zlomku',
    fraction_equal_parts: 'rovnaké časti',
    decimal_fraction: 'desatinné čísla a zlomky',
    decimal_place: 'rozklad desatinného čísla',
    decimal_compare: 'porovnávanie desatinných čísel',
    decimal_order: 'usporiadanie čísel',
    decimal_sequence: 'desatinné postupnosti',
    decimal_number_line: 'číselná os',
    decimal_arithmetic: 'sčítanie a odčítanie desatinných',
    cube_plan_count: 'telesá z kociek',
    cube_solid_count: 'počet kociek v telese',
    cube_match: 'podlažný plán telesa',
    coin_equation: 'mincové rovnice',
    coin_payment: 'platenie mincami',
    egyptian_decompose: 'egyptský rozklad zlomku',
    number_line_read: 'čítanie z číselnej osi',
    number_comparison_choice: 'výber prvého alebo druhého čísla',
    rounding_direction: 'smer zaokrúhlenia',
    unit_conversion_direction: 'smer premeny jednotiek',
    near_result: 'blízky výsledok',
    unknown: 'neznámy typ chyby',
};

export const getDiagnosisLabel = (code: ErrorDiagnosisCode): string => DIAGNOSIS_LABELS[code] ?? DIAGNOSIS_LABELS.unknown;

const classifyStandardArithmetic = (
    op: '+' | '-' | '*' | '/',
    left: number,
    right: number,
    expectedResult: number,
    userAnswer: number | null,
): ErrorDiagnosisCode => {
    if (userAnswer === null) return 'unreadable_answer';

    const alternateResults = [
        { op: '+', value: left + right },
        { op: '-', value: left - right },
        { op: '*', value: left * right },
        ...(right !== 0 ? [{ op: '/', value: left / right }] : []),
    ].filter(item => item.op !== op);

    if (alternateResults.some(item => Math.abs(item.value - userAnswer) < 0.001)) return 'wrong_operation';
    if ((op === '+' || op === '-') && Math.abs(userAnswer - expectedResult) === 1) return 'off_by_one';
    if (op === '+' && (left % 10) + (right % 10) >= 10) return 'crossing_tens_addition';
    if (op === '-' && (left % 10) < (right % 10)) return 'crossing_tens_subtraction';
    if (op === '*' && userAnswer % left === 0 && userAnswer !== expectedResult) return 'multiplication_table';
    if (op === '/' && userAnswer * right !== left) return 'division_inverse';
    return Math.abs(userAnswer - expectedResult) <= 2 ? 'near_result' : 'unknown';
};

const classifyWordProblemAnswer = (problem: Problem, userAnswer: number | string): ErrorDiagnosisCode => {
    const numericAnswer = toNumericAnswer(userAnswer);
    if (numericAnswer === null) return 'unreadable_answer';
    if (problem.steps.length >= 2) return 'word_problem_multistep';

    const firstStep = parseStep(problem.steps[0]);
    if (!firstStep) return 'word_problem_operation';

    const { left, op, right } = firstStep;
    const alternates = [
        { op: '+', value: left + right },
        { op: '-', value: left - right },
        { op: '*', value: left * right },
        ...(right !== 0 ? [{ op: '/', value: left / right }] : []),
    ].filter(item => item.op !== op);

    return alternates.some(item => Math.abs(item.value - numericAnswer) < 0.001)
        ? 'wrong_operation'
        : 'word_problem_operation';
};

const classifyAnswer = (problem: Problem, userAnswer: number | string): ErrorDiagnosisCode => {
    if (typeof userAnswer === 'string' && userAnswer === 'Čas vypršal') return 'timeout';
    if (problem.kind === 'indian_division' || problem.kind === 'long_division') return 'step_division';
    if (problem.kind === 'word_problem') return classifyWordProblemAnswer(problem, userAnswer);

    const numericAnswer = toNumericAnswer(userAnswer);
    const metadata = getProblemMetadata(problem);

    if (!metadata) return numericAnswer === null ? 'unreadable_answer' : Math.abs(numericAnswer - problem.result) <= 2 ? 'near_result' : 'unknown';

    switch (metadata.type) {
        case 'addition':
            return classifyStandardArithmetic('+', metadata.left, metadata.right, problem.result, numericAnswer);
        case 'subtraction':
            return classifyStandardArithmetic('-', metadata.left, metadata.right, problem.result, numericAnswer);
        case 'multiplication':
            return classifyStandardArithmetic('*', metadata.left, metadata.right, problem.result, numericAnswer);
        case 'division':
            return classifyStandardArithmetic('/', metadata.dividend, metadata.divisor, problem.result, numericAnswer);
        case 'missing_addition':
        case 'missing_subtraction':
        case 'missing_multiplication':
        case 'missing_division':
            return 'missing_operand';
        case 'order_operations':
            return 'order_operations';
        case 'divisibility':
            return 'divisibility_yes_no';
        case 'multiple_request':
            return 'multiple_order';
        case 'divisor_request':
            return 'divisor_remainder';
        case 'fraction_numerator':
        case 'fraction_denominator':
        case 'fraction_name':
        case 'fraction_compare':
            return 'fraction_parts';
        case 'fraction_of_quantity':
            return 'fraction_of_quantity';
        case 'fraction_of_time':
            return 'fraction_of_time';
        case 'fraction_answer':
            return 'fraction_answer';
        case 'fraction_equal_parts':
            return 'fraction_equal_parts';
        case 'decimal_from_fraction':
            return 'decimal_fraction';
        case 'decimal_place':
            return 'decimal_place';
        case 'decimal_compare':
            return 'decimal_compare';
        case 'decimal_order':
            return 'decimal_order';
        case 'decimal_sequence':
            return 'decimal_sequence';
        case 'decimal_number_line':
            return 'decimal_number_line';
        case 'decimal_arithmetic':
            return 'decimal_arithmetic';
        case 'cube_plan_count':
            return 'cube_plan_count';
        case 'cube_solid_count':
            return 'cube_solid_count';
        case 'cube_match':
            return 'cube_match';
        case 'coin_equation':
            return 'coin_equation';
        case 'coin_payment':
            return 'coin_payment';
        case 'egyptian_decompose':
            return 'egyptian_decompose';
        case 'number_line_read':
            return 'number_line_read';
        case 'number_comparison':
            return 'number_comparison_choice';
        case 'rounding':
            return 'rounding_direction';
        case 'unit_conversion':
            return 'unit_conversion_direction';
        case 'roman_to_arabic':
        case 'arabic_to_roman':
            return 'unknown';
        case 'indian_division':
        case 'long_division':
            return 'step_division';
        case 'word_problem':
            return classifyWordProblemAnswer(problem, userAnswer);
    }

    return 'unknown';
};

export const diagnoseAnswerDetailed = (problem: Problem, userAnswer: number | string): AnswerDiagnosis => {
    const code = classifyAnswer(problem, userAnswer);
    return {
        code,
        title: getDiagnosisLabel(code),
        message: diagnoseAnswer(problem, userAnswer),
    };
};
