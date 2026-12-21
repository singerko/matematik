import { createDefaultSchoolSettings } from '../schoolRules';
import type { Profile, SchoolGrade } from '../types';
import { permissions, type Region } from './topics';

export const grades: SchoolGrade[] = ['grade1', 'grade2', 'grade3', 'grade4', 'grade5'];

// Only the parent changes the active grade. Keep the active settings in one place.
export function changeGrade(profile: Profile, grade: SchoolGrade): Profile {
    const current = profile.schoolSettings;
    if (profile.mode !== 'school' || !current || grade === current.grade) return profile;
    const archive = { ...profile.previousGrades, [current.grade]: current };
    const schoolSettings = archive[grade] ?? {
        ...createDefaultSchoolSettings(grade),
        problemCount: current.problemCount,
        trainingMode: current.trainingMode ?? profile.settings.trainingMode,
    };
    delete archive[grade];
    return { ...profile, schoolSettings, previousGrades: archive };
}

export function visitableGrades(profile: Profile) {
    const current = profile.schoolSettings?.grade;
    if (profile.mode !== 'school' || !current) return [];
    return grades.filter(g => g === current || (g < current && profile.previousGrades?.[g]?.grade === g));
}

// A temporary view for validation and generation. Never save this view as the profile.
export function forRegion(profile: Profile, region: Region): Profile | undefined {
    if (permissions(profile).region === region) return profile;
    if (region === 'custom' || !visitableGrades(profile).includes(region)) return undefined;
    return { ...profile, schoolSettings: profile.previousGrades![region] };
}
