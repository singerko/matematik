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

const SettingsForm = lazy(() => import('./components/SettingsForm'));
const GameSession = lazy(() => import('./components/GameSession'));
const IndianMultiplicationSession = lazy(() => import('./components/IndianMultiplicationSession'));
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
type Screen = 'PROFILE' | 'SETTINGS' | 'GAME' | 'SUMMARY' | 'REWARD_GAME_SELECT' | 'BASKETBALL' | 'BASKETBALL_BONUS' | 'TANK_LOBBY' | 'TANK_GAME' | 'TUTORIAL_LIBRARY' | 'TUTORIAL' | 'PROGRESS' | 'CONTENT';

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

  const handleProfileSelect = (profile: Profile) => {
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

  const handleGameComplete = (completed: TrainingResult[]) => {
    const results = [...gameResults, ...completed];
    if (currentProfile && results.length > 0) {
      const updatedProfile = updateProfileProgress(currentProfile, results);
      saveProfile(updatedProfile);
      setCurrentProfile(updatedProfile);
    }

    setGameResults(results);
    setScreen('SUMMARY');
  };

  const handleBackToMenu = useCallback(() => {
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
    handleBackToMenu();
  }, [gameResults, problemCount, initialProblems.length, handleBackToMenu]);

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

    setInitialProblems([]);
    setGameSettings(null);
    setScreen('SETTINGS');
  }, []);

  const handlePracticeRecommended = (results: TrainingResult[]) => {
    const recommendedProblems = currentProfile
      ? createRecommendedProblemsFromRecentAndProgress(results, currentProfile.progress)
      : results
        .filter(result => !result.correct)
        .map(result => createFollowUpProblem(result.problem))
        .filter((problem): problem is Problem => Boolean(problem))
        .slice(0, 10);

    if (recommendedProblems.length === 0) return;

    setInitialProblems(recommendedProblems);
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

    setInitialProblems(recommendedProblems);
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

    setInitialProblems(recommendedProblems);
    setProblemCount(recommendedProblems.length);
    setPracticeStyle('classic');
    setGameSettings(null);
    setGameResults([]);
    setScreen('GAME');
  };

  const handleResetProgress = () => {
    if (!currentProfile) return;
    const updatedProfile = { ...currentProfile, progress: undefined };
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
    if (screen === 'REWARD_GAME_SELECT' || screen === 'BASKETBALL' || screen === 'BASKETBALL_BONUS' || screen === 'TANK_LOBBY' || screen === 'TANK_GAME') {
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
  const { latticeProblems, otherProblems } = useMemo(() => ({
    latticeProblems: initialProblems.filter(problem => problem.metadata?.type === 'indian_multiplication'),
    otherProblems: initialProblems.filter(problem => problem.metadata?.type !== 'indian_multiplication'),
  }), [initialProblems]);
  const activeGameSettings = gameSettings ?? (initialProblems.length > 0 ? (activeConstraints ?? currentProfile?.settings ?? null) : null);
  // Bonusový GameSession musí dostať stabilný objekt. Inak jeho generovací efekt
  // pri každom renderi vytvorí nové príklady a prepína typ klávesnice.
  const bonusGameSettings = useMemo<Constraints | null>(() => (
    gameSettings ? { ...gameSettings, trainingMode: 'learn' } : null
  ), [gameSettings]);
  const tutorialCategories = currentProfile
    ? getTutorialCatalogForGrade(currentProfile.schoolSettings?.grade ?? 'grade4')
    : [];

  return (
    <div className="app-container">
      {!splashDone && <SplashScreen onDone={() => setSplashDone(true)} />}

      {screen !== 'PROFILE' && (
        <header style={{ marginBottom: '0.25rem', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
          <SingerLandLogo subtitle="matematik" size="md" />
        </header>
      )}

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
        <Suspense fallback={<div style={{ padding: '1rem', color: '#94a3b8' }}>Načítavam...</div>}>
          {screen === 'PROFILE' && (
            <ProfileSelector onSelect={handleProfileSelect} />
          )}
          {screen === 'SETTINGS' && currentProfile && (
            <SettingsForm
              profile={currentProfile}
              onSave={(p) => {
                saveProfile(p);
                setCurrentProfile(p);
              }}
              onStart={handleStartGame}
              onStartRecommended={handlePracticeFromProgress}
              onOpenProgress={() => setScreen('PROGRESS')}
              onOpenContent={() => setScreen('CONTENT')}
              onLogout={handleLogout}
              onOpenTutorialLibrary={handleOpenTutorialLibrary}
            />
          )}
          {screen === 'GAME' && currentProfile && activeGameSettings && (
            (initialProblems.length === 0 && activeGameSettings.schoolTopics?.includes('indian_multiplication'))
              || (latticeProblems.length > 0 && gameResults.length === 0) ? (
              <IndianMultiplicationSession
                totalProblems={problemCount}
                initialProblems={latticeProblems}
                onComplete={results => {
                  if (otherProblems.length > 0) setGameResults(results);
                  else handleGameComplete(results);
                }}
                onExit={handleRequestGameExit}
              />
            ) : practiceStyle === 'platform_adventure' && initialProblems.length === 0 ? (
              <PlatformAdventureSession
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
              <GameSession
                settings={activeGameSettings ?? currentProfile.settings}
                totalProblems={otherProblems.length || problemCount || activeGameSettings?.problemCount || 10}
                initialProblems={otherProblems}
                onComplete={handleGameComplete}
                onExit={handleRequestGameExit}
              />
            )
          )}
          {screen === 'SUMMARY' && (
            <Summary
              results={gameResults}
              onBack={handleSummaryContinue}
              onPracticeRecommended={handlePracticeRecommended}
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
              onExit={() => { void NearbyTank.stop(); handleBackToMenu(); }}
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
            bonusGameSettings.schoolTopics?.includes('indian_multiplication') ? (
              <IndianMultiplicationSession totalProblems={3} onComplete={handleBonusComplete} onExit={handleBonusExit} />
            ) : (
              <GameSession
                key="basketball-bonus-practice"
                settings={bonusGameSettings}
                totalProblems={3}
                initialProblems={initialProblems}
                onComplete={handleBonusComplete}
                onExit={handleBonusExit}
              />
            )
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
