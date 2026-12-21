import { balance } from './balance';
import { optionsFrom, simulate } from './simulation';
import { compare, matrix, simulateYear, yearOptions } from './year';

function run(env: NodeJS.ProcessEnv) {
    switch (env.SCENARIO ?? 'first-line') {
        case 'first-line':
            return simulate(optionsFrom(env)).report;
        case 'year':
            return simulateYear(yearOptions(env)).report;
        case 'balance':
            return balance(yearOptions(env), env.FAST_PRICE);
        case 'compare':
            return compare(yearOptions(env));
        case 'matrix': {
            const { seed, accuracy } = yearOptions(env);
            return matrix(seed, accuracy);
        }
        default:
            throw Error('SCENARIO musí byť first-line, year, compare, balance alebo matrix.');
    }
}

try {
    console.log(JSON.stringify(run(process.env), null, 2));
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
