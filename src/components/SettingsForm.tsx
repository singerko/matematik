import { speechPreferences } from '../lib/learning';
import ExpressSettings from './express/ExpressSettings';
import ParentPin from './ParentPin';
import { loadDraft, clearDraft } from '../lib/draft';
import { DEFAULT_INDIAN_MULTIPLICATION_COUNT } from '../lib/indianMultiplication';
import React, { useEffect, useState } from 'react';
import { TrainFront, Gamepad2, Target, Trophy, Pencil, BarChart3, BookOpen, Settings, Play, LogOut } from 'lucide-react';
import { motion } from 'framer-motion';
import {
    type Constraints,
    type MathOperation,
    type Profile,
    type ProfileMode,
    type PracticeStyle,
    type ProblemFormat,
    type SchoolGrade,
    type SchoolSettings,
    type SchoolTopic,
    type TrainingMode,
    type UnitConversionCategory,
    DEFAULT_SCHOOL_SETTINGS,
} from '../lib/types';
import { changeGrade, grades } from '../lib/express/grades';
import { getGradeCapabilities } from '../lib/schoolRules';
import { MULTIPLICATION_TABLE_TOPICS } from '../lib/schoolRules';
import { resolveProfileConstraints } from '../lib/profileConstraints';
import { getTutorialCatalogForGrade } from '../lib/tutorials/catalog';
import { getWeakestProgressTopics } from '../lib/progress';
import { getTopicLabel } from '../lib/explanations';
import MathBuddy from './MathBuddy';

import { SCHOOL_TOPIC_LABELS } from '../lib/topicLabels';
import { generateProblem } from '../lib/generator';

function TopicPreview({ profile, topic }: { profile: Profile; topic: SchoolTopic }) {
    const [example] = useState(() => {
        try {
            const config = resolveProfileConstraints({ ...profile, schoolSettings: {
                ...profile.schoolSettings!, enabledTopics: [topic],
            } });
            return generateProblem(config).expression.replaceAll('*', '×');
        } catch {
            return 'Skontrolujte číselné rozsahy.';
        }
    });
    return <small className="topic-example">{example}</small>;
}

const getSchoolTopicLabel = (topic: SchoolTopic, _grade: SchoolGrade) => {
    return SCHOOL_TOPIC_LABELS[topic];
};

const GROUPED_SCHOOL_TOPICS: Array<{ title: string; topics: SchoolTopic[] }> = [
    { title: 'Sčítanie a odčítanie', topics: ['addition', 'subtraction'] },
    { title: 'Malá násobilka', topics: MULTIPLICATION_TABLE_TOPICS },
    { title: 'Násobenie', topics: ['multiplication', 'indian_multiplication', 'large_multiplication'] },
    { title: 'Delenie', topics: ['division', 'large_division', 'indian_division', 'long_division'] },
];

const CHILD_TOPIC_LABELS: Partial<Record<SchoolTopic, string>> = {
    multiplication: 'Malá násobilka',
    division: 'Delenie z malej násobilky',
};

const UNIT_CONVERSION_CATEGORY_LABELS: Record<UnitConversionCategory, string> = {
    length: 'Dĺžka',
    weight: 'Hmotnosť',
    money: 'Mena',
    volume: 'Objem',
};

const UNIT_CONVERSION_CATEGORIES: UnitConversionCategory[] = ['length', 'weight', 'money', 'volume'];

const getSchoolTopicOptionLabel = (topic: SchoolTopic, grade: SchoolGrade) => {
    return CHILD_TOPIC_LABELS[topic] ?? getSchoolTopicLabel(topic, grade);
};

interface Props {
    profile: Profile;
    onExpress: () => void;
    onSave: (updatedProfile: Profile) => void;
    onStart: (count: number, style: PracticeStyle, settingsForGame?: Constraints) => void;
    onLatticeTutorial: () => void;
    onStartRecommended: () => void;
    onOpenProgress: () => void;
    onOpenContent: () => void;
    onLogout: () => void;
    onOpenTutorialLibrary: () => void;
}

const HallOfFame = React.lazy(() => import('./express/HallOfFame'));

const SettingsForm: React.FC<Props> = ({ profile, onExpress, onSave, onStart, onStartRecommended, onOpenProgress, onOpenContent, onLogout, onOpenTutorialLibrary, onLatticeTutorial }) => {
    const [settings, setSettings] = useState<Constraints>(profile.settings);
    const [localSchoolSettings, setLocalSchoolSettings] = useState<SchoolSettings>(profile.schoolSettings ?? DEFAULT_SCHOOL_SETTINGS);
    const [localInputs, setLocalInputs] = useState({
        maxNumbers: profile.settings.maxNumbers.toString(),
        maxSumResult: profile.settings.maxSumResult.toString(),
        maxMulProduct: profile.settings.maxMulProduct.toString(),
        maxOneNumberInMul: profile.settings.maxOneNumberInMul.toString(),
        maxDivisor: profile.settings.maxDivisor.toString(),
        schoolMaxValue: (profile.schoolSettings?.maxValue ?? DEFAULT_SCHOOL_SETTINGS.maxValue ?? 20).toString(),
        schoolMaxSecondOperand: (profile.schoolSettings?.maxSecondOperand ?? '').toString(),
        schoolIndianDividend: (profile.schoolSettings?.maxIndianDividend ?? DEFAULT_SCHOOL_SETTINGS.maxIndianDividend ?? 100).toString(),
        schoolIndianDivisor: (profile.schoolSettings?.maxIndianDivisor ?? DEFAULT_SCHOOL_SETTINGS.maxIndianDivisor ?? 9).toString(),
        schoolLongDividend: (profile.schoolSettings?.maxLongDividend ?? DEFAULT_SCHOOL_SETTINGS.maxLongDividend ?? 100).toString(),
        schoolLongDivisor: (profile.schoolSettings?.maxLongDivisor ?? DEFAULT_SCHOOL_SETTINGS.maxLongDivisor ?? 9).toString(),
    });
    const [showConfig, setShowConfig] = useState(true);

    useEffect(() => {
        setSettings(profile.settings);
        setLocalSchoolSettings(profile.schoolSettings ?? DEFAULT_SCHOOL_SETTINGS);
        setLocalInputs({
            maxNumbers: profile.settings.maxNumbers.toString(),
            maxSumResult: profile.settings.maxSumResult.toString(),
            maxMulProduct: profile.settings.maxMulProduct.toString(),
            maxOneNumberInMul: profile.settings.maxOneNumberInMul.toString(),
            maxDivisor: profile.settings.maxDivisor.toString(),
            schoolMaxValue: (profile.schoolSettings?.maxValue ?? DEFAULT_SCHOOL_SETTINGS.maxValue ?? 20).toString(),
            schoolMaxSecondOperand: (profile.schoolSettings?.maxSecondOperand ?? '').toString(),
            schoolIndianDividend: (profile.schoolSettings?.maxIndianDividend ?? DEFAULT_SCHOOL_SETTINGS.maxIndianDividend ?? 100).toString(),
            schoolIndianDivisor: (profile.schoolSettings?.maxIndianDivisor ?? DEFAULT_SCHOOL_SETTINGS.maxIndianDivisor ?? 9).toString(),
            schoolLongDividend: (profile.schoolSettings?.maxLongDividend ?? DEFAULT_SCHOOL_SETTINGS.maxLongDividend ?? 100).toString(),
            schoolLongDivisor: (profile.schoolSettings?.maxLongDivisor ?? DEFAULT_SCHOOL_SETTINGS.maxLongDivisor ?? 9).toString(),
        });
    }, [profile]);

    const effectiveMode: ProfileMode = profile.mode ?? 'custom';
    const schoolSettings = localSchoolSettings;
    const liveProfile: Profile = {
        ...profile,
        settings,
        schoolSettings,
    };
    const schoolCapabilities = getGradeCapabilities(schoolSettings.grade);
    const latticeActive = effectiveMode === 'school' && schoolSettings.grade === 'grade3'
        && schoolSettings.enabledTopics.includes('indian_multiplication');
    const onlyLattice = latticeActive && schoolSettings.enabledTopics.length === 1;
    const latticeModes = { adaptive: 'Postupne menej pomoci', guided: 'Poďme spolu', solo: 'Skúsim sám', test: 'Otestuj ma' };
    const latticeCount = schoolSettings.indianMultiplicationCount ?? DEFAULT_INDIAN_MULTIPLICATION_COUNT;
    const tutorialCategories = getTutorialCatalogForGrade(schoolSettings.grade);
    const weakestProgressTopics = getWeakestProgressTopics(liveProfile.progress);
    const config = effectiveMode === 'school' ? resolveProfileConstraints(liveProfile) : settings;
    const effectiveTrainingMode = config.trainingMode ?? 'learn';
    const gridTest = latticeActive && !onlyLattice && effectiveTrainingMode !== 'learn';
    const modeLabels = { learn: 'Učím sa', test: 'Testujem sa', lightning: 'Bleskovka' };
    const canStartTraining = effectiveMode !== 'school' || schoolSettings.enabledTopics.length > 0;

    const saveProfile = (updater: (current: Profile) => Profile) => {
        onSave(updater(profile));
    };

    const updateMode = (mode: ProfileMode) => {
        saveProfile(current => ({
            ...current,
            mode,
            schoolSettings: current.schoolSettings ?? { ...DEFAULT_SCHOOL_SETTINGS },
        }));
    };

    const updateSchoolSettings = (patch: Partial<Profile['schoolSettings']>) => {
        const nextSchoolSettings = {
            ...schoolSettings,
            ...patch,
        };
        setLocalSchoolSettings(nextSchoolSettings);
        saveProfile(current => ({
            ...current,
            mode: current.mode ?? 'school',
            schoolSettings: nextSchoolSettings,
        }));
    };

    const updateSchoolGrade = (grade: SchoolGrade) => {
        if (grade !== schoolSettings.grade) onSave(changeGrade(profile, grade));
    };

    const updateTrainingMode = (trainingMode: TrainingMode) => {
        if (effectiveMode === 'school') {
            updateSchoolSettings({
                trainingMode,
                ...(onlyLattice ? { latticeMode: trainingMode === 'test' ? 'test' : 'solo' } : {}),
            });
            return;
        }

        updateSetting('trainingMode', trainingMode);
    };

    const updatePracticeStyle = (practiceStyle: PracticeStyle) => {
        if (effectiveMode === 'school') {
            updateSchoolSettings({ practiceStyle });
            return;
        }

        updateSetting('practiceStyle', practiceStyle);
    };

    const toggleSchoolTopic = (topic: SchoolTopic) => {
        const currentTopics: SchoolTopic[] = schoolSettings.enabledTopics.length
            ? schoolSettings.enabledTopics
            : [];
        const nextTopics: SchoolTopic[] = currentTopics.includes(topic)
            ? currentTopics.filter(item => item !== topic)
            : [...currentTopics, topic];

        updateSchoolSettings({ enabledTopics: nextTopics });
    };

    const toggleSelectableNumber = (
        listKey: 'multiplicationTables' | 'divisionDivisors',
        value: number,
        fallback: number
    ) => {
        const currentValues = schoolSettings[listKey]?.length
            ? schoolSettings[listKey]!
            : [fallback];
        let nextValues = currentValues.includes(value)
            ? currentValues.filter(item => item !== value)
            : [...currentValues, value].sort((a, b) => a - b);

        if (nextValues.length === 0) {
            nextValues = [fallback];
        }

        updateSchoolSettings({ [listKey]: nextValues });
    };

    const toggleUnitConversionCategory = (category: UnitConversionCategory) => {
        const currentCategories = schoolSettings.unitConversionCategories?.length
            ? schoolSettings.unitConversionCategories
            : UNIT_CONVERSION_CATEGORIES;
        let nextCategories = currentCategories.includes(category)
            ? currentCategories.filter(item => item !== category)
            : [...currentCategories, category];

        if (nextCategories.length === 0) {
            nextCategories = [category];
        }

        updateSchoolSettings({ unitConversionCategories: nextCategories });
    };

    const updateSetting = <K extends keyof Constraints>(key: K, value: Constraints[K]) => {
        const newSettings = { ...settings, [key]: value };
        setSettings(newSettings);
        saveProfile(current => ({ ...current, settings: newSettings }));
    };

    const handleNumberChange = (key: keyof typeof localInputs, value: string) => {
        setLocalInputs(prev => ({ ...prev, [key]: value }));
    };

    const handleNumberBlur = (key: keyof typeof localInputs, settingKey: keyof Constraints, min: number, max?: number) => {
        let val = parseInt(localInputs[key], 10);
        if (isNaN(val)) val = min;
        if (val < min) val = min;
        if (max !== undefined && val > max) val = max;

        setLocalInputs(prev => ({ ...prev, [key]: val.toString() }));
        updateSetting(settingKey, val as Constraints[keyof Constraints]);
    };

    const handleSchoolMaxValueBlur = () => {
        let val = parseInt(localInputs.schoolMaxValue, 10);
        if (isNaN(val)) val = DEFAULT_SCHOOL_SETTINGS.maxValue ?? 20;
        if (val < 10) val = 10;
        if (val > 1000) val = 1000;

        setLocalInputs(prev => ({ ...prev, schoolMaxValue: val.toString() }));
        updateSchoolSettings({ maxValue: val, ...(schoolSettings.grade === 'grade1' && val === 10 ? { crossingTensMode: 'non_crossing' } : {}) });
    };

    const handleSchoolMaxSecondOperandBlur = () => {
        const raw = localInputs.schoolMaxSecondOperand.trim();
        if (raw === '' || raw === '0') {
            setLocalInputs(prev => ({ ...prev, schoolMaxSecondOperand: '' }));
            updateSchoolSettings({ maxSecondOperand: undefined });
            return;
        }
        let val = parseInt(raw, 10);
        const min = schoolSettings.grade === 'grade1' ? 1 : 2;
        if (isNaN(val) || val < min) val = min;
        if (val > 1000) val = 1000;
        setLocalInputs(prev => ({ ...prev, schoolMaxSecondOperand: val.toString() }));
        updateSchoolSettings({ maxSecondOperand: val, ...(val === 1 ? { crossingTensMode: 'non_crossing' } : {}) });
    };

    const handleSchoolIndianNumberBlur = (field: 'schoolIndianDividend' | 'schoolIndianDivisor') => {
        let val = parseInt(localInputs[field], 10);
        if (isNaN(val)) {
            val = field === 'schoolIndianDividend'
                ? (DEFAULT_SCHOOL_SETTINGS.maxIndianDividend ?? 100)
                : (DEFAULT_SCHOOL_SETTINGS.maxIndianDivisor ?? 9);
        }

        if (field === 'schoolIndianDividend') {
            if (val < 10) val = 10;
            if (val > 9999) val = 9999;
            setLocalInputs(prev => ({ ...prev, schoolIndianDividend: val.toString() }));
            updateSchoolSettings({ maxIndianDividend: val });
            return;
        }

        if (val < 2) val = 2;
        if (val > 99) val = 99;
        setLocalInputs(prev => ({ ...prev, schoolIndianDivisor: val.toString() }));
        updateSchoolSettings({ maxIndianDivisor: val });
    };

    const handleSchoolLongNumberBlur = (field: 'schoolLongDividend' | 'schoolLongDivisor') => {
        let val = parseInt(localInputs[field], 10);
        if (isNaN(val)) {
            val = field === 'schoolLongDividend'
                ? (DEFAULT_SCHOOL_SETTINGS.maxLongDividend ?? 100)
                : (DEFAULT_SCHOOL_SETTINGS.maxLongDivisor ?? 9);
        }

        if (field === 'schoolLongDividend') {
            if (val < 10) val = 10;
            if (val > 9999) val = 9999;
            setLocalInputs(prev => ({ ...prev, schoolLongDividend: val.toString() }));
            updateSchoolSettings({ maxLongDividend: val });
            return;
        }

        if (val < 2) val = 2;
        if (val > 99) val = 99;
        setLocalInputs(prev => ({ ...prev, schoolLongDivisor: val.toString() }));
        updateSchoolSettings({ maxLongDivisor: val });
    };

    const toggleOp = (op: Constraints['allowedOperations'][number]) => {
        const current = settings.allowedOperations;
        let next = current.includes(op)
            ? current.filter(item => item !== op)
            : [...current, op];

        if (next.length === 0) next = ['+'];
        updateSetting('allowedOperations', next);
    };

    const renderSchoolConfig = () => {
        const isGrade1 = schoolSettings.grade === 'grade1';
        const isGrade2 = schoolSettings.grade === 'grade2';
        const isGrade1To3 = schoolSettings.grade === 'grade1' || schoolSettings.grade === 'grade2' || schoolSettings.grade === 'grade3';
        const multiplicationEnabled = schoolSettings.enabledTopics.includes('multiplication');
        const divisionEnabled = schoolSettings.enabledTopics.includes('division');
        const indianDivisionEnabled = schoolSettings.enabledTopics.includes('indian_division');
        const longDivisionEnabled = schoolSettings.enabledTopics.includes('long_division');
        const unitConversionEnabled = schoolSettings.enabledTopics.includes('unit_conversion');
        const compactNumberGridStyle: React.CSSProperties = {
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '0.5rem',
            width: '100%',
        };
        const compactNumberButtonStyle = (active: boolean): React.CSSProperties => ({
            minWidth: 0,
            padding: '0.75rem 0',
            background: active ? undefined : 'rgba(255,255,255,0.1)',
        });
        const availableTopicSet = new Set<SchoolTopic>(schoolCapabilities.availableTopics);
        const groupedTopicSet = new Set<SchoolTopic>(GROUPED_SCHOOL_TOPICS.flatMap(group => group.topics));
        const visibleTopicGroups = GROUPED_SCHOOL_TOPICS
            .map(group => ({
                ...group,
                topics: group.topics.filter(topic => availableTopicSet.has(topic)),
            }))
            .filter(group => group.topics.length > 0);
        const standaloneTopics = schoolCapabilities.availableTopics.filter(topic =>
            !groupedTopicSet.has(topic));
        const previewKey = JSON.stringify({ ...schoolSettings, enabledTopics: undefined, challengeTopics: undefined });
        const renderTopicCheckbox = (topic: SchoolTopic, nested = false) => {
            const checked = schoolSettings.enabledTopics.includes(topic);
            const challengeTopics = schoolSettings.challengeTopics ?? [];
            const higher = challengeTopics.includes(topic);
            const title = getSchoolTopicOptionLabel(topic, schoolSettings.grade);
            return (
                <div className="topic-option" key={topic}>
                <label
                    className="flex items-center gap-2"
                    style={{
                        cursor: 'pointer',
                        fontWeight: 'normal',
                        margin: 0,
                        padding: nested ? '0.45rem 0.55rem' : '0.55rem 0.65rem',
                        borderRadius: '0.6rem',
                        background: checked ? 'rgba(59,130,246,0.16)' : 'rgba(255,255,255,0.06)',
                        border: checked ? '1px solid rgba(147,197,253,0.35)' : '1px solid rgba(255,255,255,0.08)',
                        minWidth: 0,
                    }}
                >
                    <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSchoolTopic(topic)}
                    />
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                        {title}
                    </span>
                </label>
                <TopicPreview key={previewKey + higher} profile={liveProfile} topic={topic} />
                {checked && <select className="input" aria-label={`Náročnosť – ${title}`}
                    value={higher ? 'higher' : 'normal'}
                    onChange={event => updateSchoolSettings({ challengeTopics: event.target.value === 'higher'
                        ? [...challengeTopics, topic] : challengeTopics.filter(t => t !== topic) })}>
                    <option value="normal">Podľa ročníka</option>
                    <option value="higher">Vyššia</option>
                </select>}
                </div>
            );
        };

        return (
            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="card glass flex flex-col gap-4 min-w-0" style={{ width: '100%', overflowX: 'hidden' }}>
                <div>
                    <label>Ročník</label>
                    <small style={{display: 'block'}}>Každý ročník má vlastné témy a železnicu. Ak chcete upraviť starší ročník, vyberte ho a po úprave sa vráťte k aktuálnemu.</small>
                    <div className="flex gap-2 flex-wrap" style={{ minWidth: 0 }}>
                        {grades.map((grade) => (
                            <button
                                key={grade}
                                type="button"
                                className={`btn ${schoolSettings.grade === grade ? 'btn-primary' : ''}`}
                                style={{ background: schoolSettings.grade === grade ? '' : 'rgba(255,255,255,0.1)', flex: '1 1 8rem', minWidth: 0 }}
                                onClick={() => updateSchoolGrade(grade)}
                            >
                                {grade === 'grade1' ? '1. ročník' : grade === 'grade2' ? '2. ročník' : grade === 'grade3' ? '3. ročník' : grade === 'grade4' ? '4. ročník' : '5. ročník'}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <label>Typ zadania</label>
                    <div className="flex gap-4 flex-wrap">
                        {([
                            { key: 'standard', label: 'Klasické' },
                            { key: 'missing', label: 'Doplňovačka' },
                        ] as { key: 'standard' | 'missing'; label: string }[]).map(({ key, label }) => {
                            const checked = schoolSettings.problemFormat === key || schoolSettings.problemFormat === 'mixed';
                            return (
                                <label key={key} className="flex items-center gap-2" style={{ cursor: 'pointer', fontWeight: 'normal' }}>
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => {
                                            const stdOn = schoolSettings.problemFormat === 'standard' || schoolSettings.problemFormat === 'mixed';
                                            const misOn = schoolSettings.problemFormat === 'missing' || schoolSettings.problemFormat === 'mixed';
                                            let nextStd = key === 'standard' ? !stdOn : stdOn;
                                            const nextMis = key === 'missing' ? !misOn : misOn;
                                            if (!nextStd && !nextMis) nextStd = true;
                                            const nextFormat: ProblemFormat = nextStd && nextMis ? 'mixed' : nextStd ? 'standard' : 'missing';
                                            updateSchoolSettings({ problemFormat: nextFormat });
                                        }}
                                    />
                                    {label}
                                </label>
                            );
                        })}
                    </div>
                </div>

                <div>
                    <h3>Vybrané témy · {schoolSettings.enabledTopics.length} z {availableTopicSet.size}</h3>
                    <div className="topic-actions">
                        <button className="soft" type="button" onClick={() => updateSchoolSettings({ enabledTopics: [...availableTopicSet] })}>Vybrať všetko</button>
                        <button className="soft" type="button" onClick={() => updateSchoolSettings({ enabledTopics: [] })}>Zrušiť výber</button>
                    </div>
                    {!canStartTraining && <p role="status">Vyberte aspoň jednu tému.</p>}
                    <div style={{ display: 'grid', gap: '0.75rem', minWidth: 0 }}>
                        {visibleTopicGroups.map(group => (
                            <div
                                key={group.title}
                                style={{
                                    border: '1px solid rgba(148,163,184,0.16)',
                                    borderRadius: '0.75rem',
                                    padding: '0.75rem',
                                    background: 'rgba(15,23,42,0.24)',
                                    minWidth: 0,
                                }}
                            >
                                <div style={{ fontWeight: 800, color: '#e2e8f0', marginBottom: '0.55rem' }}>
                                    {group.title}
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: group.topics.includes('indian_multiplication') ? '1fr' : 'repeat(auto-fit, minmax(12rem, 1fr))', gap: '0.55rem' }}>
                                    {group.topics.map(topic => renderTopicCheckbox(topic, true))}
                                </div>
                                {latticeActive && group.topics.includes('indian_multiplication') && (
                                    <section className="flex flex-col gap-2">
                                        {!onlyLattice && <p>Mriežky sa náhodne striedajú s ostatnými témami. Počet príkladov platí pre celý tréning.</p>}
                                        <button type="button" className="soft" onClick={onLatticeTutorial}>Ukázať postup</button>
                                    </section>
                                )}
                            </div>
                        ))}
                        {standaloneTopics.length > 0 && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: '0.55rem' }}>
                                {standaloneTopics.map(topic => renderTopicCheckbox(topic))}
                            </div>
                        )}
                    </div>
                </div>

                {isGrade1To3 && (
                    <>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))', gap: '1rem' }}>
                            <div>
                                <label>Prvé číslo do</label>
                                <input
                                    type="number"
                                    className="input"
                                    min={10}
                                    max={1000}
                                    step={1}
                                    value={localInputs.schoolMaxValue}
                                    onChange={(e) => setLocalInputs(prev => ({ ...prev, schoolMaxValue: e.target.value }))}
                                    onBlur={handleSchoolMaxValueBlur}
                                    onFocus={(e) => e.target.select()}
                                />
                            </div>
                            <div>
                                <label>Druhé číslo do</label>
                                <input
                                    type="number"
                                    className="input"
                                    min={isGrade1 ? 1 : 2}
                                    max={1000}
                                    step={1}
                                    placeholder="bez limitu"
                                    value={localInputs.schoolMaxSecondOperand}
                                    onChange={(e) => setLocalInputs(prev => ({ ...prev, schoolMaxSecondOperand: e.target.value }))}
                                    onBlur={handleSchoolMaxSecondOperandBlur}
                                    onFocus={(e) => e.target.select()}
                                />
                            </div>
                        </div>

                        <div>
                            <label>Prechod cez desiatku</label>
                            {isGrade1 && <p className="text-sm">Pri voľbe S prechodom trénujeme napríklad 8 + 5 a 13 − 5. Limit 10 sa zvýši na 20 a obmedzenie druhého čísla na 1 sa vypne.</p>}
                            <div className="flex gap-2 flex-wrap" style={{ minWidth: 0 }}>
                                {([
                                    { value: 'non_crossing', label: 'Bez prechodu' },
                                    { value: 'crossing', label: 'S prechodom' },
                                ] as const).map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        className={`btn ${schoolSettings.crossingTensMode === option.value ? 'btn-primary' : ''}`}
                                        style={{ background: schoolSettings.crossingTensMode === option.value ? '' : 'rgba(255,255,255,0.1)', flex: '1 1 9rem', minWidth: 0 }}
                                        onClick={() => {
                                            if (isGrade1 && option.value === 'crossing') {
                                                updateSchoolSettings({
                                                    crossingTensMode: 'crossing', restrictToRoundTens: false,
                                                    maxValue: (schoolSettings.maxValue ?? 10) <= 10 ? 20 : schoolSettings.maxValue,
                                                    maxSecondOperand: schoolSettings.maxSecondOperand === 1 ? undefined : schoolSettings.maxSecondOperand,
                                                });
                                            } else updateSchoolSettings({ crossingTensMode: option.value });
                                        }}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={schoolSettings.restrictToRoundTens ?? false}
                                onChange={(e) => updateSchoolSettings({ restrictToRoundTens: e.target.checked,
                                    ...(isGrade1 && e.target.checked ? { crossingTensMode: 'non_crossing', maxValue: Math.max(20, schoolSettings.maxValue ?? 10) } : {}) })}
                            />
                            <span>Obmedziť na pripočítavanie a odpočítavanie desiatok</span>
                        </div>
                    </>
                )}

                {multiplicationEnabled && (
                    <div>
                        <label>Násobilky na precvičenie</label>
                        {schoolCapabilities.multiplication.forceAllTables ? (
                            <div style={{ color: '#cbd5e1' }}>Náročnejšie dvojice z násobiliek 3, 4, 6, 7, 8 a 9. Súčin je aspoň 24.</div>
                        ) : (
                            <div style={compactNumberGridStyle}>
                                {schoolCapabilities.multiplication.selectableTables.map((table) => {
                                    const active = schoolSettings.multiplicationTables?.includes(table) ?? false;
                                    return (
                                        <button
                                            key={table}
                                            type="button"
                                            className={`btn ${active ? 'btn-primary' : ''}`}
                                            style={compactNumberButtonStyle(active)}
                                            onClick={() => toggleSelectableNumber(
                                                'multiplicationTables',
                                                table,
                                                schoolCapabilities.multiplication.selectableTables[0]
                                            )}
                                        >
                                            {table}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {divisionEnabled && (
                    <div>
                        <label>Delitelia na precvičenie</label>
                        {schoolCapabilities.division.forceAllDivisors ? (
                            <div style={{ color: '#cbd5e1' }}>Deliteľ aj podiel sú z čísel 3, 4, 6, 7, 8 a 9. Delenec je aspoň 24.</div>
                        ) : (
                            <div style={compactNumberGridStyle}>
                                {schoolCapabilities.division.selectableDivisors.map((divisor) => {
                                    const active = schoolSettings.divisionDivisors?.includes(divisor) ?? false;
                                    return (
                                        <button
                                            key={divisor}
                                            type="button"
                                            className={`btn ${active ? 'btn-primary' : ''}`}
                                            style={compactNumberButtonStyle(active)}
                                            onClick={() => toggleSelectableNumber(
                                                'divisionDivisors',
                                                divisor,
                                                schoolCapabilities.division.selectableDivisors[0]
                                            )}
                                        >
                                            {divisor}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {unitConversionEnabled && (
                    <div>
                        <label>Podtémy premeny jednotiek</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))', gap: '0.55rem' }}>
                            {UNIT_CONVERSION_CATEGORIES.map((category) => {
                                const activeCategories = schoolSettings.unitConversionCategories?.length
                                    ? schoolSettings.unitConversionCategories
                                    : UNIT_CONVERSION_CATEGORIES;
                                const active = activeCategories.includes(category);
                                return (
                                    <label
                                        key={category}
                                        className="flex items-center gap-2"
                                        style={{
                                            cursor: 'pointer',
                                            fontWeight: 'normal',
                                            margin: 0,
                                            padding: '0.55rem 0.65rem',
                                            borderRadius: '0.6rem',
                                            background: active ? 'rgba(59,130,246,0.16)' : 'rgba(255,255,255,0.06)',
                                            border: active ? '1px solid rgba(147,197,253,0.35)' : '1px solid rgba(255,255,255,0.08)',
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={active}
                                            onChange={() => toggleUnitConversionCategory(category)}
                                        />
                                        <span>{UNIT_CONVERSION_CATEGORY_LABELS[category]}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                )}

                {indianDivisionEnabled && (
                    <div className="p-2 border border-white/10 rounded">
                        <label>Indické delenie</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))', gap: '1rem', marginTop: '0.5rem' }}>
                            <div>
                                <span className="text-xs block mb-1">Max delenec</span>
                                <input
                                    type="number"
                                    className="input"
                                    min={10}
                                    max={9999}
                                    value={localInputs.schoolIndianDividend}
                                    onChange={(e) => setLocalInputs(prev => ({ ...prev, schoolIndianDividend: e.target.value }))}
                                    onBlur={() => handleSchoolIndianNumberBlur('schoolIndianDividend')}
                                    onFocus={(e) => e.target.select()}
                                />
                            </div>
                            <div>
                                <span className="text-xs block mb-1">Max deliteľ</span>
                                <input
                                    type="number"
                                    className="input"
                                    min={2}
                                    max={99}
                                    value={localInputs.schoolIndianDivisor}
                                    onChange={(e) => setLocalInputs(prev => ({ ...prev, schoolIndianDivisor: e.target.value }))}
                                    onBlur={() => handleSchoolIndianNumberBlur('schoolIndianDivisor')}
                                    onFocus={(e) => e.target.select()}
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-2" style={{ marginTop: '0.75rem' }}>
                            <input
                                type="checkbox"
                                checked={schoolSettings.allowIndianDivisionRemainder ?? false}
                                onChange={(e) => updateSchoolSettings({ allowIndianDivisionRemainder: e.target.checked })}
                            />
                            <span>Povoliť zvyšok vo výsledku</span>
                        </div>
                    </div>
                )}

                {longDivisionEnabled && (
                    <div className="p-2 border border-white/10 rounded">
                        <label>Klasické písomné delenie</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))', gap: '1rem', marginTop: '0.5rem' }}>
                            <div>
                                <span className="text-xs block mb-1">Max delenec</span>
                                <input
                                    type="number"
                                    className="input"
                                    min={10}
                                    max={9999}
                                    value={localInputs.schoolLongDividend}
                                    onChange={(e) => setLocalInputs(prev => ({ ...prev, schoolLongDividend: e.target.value }))}
                                    onBlur={() => handleSchoolLongNumberBlur('schoolLongDividend')}
                                    onFocus={(e) => e.target.select()}
                                />
                            </div>
                            <div>
                                <span className="text-xs block mb-1">Max deliteľ</span>
                                <input
                                    type="number"
                                    className="input"
                                    min={2}
                                    max={99}
                                    value={localInputs.schoolLongDivisor}
                                    onChange={(e) => setLocalInputs(prev => ({ ...prev, schoolLongDivisor: e.target.value }))}
                                    onBlur={() => handleSchoolLongNumberBlur('schoolLongDivisor')}
                                    onFocus={(e) => e.target.select()}
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-2" style={{ marginTop: '0.75rem' }}>
                            <input
                                type="checkbox"
                                checked={schoolSettings.allowLongDivisionRemainder ?? false}
                                onChange={(e) => updateSchoolSettings({ allowLongDivisionRemainder: e.target.checked })}
                            />
                            <span>Povoliť zvyšok vo výsledku</span>
                        </div>
                    </div>
                )}

                <div style={{ color: '#cbd5e1', fontSize: '0.95rem' }}>
                        {isGrade1
                            ? 'V režime Učím sa znázornia guľôčky sčítanie a odčítanie do 20. Pri prechode cez 10 si dieťa môže prejsť oba kroky.'
                            : isGrade2
                        ? 'Generovanie používa iba jednoduché príklady s jednou operáciou. Limit "do N" určuje hornú hranicu výsledku pri sčítaní a hornú hranicu čísla, od ktorého sa odčítava.'
                        : schoolSettings.grade === 'grade3'
                            ? 'Tretí ročník je zameraný na násobilku, delenie a sčítanie a odčítanie dvojciferných čísel do 100.'
                        : schoolSettings.grade === 'grade4'
                            ? 'Štvrtý ročník má samostatne sčítanie/odčítanie, základnú násobilku/delenie a nové príklady s trojmiestnym číslom krát alebo delené jednomiestnym.'
                        : indianDivisionEnabled
                            ? 'Indické delenie ide krok po kroku. Žiak v každom kroku zadáva číslicu podielu a zvyšok, ktorý sa prenáša do ďalšieho kroku.'
                            : 'Piataci riešia náročnejšie príklady z násobilky, viackrokové slovné úlohy a zaokrúhľujú štvorciferné čísla.'}
                </div>

                {tutorialCategories.length > 0 && (
                    <button
                        type="button"
                        className="btn w-full"
                        style={{ background: 'rgba(255,255,255,0.08)' }}
                        onClick={onOpenTutorialLibrary}
                    >
                        Otvoriť tutoriály
                    </button>
                )}
            </motion.div>
        );
    };

    const renderCustomConfig = () => (
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="card glass flex flex-col gap-4">
            <div>
                <label>Operácie</label>
                <div className="flex gap-2 flex-wrap">
                    {(['+', '-', '*', '/'] as MathOperation[]).map((op) => (
                        <button
                            key={op}
                            type="button"
                            className={`btn ${settings.allowedOperations.includes(op) ? 'btn-primary' : ''}`}
                            style={{ minWidth: '3rem', background: settings.allowedOperations.includes(op) ? '' : 'rgba(255,255,255,0.1)' }}
                            onClick={() => toggleOp(op)}
                        >
                            {op}
                        </button>
                    ))}
                </div>
            </div>
            <div className="mt-2 flex items-center gap-2">
                <input
                    type="checkbox"
                    checked={settings.allowParentheses || false}
                    onChange={e => updateSetting('allowParentheses', e.target.checked)}
                />
                <span>Povoliť zátvorky ( )</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
                <input
                    type="checkbox"
                    checked={settings.allowCrossingTens !== false}
                    onChange={e => updateSetting('allowCrossingTens', e.target.checked)}
                />
                <span>Prechod cez desiatku (napr. 8+5, 14-6)</span>
            </div>

            <div className="grid-cols-2 gap-4" style={{ display: 'grid' }}>
                <div>
                    <label>Počet čísel (min 2)</label>
                    <input
                        type="number" className="input" min={2} max={10}
                        value={localInputs.maxNumbers}
                        onChange={e => handleNumberChange('maxNumbers', e.target.value)}
                        onBlur={() => handleNumberBlur('maxNumbers', 'maxNumbers', 2, 10)}
                        onFocus={(e) => e.target.select()}
                    />
                </div>
                <div>
                    <label>Limit výsledku (Sčítanie, min 10)</label>
                    <input
                        type="number" className="input" min={10}
                        value={localInputs.maxSumResult}
                        onChange={e => handleNumberChange('maxSumResult', e.target.value)}
                        onBlur={() => handleNumberBlur('maxSumResult', 'maxSumResult', 10)}
                        onFocus={(e) => e.target.select()}
                    />
                </div>
            </div>

            <div className="flex items-center gap-2" style={{ background: 'rgba(0,0,0,0.2)', padding: '0.5rem', borderRadius: '0.5rem', marginTop: '0.5rem' }}>
                <input
                    type="checkbox"
                    checked={settings.missingOperand || false}
                    onChange={e => updateSetting('missingOperand', e.target.checked)}
                />
                <span style={{ fontWeight: 'bold' }}>Doplňovačka (1 + ? = 2)</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="flex items-center gap-2" style={{ background: 'rgba(0,0,0,0.2)', padding: '0.5rem', borderRadius: '0.5rem' }}>
                    <input
                        type="checkbox"
                        checked={settings.allowNegativeIntermediates}
                        onChange={e => updateSetting('allowNegativeIntermediates', e.target.checked)}
                    />
                    <span style={{ fontSize: '0.9rem' }}>Záporné medzivýsledky</span>
                </div>
                <div className="flex items-center gap-2" style={{ background: 'rgba(0,0,0,0.2)', padding: '0.5rem', borderRadius: '0.5rem' }}>
                    <input
                        type="checkbox"
                        checked={settings.allowNegativeResult}
                        onChange={e => updateSetting('allowNegativeResult', e.target.checked)}
                    />
                    <span style={{ fontSize: '0.9rem' }}>Záporný výsledok</span>
                </div>
            </div>

            {settings.allowedOperations.includes('*') && (
                <div className="p-2 border border-white/10 rounded">
                    <label className="text-sm text-blue-300">Pravidlá násobenia</label>
                    <div className="grid-cols-2 gap-2 mt-2" style={{ display: 'grid' }}>
                        <div>
                            <span className="text-xs block mb-1">Max súčin</span>
                            <input
                                type="number" className="input"
                                value={localInputs.maxMulProduct}
                                onChange={e => handleNumberChange('maxMulProduct', e.target.value)}
                                onBlur={() => handleNumberBlur('maxMulProduct', 'maxMulProduct', 10, 1000)}
                                onFocus={(e) => e.target.select()}
                            />
                        </div>
                        <div>
                            <span className="text-xs block mb-1">Max činiteľ</span>
                            <input
                                type="number" className="input"
                                value={localInputs.maxOneNumberInMul}
                                onChange={e => handleNumberChange('maxOneNumberInMul', e.target.value)}
                                onBlur={() => handleNumberBlur('maxOneNumberInMul', 'maxOneNumberInMul', 2, 100)}
                                onFocus={(e) => e.target.select()}
                            />
                        </div>
                    </div>
                </div>
            )}

            {settings.allowedOperations.includes('/') && (
                <div className="p-2 border border-white/10 rounded">
                    <label className="text-sm text-purple-300">Pravidlá delenia</label>
                    <div className="mt-2 text-xs">
                        <div className="flex items-center gap-2 mb-2">
                            <input
                                type="checkbox"
                                checked={settings.requireIntegerDivision}
                                onChange={e => updateSetting('requireIntegerDivision', e.target.checked)}
                            />
                            <span>Len celé čísla</span>
                        </div>
                        <div>
                            <span>Max deliteľ</span>
                            <input
                                type="number" className="input mt-1"
                                value={localInputs.maxDivisor}
                                onChange={e => handleNumberChange('maxDivisor', e.target.value)}
                                onBlur={() => handleNumberBlur('maxDivisor', 'maxDivisor', 2, 100)}
                                onFocus={(e) => e.target.select()}
                            />
                        </div>
                    </div>
                </div>
            )}
        </motion.div>
    );

    const [page, setPage] = useState<'home' | 'pin' | 'parent' | 'training' | 'games' | 'wins' | 'honors'>('home');
    const speech = speechPreferences(profile);
    const young = effectiveMode === 'school' && ['grade1', 'grade2'].includes(schoolSettings.grade);
    const saved = React.useMemo(() => profile.mode === 'school' && canStartTraining ? loadDraft(profile.id, resolveProfileConstraints(profile)) : undefined, [profile, canStartTraining]);
    const start = (style = config.practiceStyle ?? 'classic') => {
        if (saved && !window.confirm('Začať odznova a zrušiť rozpracovanú sériu?')) return;
        clearDraft(profile.id);
        onStart(config.problemCount || 10, style, { ...config, practiceStyle: style });
    };
    const custom = effectiveMode === 'custom';
    const practice = () => weakestProgressTopics.length ? onStartRecommended() : start('classic');
    return (
        <main className="child-menu" key={page}>
            <div className="menu-bar">
                {page === 'home' ? <strong>{profile.name}</strong> : <button className="soft" onClick={() => setPage('home')}>← Domov</button>}
                <button className="soft" onClick={onLogout}><LogOut size={18}/> Zmeniť profil</button>
            </div>
            {page === 'home' && <>
                <MathBuddy mood="happy" size={76} message={`Ahoj, ${profile.name}! Ideme počítať?`} />
                <div className="star-line">⭐ {profile.progress?.totalStars ?? 0} hviezd · {profile.progress?.sessionsCompleted ?? 0} výprav</div>
                {saved && <button className="btn btn-primary" onClick={() => onStart(saved.problems.length, 'classic', config)}>
                    Pokračovať · {saved.index + 1} z {saved.problems.length}
                </button>}
                <button className="btn btn-primary launch" disabled={!canStartTraining} onClick={() => start()}>
                    <Play fill="currentColor"/> Poďme počítať
                    <small>{onlyLattice
                        ? `Indické násobenie · ${latticeCount} príkladov · ${modeLabels[effectiveTrainingMode]}${effectiveTrainingMode === 'learn' ? ' · ' + latticeModes[config.latticeMode ?? 'solo'] : ''}`
                        : `${config.practiceStyle === 'grid_puzzle' ? 'Mriežková hra · ' : config.practiceStyle === 'platform_adventure' ? 'Skákacia výprava · ' : ''}${config.problemCount || 10} príkladov · ${modeLabels[effectiveTrainingMode]}`}</small>
                </button>
                {!custom && profile.expressEnabled !== false && <button className="soft" onClick={onExpress}><TrainFront/> Matematický expres</button>}
                {!canStartTraining && <p>V nastaveniach pre rodiča vyber tému.</p>}
                {custom && <button className="soft" onClick={() => setPage('training')}><Pencil size={18}/> Zmeniť tréning</button>}
                <div className="tiles">
                    {custom && <button onClick={() => setPage('games')}><Gamepad2/>Hry</button>}
                    <button onClick={onOpenTutorialLibrary}><BookOpen/>Ako na to</button>
                    <button onClick={() => setPage('wins')}><Trophy/>Moje úspechy</button>
                    {custom && <button disabled={!canStartTraining && !weakestProgressTopics.length} onClick={practice}><Target/>Precvičiť</button>}
                </div>
                <button className="soft" onClick={() => setPage(profile.parentPin ? 'pin' : 'parent')}><Settings size={19}/> Nastavenia pre rodiča</button>
            </>}
            {page === 'honors' && profile.expressEnabled !== false &&
                <HallOfFame profile={profile} back={() => setPage('wins')} />}
            {page === 'wins' && <section className="card glass">
                <h2>Moje úspechy</h2>
                {profile.expressEnabled !== false && <button className="soft" onClick={() => setPage('honors')}><Trophy/> Sieň slávy</button>}
                <p>⭐ Hviezdy · {profile.progress?.totalStars ?? 0}</p>
                <p>🔥 Najdlhšia séria · {profile.progress?.bestStreak ?? 0}</p>
                {profile.explorer && <p>📚 Objaviteľ</p>}
                {profile.progress?.badges?.map(badge => <p key={badge}>{badge}</p>)}
                {custom && <button className="soft" onClick={onOpenProgress}>Pozrieť pokrok</button>}
            </section>}
            {page === 'games' && <>
                <h2>Vyber si hru</h2>
                <button className="soft" disabled={!canStartTraining} onClick={() => start('grid_puzzle')}>▦ Mriežková hra</button>
                <button className="soft" disabled={!canStartTraining} onClick={() => start('platform_adventure')}>🦊 Skákacia výprava</button>
                {profile.expressEnabled !== false && <button className="soft" onClick={onExpress}><TrainFront/> Matematický expres</button>}
                <p>Za 20 alebo 50 správnych príkladov v bežnom tréningu ťa čaká basketbal alebo tanky.</p>
            </>}
            {(page === 'training' || page === 'parent') && <section className="card glass training-card">
                <h2>Tréning</h2>
                <div className="flex flex-col gap-4">
                    <div role="group" aria-labelledby="training-count">
                        <h3 id="training-count">Počet príkladov</h3>
                        <div className="adventure-counts">
                            {[5, 10, 20, 50].map(n => (
                                <button key={n} type="button" className="btn adventure-count-btn"
                                    aria-pressed={config.problemCount === n}
                                    onClick={() => custom ? updateSetting('problemCount', n) : updateSchoolSettings({
                                        problemCount: n,
                                        ...(schoolSettings.grade === 'grade3' ? { indianMultiplicationCount: n } : {}),
                                    })}>
                                    <strong>{n}</strong>
                                </button>
                            ))}
                        </div>
                    </div>
                    <div role="group" aria-labelledby="training-mode">
                        <h3 id="training-mode">Režim tréningu</h3>
                        <div className="training-modes">
                            {(Object.keys(modeLabels) as TrainingMode[]).map(mode =>
                                !(onlyLattice && mode === 'lightning') && (
                                    <button key={mode} type="button" className="btn"
                                        aria-pressed={effectiveTrainingMode === mode}
                                        onClick={() => updateTrainingMode(mode)}>
                                        {modeLabels[mode]}
                                    </button>
                                ))}
                        </div>
                    </div>
                    {latticeActive ? <>
                        {!(onlyLattice && effectiveTrainingMode === 'test') && <div>
                            <label htmlFor="lattice-mode">Režim indického násobenia</label>
                            <select className="input" id="lattice-mode" disabled={gridTest}
                                value={gridTest ? 'test' : schoolSettings.latticeMode ?? 'solo'}
                                onChange={event => updateSchoolSettings({ latticeMode: event.target.value as keyof typeof latticeModes })}>
                                {Object.entries(latticeModes).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
                            </select>
                        </div>}
                        {effectiveTrainingMode === 'lightning' && <small>V Bleskovke majú mriežky neobmedzený čas.</small>}
                    </> : <div>
                        <label htmlFor="practice-style">Spôsob počítania</label>
                        <select id="practice-style" className="input" value={config.practiceStyle ?? 'classic'}
                            onChange={event => updatePracticeStyle(event.target.value as PracticeStyle)}>
                            <option value="classic">Klasické príklady</option>
                            <option value="grid_puzzle">Mriežková hra</option>
                            <option value="platform_adventure">Skákacia výprava</option>
                        </select>
                    </div>}
                    <small>Zmeny sa ukladajú automaticky. Rovnaký tréning spustíš aj z domovskej obrazovky.</small>
                    <button
                        type="button"
                        className="btn btn-primary w-full mt-2"
                        disabled={!canStartTraining}
                        style={!canStartTraining ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                        onClick={() => start()}
                    >
                        <Play size={20} className="mr-2" />
                        Poďme počítať
                    </button>
                    {!canStartTraining && (
                        <div className="text-center text-sm text-yellow-200">
                            Vyber aspoň jeden typ príkladov.
                        </div>
                    )}
                </div>
            </section>}
            {page === 'pin' && <ParentPin profile={profile} onSave={onSave} unlock={() => setPage('parent')} />}
            {page === 'parent' && <>
            {effectiveMode === 'school' && renderSchoolConfig()}
            <ExpressSettings profile={profile} save={onSave} />
            <section className="card glass">
                <h2>Pomoc pri učení</h2>
                <label className="pref">
                    <input type="checkbox" checked={speech.readingVoice}
                        onChange={e => onSave({...profile, readingVoice: e.target.checked})}/>
                    Čítať zadania a nápovedy
                </label>
                <label className="pref">
                    <input type="checkbox" checked={speech.praiseVoice}
                        onChange={e => onSave({...profile, praiseVoice: e.target.checked})}/>
                    Hlasové povzbudzovanie
                </label>
                <small>Aj pri vypnutom čítaní si dieťa môže zadanie vypočuť cez tlačidlo reproduktora.</small>
                {(['buddy','largeControls'] as const).map(key => <label key={key} className="pref">
                    <input type="checkbox" checked={profile[key] ?? (key === 'buddy' || young)}
                        onChange={e => onSave({...profile, [key]: e.target.checked})}/>
                    {{buddy:'Líška Matik',largeControls:'Väčšie ovládanie'}[key]}
                </label>)}
            </section>
            {(!custom || profile.parentPin) && <ParentPin profile={profile} onSave={onSave} />}
            <button className="soft" onClick={onOpenProgress}>Podrobné štatistiky</button>
            {profile.progress && (
                <div className="card glass">
                    <h2 className="text-center">Pokrok</h2>
                    <div style={{ color: '#cbd5e1', fontSize: '0.95rem', marginBottom: '0.75rem' }}>
                        Dokončené tréningy: {profile.progress.sessionsCompleted}
                    </div>
                    {weakestProgressTopics.length > 0 ? (
                        <div className="flex flex-col gap-2">
                            {weakestProgressTopics.map(item => (
                                <div key={item.topic} className="flex justify-between" style={{ background: 'rgba(255,255,255,0.06)', padding: '0.75rem', borderRadius: '0.75rem' }}>
                                    <span>{getTopicLabel(item.topic)}</span>
                                    <span style={{ color: item.accuracy < 70 ? '#fca5a5' : '#cbd5e1' }}>{item.accuracy}%</span>
                                </div>
                            ))}
                            <button
                                type="button"
                                className="btn btn-primary w-full"
                                onClick={onStartRecommended}
                            >
                                <Play size={20} className="mr-2" />
                                Poďme sa zlepšiť
                            </button>
                            <button
                                type="button"
                                className="btn w-full"
                                style={{ background: 'rgba(255,255,255,0.1)' }}
                                onClick={onOpenProgress}
                            >
                                <BarChart3 size={20} className="mr-2" />
                                Zobraziť štatistiky
                            </button>
                        </div>
                    ) : (
                        <div style={{ color: '#cbd5e1' }}>Po prvom tréningu sa tu zobrazia témy na precvičenie.</div>
                    )}
                </div>
            )}

            <div className="card glass">
                <label>Režim profilu</label>
                <div className="flex gap-2">
                    <button
                        type="button"
                        className={`btn w-full ${effectiveMode === 'school' ? 'btn-primary' : ''}`}
                        style={{ background: effectiveMode === 'school' ? '' : 'rgba(255,255,255,0.1)' }}
                        onClick={() => updateMode('school')}
                    >
                        Školský
                    </button>
                    <button
                        type="button"
                        className={`btn w-full ${effectiveMode === 'custom' ? 'btn-primary' : ''}`}
                        style={{ background: effectiveMode === 'custom' ? '' : 'rgba(255,255,255,0.1)' }}
                        onClick={() => updateMode('custom')}
                    >
                        Vlastný
                    </button>
                </div>
            </div>

            <button
                type="button"
                className="btn w-full"
                style={{ background: 'rgba(255,255,255,0.1)' }}
                onClick={onOpenContent}
            >
                <BookOpen size={20} className="mr-2" />
                Obsah pre rodiča/učiteľa
            </button>

            {custom && <>
            <button
                type="button"
                className="btn w-full justify-between"
                style={{
                    background: 'rgba(255,255,255,0.1)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    fontWeight: 600,
                    color: 'white'
                }}
                onClick={() => setShowConfig(!showConfig)}
            >
                <div className="flex items-center gap-2">
                    <Settings size={20} />
                    <span>Nastavenia obťažnosti</span>
                </div>
                <span>{showConfig ? 'Skryť' : 'Upraviť'}</span>
            </button>

            {showConfig && renderCustomConfig()}
            </>}

            <div
                style={{
                    color: '#94a3b8',
                    fontSize: '0.78rem',
                    textAlign: 'center',
                    lineHeight: 1.45,
                    paddingBottom: '0.5rem',
                }}
            >
                <h3>O aplikácii</h3>
                <a href="https://github.com/singerko/matematik" target="_blank" rel="noreferrer">GitHub projekt</a><br/>
                Build v{__APP_VERSION__} · {new Date(__BUILD_TIME__).toLocaleString('sk-SK')}
                {effectiveMode === 'school' && (
                    <div>Témy: {config.schoolTopics?.map(t => SCHOOL_TOPIC_LABELS[t]).join(', ') || 'žiadne'}</div>
                )}
            </div>
        </>}
        </main>
    );
};

export default SettingsForm;
