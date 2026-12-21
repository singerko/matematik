import { forRegion } from './lib/express/grades';
import type { SchoolGrade } from './lib/types';
import { correctCount, learning } from './lib/express/growth';
import { speechPreferences } from './lib/learning';
import { earnings } from './lib/express/economy';
import { permissions } from './lib/express/topics';
import { clearDraft, practiceDraft, newSeriesId } from './lib/draft';
import { adjustPractice } from './lib/generator';
import './learning.css';
import { lazy, Suspense, useState, useEffect, useCallback, useMemo } from 'react';
import { App as CapApp } from '@capacitor/app';
import { getProfiles, setActiveProfileId, getActiveProfileId, saveProfile } from './lib/storage';
import { type Constraints, type PracticeStyle, type Problem, type Profile, type TrainingResult, type TutorialId, type TutorialScript } from './lib/types';
import ProfileSelector from './components/ProfileSelector';
import { SplashScreen } from './components/SplashScreen';
import { SingerLandLogo } from './components/SingerLandLogo';
import { resolveProfileConstraints } from './lib/profileConstraints';
import { getTutorialCatalogForGrade } from './lib/tutorials/catalog';
import { createFollowUpProblem } from './lib/adaptivePractice';
import { updateProfileProgress, createProblemsFromDiary } from './lib/progress';
import { createRecommendedProblemsForTopic, createRecommendedProblemsFromProgress, createRecommendedProblemsFromRecentAndProgress } from './lib/progress';
import { type BasketballProgress } from './lib/basketballPhysics';
import { type TankPeer } from './components/TankLobby';
import { NearbyTank } from './lib/nearbyTank';

const Express = lazy(() => import('./components/express/Express'));
const SettingsForm = lazy(() => import('./components/SettingsForm'));
const GameSession = lazy(() => import('./components/GameSession'));
const GridPuzzleSession = lazy(() => import('./components/GridPuzzleSession'));
const PlatformAdventureSession = lazy(() => import('./components/PlatformAdventureSession'));
const Summary = lazy(() => import('./components/Summary'));
const MethodHelp = lazy(() => import('./components/MethodHelp'));
const TutorialLibrary = lazy(() => import('./components/TutorialLibrary'));
const ProgressDashboard = lazy(() => import('./components/ProgressDashboard'));
const ContentOverview = lazy(() => import('./components/ContentOverview'));
const RewardGameSelect = lazy(() => import('./components/RewardGameSelect'));
const BasketballGame = lazy(() => import('./components/BasketballGame'));
const TankLobby = lazy(() => import('./components/TankLobby'));
const TankGame = lazy(() => import('./components/TankGame'));

// Simple Route Enum
type Screen = 'EXPRESS' | 'PROFILE' | 'SETTINGS' | 'GAME' | 'SUMMARY' | 'REWARD_GAME_SELECT' | 'BASKETBALL' | 'BASKETBALL_BONUS' | 'TANK_LOBBY' | 'TANK_GAME' | 'TUTORIAL_LIBRARY' | 'TUTORIAL' | 'PROGRESS' | 'CONTENT';

function App() {
  const [splashDone, setSplashDone] = useState(false);
  const [screen, setScreen] = useState<Screen>('PROFILE');
  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null);
  const [gameResults, setGameResults] = useState<TrainingResult[]>([]);
  const [problemCount, setProblemCount] = useState(10);
  const [tutorialScript, setTutorialScript] = useState<TutorialScript | null>(null);
  const [initialProblems, setInitialProblems] = useState<Problem[]>([]);
  const [practiceStyle, setPracticeStyle] = useState<PracticeStyle>('classic');
  const [gameSettings, setGameSettings] = useState<Constraints | null>(null);
  const [rewardBalls, setRewardBalls] = useState(0);
  const [rewardMoney, setRewardMoney] = useState(0);
  const [rewardCompletedAt, setRewardCompletedAt] = useState(0);
  const [tankPeer, setTankPeer] = useState<TankPeer | null>(null);
  const [tankLocalMode, setTankLocalMode] = useState(false);
  const [basketballBonusBalls, setBasketballBonusBalls] = useState(0);
  const [basketballProgress, setBasketballProgress] = useState<BasketballProgress>({ balls: 0, shots: 0, baskets: 0, bonusRounds: 0 });

  useEffect(() => {
    // Load last active profile
    const profiles = getProfiles();
    const activeId = getActiveProfileId();
    if (activeId) {
      const p = profiles.find(x => x.id === activeId);
      if (p) {
        setCurrentProfile(p);
      }
    }
  }, []);

  const [visit, setVisit] = useState<SchoolGrade>();
  const playing = useMemo(() => currentProfile && visit ? forRegion(currentProfile, visit) ?? currentProfile : currentProfile,
    [currentProfile, visit]);
  const practiceId = currentProfile && visit ? currentProfile.id + '.review.' + visit : currentProfile?.id;
  const handleProfileSelect = async (profile: Profile) => {
    setVisit(undefined);
    if (profile.mode === 'school' && !profile.previousGrades) {
      try {
        const { restoreGrades } = await import('./lib/express/store');
        profile = await restoreGrades(profile);
      } catch {
        // A storage failure must not block ordinary training.
        console.warn('Staršie svety sa nepodarilo načítať.');
      }
    }
    setCurrentProfile(profile);
    setActiveProfileId(profile.id);
    setScreen('SETTINGS'); // Go to settings/menu after profile
  };

  const handleStartGame = (count: number, style: PracticeStyle = 'classic', settingsForGame?: Constraints) => {
    setProblemCount(count);
    setPracticeStyle(style);
    setGameSettings(settingsForGame ?? null);
    setInitialProblems([]);
    setScreen('GAME');
    setGameResults([]);
  };

  const [fromExpress,setFromExpress] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const handleGameComplete = (results: TrainingResult[]) => {
    if (currentProfile && results.length > 0) {
      const latest = getProfiles().find(p => p.id === currentProfile.id) ?? currentProfile;
      const updatedProfile = updateProfileProgress(latest, results, seriesId);
      const session = updatedProfile.progress?.sessionHistory?.find(item => item.id === seriesId);
      if (updatedProfile === latest && session) {
        clearDraft(practiceId!);
        setGameResults(session.results);
        setEarnedCoins(session.express?.coins ?? 0);
        setScreen('SUMMARY');
        return;
      }
      const coins = latest.expressEnabled === false ? 0 : earnings(results, latest.expressPace);
      if (session && latest.expressEnabled !== false) {
        const { region } = permissions(playing!);
        session.express = { region, coins };
        if (coins) updatedProfile.pendingCoins = [...(latest.pendingCoins ?? []),
          { id: seriesId, region, amount: coins, time: Date.parse(session.completedAt), learning: learning(results), correct: correctCount(results) }];
      }
      saveProfile(updatedProfile);
      clearDraft(practiceId!);
      setEarnedCoins(coins);
      if (coins) {
        // The profile retains unpaid receipts if the app closes before IndexedDB commits.
        void import('./lib/express/store').then(({updateWorld}) => updateWorld(latest.id, undefined, false, permissions(playing!).region))
          .catch(error => console.warn('Expres obnoví odmenu pri otvorení mapy.', error));
      }
      setCurrentProfile(updatedProfile);
    }

    setGameResults(results);
    setScreen('SUMMARY');
  };

  const handleBackToMenu = useCallback(() => {
    setVisit(undefined);
    setFromExpress(false);
    setInitialProblems([]);
    setGameSettings(null);
    setScreen('SETTINGS');
  }, []);

  const handleSummaryContinue = useCallback(() => {
    // V režime „Učím sa“ je opravená odpoveď úspech. Odmenu preto určuje
    // konečný výsledok každého príkladu, nie počet pokusov pred opravou.
    const perfect = gameResults.length === problemCount && gameResults.every(result => result.correct);
    const balls = perfect && problemCount === 20 ? 1 : perfect && problemCount === 50 ? 3 : 0;
    if (balls > 0 && initialProblems.length === 0) {
      setRewardBalls(balls);
      setRewardMoney(problemCount === 20 ? 60 : 200);
      setRewardCompletedAt(Date.now());
      setBasketballBonusBalls(0);
      setBasketballProgress({ balls, shots: 0, baskets: 0, bonusRounds: 0 });
      setScreen('REWARD_GAME_SELECT');
      return;
    }
    if (fromExpress) {
      setFromExpress(false);
      setScreen('EXPRESS');
      return;
    }
    handleBackToMenu();
  }, [fromExpress, gameResults, problemCount, initialProblems.length, handleBackToMenu]);

  const handleBonusComplete = (results: TrainingResult[]) => {
    if (results.length === 3 && results.every(result => result.correct)) {
      setBasketballBonusBalls(3);
      setScreen('BASKETBALL');
      return;
    }
    setScreen('BASKETBALL');
  };

  const handleBonusExit = useCallback(() => {
    setScreen('BASKETBALL');
  }, []);

  const handleRequestGameExit = useCallback(() => {
    const shouldExit = window.confirm('Naozaj chceš ukončiť počítanie? Rozpracované príklady sa stratia.');
    if (!shouldExit) return;
    if (currentProfile) clearDraft(practiceId!);

    setInitialProblems([]);
    setGameSettings(null);
    setScreen(fromExpress?'EXPRESS':'SETTINGS');
    setFromExpress(false);
  }, [currentProfile,fromExpress,practiceId]);

  const handlePracticeRecommended = (results: TrainingResult[]) => {
    const recommendedProblems = currentProfile
      ? createRecommendedProblemsFromRecentAndProgress(results, currentProfile.progress)
      : results
        .filter(result => !result.correct)
        .map(result => createFollowUpProblem(result.problem))
        .filter((problem): problem is Problem => Boolean(problem))
        .slice(0, 10);

    if (recommendedProblems.length === 0) return;

    setInitialProblems(activeConstraints ? recommendedProblems.map(p => adjustPractice(p,activeConstraints)) : recommendedProblems);
    setProblemCount(recommendedProblems.length);
    setPracticeStyle('classic');
    setGameSettings(null);
    setGameResults([]);
    setScreen('GAME');
  };

  const handlePracticeFromProgress = () => {
    if (!currentProfile) return;

    const recommendedProblems = createRecommendedProblemsFromProgress(currentProfile.progress);
    if (recommendedProblems.length === 0) return;

    setInitialProblems(activeConstraints ? recommendedProblems.map(p => adjustPractice(p,activeConstraints)) : recommendedProblems);
    setProblemCount(recommendedProblems.length);
    setPracticeStyle('classic');
    setGameSettings(null);
    setGameResults([]);
    setScreen('GAME');
  };

  const handlePracticeFromDiary = () => {
    if (!currentProfile) return;

    const diaryProblems = createProblemsFromDiary(currentProfile.progress);
    if (diaryProblems.length === 0) return;

    setInitialProblems(diaryProblems);
    setProblemCount(diaryProblems.length);
    setPracticeStyle('classic');
    setGameSettings(null);
    setGameResults([]);
    setScreen('GAME');
  };

  const handlePracticeTopic = (topic: string) => {
    const recommendedProblems = createRecommendedProblemsForTopic(topic);
    if (recommendedProblems.length === 0) return;

    setInitialProblems(activeConstraints ? recommendedProblems.map(p => adjustPractice(p,activeConstraints)) : recommendedProblems);
    setProblemCount(recommendedProblems.length);
    setPracticeStyle('classic');
    setGameSettings(null);
    setGameResults([]);
    setScreen('GAME');
  };

  const handleResetProgress = () => {
    if (!currentProfile) return;
    const latest = getProfiles().find(p => p.id === currentProfile.id) ?? currentProfile;
    const updatedProfile = { ...latest, progress: undefined };
    saveProfile(updatedProfile);
    setCurrentProfile(updatedProfile);
  };

  const handleLogout = () => {
    setCurrentProfile(null);
    setActiveProfileId('');
    setScreen('PROFILE');
  };

  const handleBack = useCallback(() => {
    if (screen === 'GAME') {
      handleRequestGameExit();
      return;
    }
    if (screen === 'SETTINGS') {
      setCurrentProfile(null);
      setActiveProfileId('');
      setScreen('PROFILE');
      return;
    }
    if (screen === 'TUTORIAL_LIBRARY') {
      setScreen('SETTINGS');
      return;
    }
    if (screen === 'TUTORIAL') {
      setScreen('TUTORIAL_LIBRARY');
      return;
    }
    if (screen === 'SUMMARY') {
      handleSummaryContinue();
      return;
    }
    if (screen === 'EXPRESS' || screen === 'REWARD_GAME_SELECT' || screen === 'BASKETBALL' || screen === 'BASKETBALL_BONUS' || screen === 'TANK_LOBBY' || screen === 'TANK_GAME') {
      handleBackToMenu();
      return;
    }
    if (screen === 'PROGRESS') {
      setScreen('SETTINGS');
      return;
    }
    if (screen === 'CONTENT') {
      setScreen('SETTINGS');
      return;
    }
    // PROFILE — ukončiť aplikáciu
    CapApp.exitApp();
  }, [handleRequestGameExit, handleSummaryContinue, handleBackToMenu, screen]);

  useEffect(() => {
    CapApp.addListener('backButton', handleBack);
    return () => { CapApp.removeAllListeners(); };
  }, [handleBack]);

  const handleOpenTutorialLibrary = () => {
    if (!currentProfile) return;
    setScreen('TUTORIAL_LIBRARY');
  };

  const handleOpenTutorial = async (tutorialId: TutorialId) => {
    if (!currentProfile) return;

    const { buildTutorialById } = await import('./lib/tutorials');
    const script = buildTutorialById(currentProfile, tutorialId);
    setTutorialScript(script);
    setScreen('TUTORIAL');
  };

  const activeConstraints = useMemo(() => currentProfile ? resolveProfileConstraints(currentProfile) : null, [currentProfile]);
  const draft = useMemo(() => screen === 'GAME' && currentProfile?.mode === 'school' && gameSettings
    && practiceStyle === 'classic' && !initialProblems.length
    ? practiceDraft(practiceId!, gameSettings) : undefined,
    [screen, currentProfile, practiceId, gameSettings, practiceStyle, initialProblems]);
  const seriesId = useMemo(() => screen === 'GAME' ? draft?.seriesId ?? newSeriesId() : '', [screen, draft]);
  const activeGameSettings = gameSettings ?? (initialProblems.length > 0 ? (activeConstraints ?? currentProfile?.settings ?? null) : null);
  // Bonusový GameSession musí dostať stabilný objekt. Inak jeho generovací efekt
  // pri každom renderi vytvorí nové príklady a prepína typ klávesnice.
  const bonusGameSettings = useMemo<Constraints | null>(() => (
    gameSettings ? { ...gameSettings, trainingMode: 'learn' } : null
  ), [gameSettings]);
  const tutorialCategories = currentProfile
    ? getTutorialCatalogForGrade(currentProfile.schoolSettings?.grade ?? 'grade4')
    : [];

  const young = playing?.mode === 'school' && ['grade1', 'grade2'].includes(playing.schoolSettings?.grade ?? '');
  const { readingVoice, praiseVoice } = speechPreferences(currentProfile);
  return (
    <div className="app-container" data-large={currentProfile?.largeControls ?? young} data-buddy={currentProfile?.buddy ?? true}>
      {!splashDone && <SplashScreen onDone={() => setSplashDone(true)} />}

      {screen !== 'PROFILE' && screen !== 'EXPRESS' && screen !== 'GAME' && screen !== 'SETTINGS' && screen !== 'BASKETBALL_BONUS' && screen !== 'BASKETBALL' && screen !== 'TANK_GAME' && (
        <header style={{ marginBottom: '0.25rem', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
          <SingerLandLogo subtitle="matematik" size="md" />
        </header>
      )}

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto' }} key={screen}>
        <Suspense fallback={<div style={{ padding: '1rem', color: '#94a3b8' }}>Načítavam...</div>}>
          {screen === 'PROFILE' && (
            <ProfileSelector onSelect={handleProfileSelect} />
          )}
          {screen === 'EXPRESS' && currentProfile && (
            <Express key={permissions(playing!).region} owner={currentProfile} profile={playing!}
              onVisit={grade => setVisit(grade === currentProfile.schoolSettings?.grade ? undefined : grade)}
              onProfile={setCurrentProfile} onExit={handleBackToMenu} onPractice={()=>{
              if (!playing || !permissions(playing).topics.length) return;
              const constraints = resolveProfileConstraints(playing);
              setFromExpress(true);
              handleStartGame(constraints.problemCount || 10,'classic',constraints);
            }} />
          )}
          {screen === 'SETTINGS' && currentProfile && (
            <SettingsForm
              profile={currentProfile}
              onSave={(settings) => {
                // A background world transaction may already have acknowledged a receipt.
                // Settings never own the receipt queue or training history.
                const latest = getProfiles().find(item => item.id === settings.id);
                const p = latest ? {
                  ...settings, pendingCoins: latest.pendingCoins, progress: latest.progress,
                } : settings;
                saveProfile(p);
                setCurrentProfile(p);
                if (p.expressEnabled !== false && (p.schoolSettings !== currentProfile.schoolSettings ||
                    p.settings !== currentProfile.settings || p.expressEnabled !== currentProfile.expressEnabled)) {
                  // If a write is interrupted, opening the map retries from the saved profile.
                  const changedGrade = p.mode === 'school' && p.schoolSettings?.grade !== currentProfile.schoolSettings?.grade;
                  const region = permissions(p).region;
                  void import('./lib/express/store').then(({updateWorld}) => updateWorld(p.id, undefined, !changedGrade, region))
                    .catch(error => console.warn('Expres obnoví výber pri otvorení mapy.', error));
                }
              }}
              onExpress={() => { setVisit(undefined); setScreen('EXPRESS'); }}
              onStart={handleStartGame}
              onStartRecommended={handlePracticeFromProgress}
              onOpenProgress={() => setScreen('PROGRESS')}
              onOpenContent={() => setScreen('CONTENT')}
              onLogout={handleLogout}
              onOpenTutorialLibrary={handleOpenTutorialLibrary}
              onLatticeTutorial={() => handleOpenTutorial('grade3_indian_multiplication_intro')}
            />
          )}
          {screen === 'GAME' && currentProfile && activeGameSettings && (
            practiceStyle === 'platform_adventure' && initialProblems.length === 0 ? (
              <PlatformAdventureSession
                voice={readingVoice} praiseVoice={praiseVoice}
                settings={activeGameSettings ?? currentProfile.settings}
                totalProblems={problemCount || activeGameSettings?.problemCount || 10}
                onComplete={handleGameComplete}
                onExit={handleRequestGameExit}
              />
            ) : practiceStyle === 'grid_puzzle' && initialProblems.length === 0 ? (
              <GridPuzzleSession
                settings={activeGameSettings ?? currentProfile.settings}
                totalProblems={problemCount || activeGameSettings?.problemCount || 10}
                onComplete={handleGameComplete}
                onExit={handleRequestGameExit}
              />
            ) : (
              <GameSession draft={draft} voice={readingVoice} praiseVoice={praiseVoice}
                settings={activeGameSettings ?? currentProfile.settings}
                totalProblems={initialProblems.length || problemCount || activeGameSettings?.problemCount || 10}
                initialProblems={initialProblems}
                onComplete={handleGameComplete}
                onExit={handleRequestGameExit}
              />
            )
          )}
          {screen === 'SUMMARY' && (
            <Summary fromExpress={fromExpress} coins={gameResults.length ? earnedCoins : 0}
              onCorrect={activeGameSettings?.trainingMode === 'test' ? () => {
                const missed = gameResults.filter(r => !r.correct).map(r => r.problem);
                setInitialProblems(missed);
                setProblemCount(missed.length);
                setGameSettings({...activeGameSettings, trainingMode:'learn', latticeMode:'solo'});
                setPracticeStyle('classic');
                setGameResults([]);
                setScreen('GAME');
              } : undefined}
              praiseVoice={praiseVoice} profile={playing}
              reward={initialProblems.length === 0 && [20, 50].includes(problemCount) && gameResults.length === problemCount && gameResults.every(r => r.correct)}
              onRepeat={() => {
                setGameResults([]);
                setScreen('GAME');
              }}
              results={gameResults}
              onBack={handleSummaryContinue}
              onPracticeRecommended={currentProfile?.mode === 'school' ? undefined : handlePracticeRecommended}
            />
          )}
          {screen === 'REWARD_GAME_SELECT' && (
            <RewardGameSelect
              balls={rewardBalls}
              money={rewardMoney}
              onPlay={() => setScreen('BASKETBALL')}
              onPlayTanks={() => setScreen('TANK_LOBBY')}
              onSkip={handleBackToMenu}
            />
          )}
          {screen === 'TANK_LOBBY' && currentProfile && (
            <TankLobby
              playerName={currentProfile.name}
              money={rewardMoney}
              completedAt={rewardCompletedAt}
              onBack={() => setScreen('REWARD_GAME_SELECT')}
              onConnected={peer => { setTankLocalMode(false); setTankPeer(peer); setScreen('TANK_GAME'); }}
              onLocalStart={peer => { setTankLocalMode(true); setTankPeer(peer); setScreen('TANK_GAME'); }}
            />
          )}
          {screen === 'TANK_GAME' && currentProfile && tankPeer && (
            <TankGame
              local={{ name: currentProfile.name, money: rewardMoney, completedAt: rewardCompletedAt }}
              peer={tankPeer}
              localMode={tankLocalMode}
              grade={currentProfile.mode === 'school' ? currentProfile.schoolSettings?.grade : undefined}
              onExit={() => { if (!tankLocalMode) void NearbyTank.stop(); handleBackToMenu(); }}
            />
          )}
          {screen === 'BASKETBALL' && (
            <BasketballGame
              progress={basketballProgress}
              onProgressChange={setBasketballProgress}
              bonusBalls={basketballBonusBalls}
              onBonusBallsConsumed={() => setBasketballBonusBalls(0)}
              onEarnMore={() => {
                setBasketballProgress(value => ({ ...value, bonusRounds: value.bonusRounds + 1 }));
                setScreen('BASKETBALL_BONUS');
              }}
              onFinish={handleBackToMenu}
            />
          )}
          {screen === 'BASKETBALL_BONUS' && currentProfile && bonusGameSettings && (
              <GameSession voice={readingVoice} praiseVoice={praiseVoice}
                key="basketball-bonus-practice"
                settings={bonusGameSettings}
                totalProblems={3}
                initialProblems={initialProblems}
                onComplete={handleBonusComplete}
                onExit={handleBonusExit}
              />
          )}
          {screen === 'TUTORIAL_LIBRARY' && currentProfile && (
            <TutorialLibrary
              grade={currentProfile.schoolSettings?.grade ?? 'grade4'}
              categories={tutorialCategories}
              onBack={handleBackToMenu}
              onOpenTutorial={handleOpenTutorial}
            />
          )}
          {screen === 'TUTORIAL' && tutorialScript && (
            <MethodHelp
              script={tutorialScript}
              onExplore={() => {
                if (currentProfile) {
                  const latest = getProfiles().find(p => p.id === currentProfile.id) ?? currentProfile;
                  const updated = {...latest, explorer:true};
                  saveProfile(updated);
                  setCurrentProfile(updated);
                }
                handleBackToMenu();
              }}
              onBack={() => setScreen('TUTORIAL_LIBRARY')}
            />
          )}
          {screen === 'PROGRESS' && currentProfile && (
            <ProgressDashboard
              profile={currentProfile}
              onBack={handleBackToMenu}
              onPracticeTopic={handlePracticeTopic}
              onResetProgress={handleResetProgress}
              onPracticeDiary={handlePracticeFromDiary}
            />
          )}
          {screen === 'CONTENT' && (
            <ContentOverview onBack={handleBackToMenu} />
          )}
        </Suspense>
      </div>
    </div>
  );
}

export default App;
