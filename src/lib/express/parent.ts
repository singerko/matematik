import { getDiagnosisLabel } from '../explanations';
import { SCHOOL_TOPIC_LABELS } from '../topicLabels';
import type { Profile } from '../types';
import { localDay, problemTopics } from './growth';
import type { Region } from './topics';

export function learningSummary(profile: Profile, region: Region, now: number) {
    const sessions = (profile.progress?.sessionHistory ?? []).filter(s => s.express?.region === region);
    const errors = new Map<string, number>();
    let total = 0, correct = 0, today = 0;
    for (const session of sessions) {
        const current = localDay(Date.parse(session.completedAt)) === localDay(now);
        for (const result of session.results) {
            if (result.problem.isAdaptiveFollowUp) continue;
            total++;
            if (current) today++;
            if (result.correct) correct++;
            if (result.correct && !result.mistakes && result.support !== 'corrected') continue;
            const topic = problemTopics(result.problem).map(t => SCHOOL_TOPIC_LABELS[t]).join(', ');
            const reason = result.diagnosisTitle ||
                (result.diagnosisCode ? getDiagnosisLabel(result.diagnosisCode) : '');
            const label = [topic, reason].filter(Boolean).join(' · ') || 'Iné chyby';
            errors.set(label, (errors.get(label) ?? 0) + 1);
        }
    }
    return { sessions, total, correct, today, errors: [...errors].sort((a,b) => b[1] - a[1]) };
}
