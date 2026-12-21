import { forRegion } from '../../lib/express/grades';
import { lazy, useMemo, useCallback, useEffect } from 'react';
import { practiceDraft } from '../../lib/draft';
import { speechPreferences } from '../../lib/learning';
import { getProfiles } from '../../lib/storage';
import { missionSettings, draftId } from '../../lib/express/missions';
import type { World } from '../../lib/express/world';
import type { Profile, TrainingResult } from '../../lib/types';

const GameSession = lazy(() => import('../GameSession'));

export default function MissionGame({
    world,
    profile,
    exit,
    finish,
}: {
    world: World;
    profile: Profile;
    exit: () => void;
    finish: (results: TrainingResult[]) => void;
}) {
    const job = world.mission!;
    const settings = useMemo(() => missionSettings(profile, world), [profile, world]);
    const draft = useMemo(
        () => practiceDraft(draftId(profile.id, world, job), settings),
        [profile.id, world, job, settings]
    );
    const speech = speechPreferences(profile);
    const allowed = useCallback(() => {
        const latest = getProfiles().find((p) => p.id === profile.id);
        const effective = latest && forRegion(latest, world.region);
        if (!effective) return false;
        try {
            return JSON.stringify(missionSettings(effective, world)) === JSON.stringify(settings);
        } catch {
            return false;
        }
    }, [profile.id, world, settings]);
    useEffect(() => {
        const check = () => {
            if (!allowed()) exit();
        };
        window.addEventListener('storage', check);
        document.addEventListener('visibilitychange', check);
        return () => {
            window.removeEventListener('storage', check);
            document.removeEventListener('visibilitychange', check);
        };
    }, [exit, allowed]);
    return (
        <GameSession
            settings={settings}
            totalProblems={settings.problemCount!}
            draft={draft}
            initialProblems={job.retry}
            voice={speech.readingVoice}
            praiseVoice={speech.praiseVoice}
            canContinue={allowed}
            onComplete={(results) => (allowed() ? finish(results) : exit())}
            onExit={exit}
        />
    );
}
