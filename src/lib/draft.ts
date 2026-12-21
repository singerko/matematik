import { LATTICE_RESULT_FIELD } from './indianMultiplication';
import type { Constraints, Problem, TrainingResult } from './types';

export type GridDraft = {
    values: string[];
    active: number;
    stage: number;
    sum: string;
    mistakes: number;
    helped: boolean;
    feedback?: TrainingResult;
};

type SessionDraft = {
    seriesId?: string;
    config: string;
    problems: Problem[];
    index: number;
    results: TrainingResult[];
    input?: string;
    fields?: {
        indianStepIndex: number; indianQuotientInput: string; indianRemainderInput: string;
        largeMulStepIndex: number; largeMulDigitInput: string; largeMulCarryInput: string;
        fractionNum: string; fractionDen: string;
        selectedWordOperation: '+' | '-' | '*' | '/' | null; wordIntermediateSolved: boolean;
    };
    records?: [number, { mistakes: number; level: number }][];
    grids: Record<number, GridDraft>;
};

const key = (id: string) => 'matematik.practice.v1.' + id;

export function loadDraft(id: string, settings: Constraints): SessionDraft | undefined {
    try {
        const data = JSON.parse(localStorage.getItem(key(id)) ?? 'null');
        if (data?.config === JSON.stringify(settings) && Array.isArray(data.problems)
            && data.problems[data.index] && Array.isArray(data.results) && data.grids) {
            // Older versions saved a failed attempt when only the grid had been checked.
            for (const grid of Object.values<GridDraft>(data.grids)) {
                if (grid.feedback && !grid.values[LATTICE_RESULT_FIELD]) {
                    if (grid.feedback.diagnosisCode === 'lattice_diagonal_sum') {
                        grid.mistakes = Math.max(0, grid.mistakes - 1);
                    }
                    delete grid.feedback;
                }
            }
            // The old grid overview stored answers per card, even when solved out of order.
            // Resume at the first unfinished card and reuse later saved answers on their turn.
            if (!data.results.length && data.problems.every((p: Problem) => p.kind === 'indian_multiplication')) {
                data.index = 0;
                while (data.index < data.problems.length - 1) {
                    const answer = data.grids[data.index]?.feedback;
                    if (!answer || (!answer.correct && settings.trainingMode !== 'test')) break;
                    data.results.push(answer);
                    data.index++;
                }
            }
            return data;
        }
    } catch { /* An unreadable draft must not block a new session. */ }
}

export function clearDraft(id: string) {
    localStorage.removeItem(key(id));
}

export const newSeriesId = () => Date.now().toString(36) + Math.random().toString(36).slice(2);

export function practiceDraft(id: string, settings: Constraints) {
    const saved = loadDraft(id, settings);
    let state: SessionDraft = saved ?? { config: JSON.stringify(settings), problems: [], index: 0, results: [], grids: {} };
    const seriesId = state.seriesId ?? newSeriesId();
    state.seriesId = seriesId;
    function update(patch: Partial<SessionDraft>) {
        state = { ...state, ...patch };
        if (!state.problems.length) return;
        try {
            localStorage.setItem(key(id), JSON.stringify(state));
        } catch { /* Practice can continue when storage is full. */ }
    }
    return {
        saved, update, seriesId,
        grid(index: number, grid: GridDraft) {
            update({ grids: { ...state.grids, [index]: grid } });
        },
    };
}

export type PracticeDraft = ReturnType<typeof practiceDraft>;
