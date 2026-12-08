import { useEffect, useMemo, useRef, useState } from 'react';
import { maybeShowInterstitialAfterClear, showRewarded } from '../services/admob';
import { hapticReward, hapticTap } from '../services/haptics';

interface LastRewardSummary {
  baseShards?: number;
  bossBonus?: number;
  eventBonus?: number;
  totalShards?: number;
}

interface SimGargoyleSnapshot {
  defeated?: boolean;
}

interface SimStateSnapshot {
  levelId?: number;
  title?: string;
  name?: string;
  isBossTrial?: boolean;
  steps?: number;
  parSteps?: number;
  stars?: number;
  victory?: boolean;
  defeated?: boolean;
  gargoyles?: SimGargoyleSnapshot[];
  lastReward?: LastRewardSummary | null;
  lastDoubleClaimed?: boolean;
  completionTimeMs?: number;
  isNewBestTime?: boolean;
}

interface NextLevelPreview {
  id: number;
  title: string;
  isBossTrial: boolean;
  gridSize: number;
  gargoyleCount: number;
  rogueSpeedLabel: string;
}

interface LevelCompleteGlobalBridge {
  GAME?: {
    ReactVictoryActive?: boolean;
    LEVEL_COUNT?: number;
    EventDispatcher?: {
      dispatch?: (eventName: string, detail?: Record<string, unknown>) => unknown;
    };
    Simulation?: {
      getState?: () => SimStateSnapshot | null;
      loadLevel?: (levelId: number, silent?: boolean) => void;
      resetLevel?: () => void;
      claimVictoryDoubleShards?: () => number;
    };
    Progress?: {
      getSummary?: () => { sunShards?: number };
    };
    HUD?: {
      isWelcomeOpen?: () => boolean;
    };
    Audio?: {
      playSelect?: () => void;
      playVictory?: () => void;
    };
    getLevelDefinition?: (levelId: number) => {
      title?: string;
      name?: string;
      isBossTrial?: boolean;
      gridSize?: number;
      gargoyles?: unknown[];
    } | null;
    getRogueSpeedConfig?: (levelId: number) => {
      speed?: number;
      surgeEvery?: number;
      label?: string;
    } | null;
  };
}

function dispatchEngineEvent(eventName: string, detail?: Record<string, unknown>): void {
  const g = (window as unknown as LevelCompleteGlobalBridge).GAME;
  if (g?.EventDispatcher && typeof g.EventDispatcher.dispatch === 'function') {
    g.EventDispatcher.dispatch(eventName, detail || {});
    return;
  }
  window.dispatchEvent(new CustomEvent(eventName, { detail: detail || {} }));
}

function isHudHiddenByQuery(): boolean {
  try {
    const p = new URLSearchParams(window.location.search || '');
    return p.get('hud') === '0' || p.get('thumb') === '1';
  } catch {
    return false;
  }
}

function computeScoreBreakdown(state: SimStateSnapshot | null) {
  const levelId = Math.max(1, Number(state?.levelId) || 1);
  const steps = Math.max(1, Number(state?.steps) || 1);
  const parSteps = Math.max(1, Number(state?.parSteps) || 4);
  const stars = Math.max(1, Math.min(3, Number(state?.stars) || 1));
  const gargoylesDefeated = Array.isArray(state?.gargoyles)
    ? state.gargoyles.filter((g) => g && g.defeated).length
    : 3;
  const isBossTrial = Boolean(state?.isBossTrial || levelId % 3 === 0 || levelId === 50 || levelId === 100);

  const baseScore = 400 + levelId * 60;
  const gargoyleScore = gargoylesDefeated * 120;
  const parBonus = stars === 3 ? 350 : stars === 2 ? 160 : 50;
  const efficiencyBonus = Math.max(0, (parSteps - steps) * 100);
  const multiplier = isBossTrial ? 1.5 : 1;
  const totalScore = Math.round((baseScore + gargoyleScore + parBonus + efficiencyBonus) * multiplier);

  return {
    levelId,
    steps,
    parSteps,
    stars,
    gargoylesDefeated,
    isBossTrial,
    baseScore,
    gargoyleScore,
    parBonus,
    efficiencyBonus,
    multiplier,
    totalScore,
  };
}

function readNextLevelPreview(nextId: number): NextLevelPreview {
  const g = (window as unknown as LevelCompleteGlobalBridge).GAME;
  const def = g?.getLevelDefinition?.(nextId);
  const speedCfg = g?.getRogueSpeedConfig?.(nextId);
  const chapterCount = g?.LEVEL_COUNT || 100;
  const isBossTrial = Boolean(def?.isBossTrial ?? (nextId % 3 === 0 || nextId === 50 || nextId === 100));
  const gridSize = def?.gridSize || (nextId <= 30 ? 8 : nextId <= 35 ? 10 : nextId <= 79 ? 12 : 14);
  const fallbackTitle =
    nextId > chapterCount ? `Endless Sky Island #${nextId}` : `Island Sanctuary ${nextId}`;

  return {
    id: nextId,
    title: def?.title || def?.name || fallbackTitle,
    isBossTrial,
    gridSize,
    gargoyleCount: Array.isArray(def?.gargoyles) ? def.gargoyles.length : Math.min(9, 3 + Math.floor(nextId / 6)),
    rogueSpeedLabel: speedCfg?.label || (nextId >= 22 ? '2 tiles / step' : '1–2 tiles / step'),
  };
}

export function LevelCompleteOverlay() {
  const [simState, setSimState] = useState<SimStateSnapshot | null>(() => {
    const g = (window as unknown as LevelCompleteGlobalBridge).GAME;
    return g?.Simulation?.getState?.() ?? null;
  });
  const [walletShards, setWalletShards] = useState<number>(() => {
    const g = (window as unknown as LevelCompleteGlobalBridge).GAME;
    return g?.Progress?.getSummary?.()?.sunShards ?? 0;
  });
  const [animatedScore, setAnimatedScore] = useState(0);
  const [animatedShards, setAnimatedShards] = useState(0);
  const [busyAd, setBusyAd] = useState(false);
  const [busyNext, setBusyNext] = useState(false);
  const [transitionState, setTransitionState] = useState<{
    active: boolean;
    phase: 'in' | 'out';
    nextPreview: NextLevelPreview | null;
  }>({ active: false, phase: 'in', nextPreview: null });

  const lastAnimKeyRef = useRef<string>('');
  const transitionTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const g = ((window as unknown as LevelCompleteGlobalBridge).GAME =
      (window as unknown as LevelCompleteGlobalBridge).GAME || {});
    g.ReactVictoryActive = true;

    const syncAll = (ev?: Event) => {
      const customEv = ev as CustomEvent<SimStateSnapshot> | undefined;
      const latestSim = customEv?.detail || g.Simulation?.getState?.() || null;
      setSimState(latestSim ? { ...latestSim } : null);
      setWalletShards(g.Progress?.getSummary?.()?.sunShards ?? 0);
    };

    const syncWallet = () => {
      setWalletShards(g.Progress?.getSummary?.()?.sunShards ?? 0);
    };

    window.addEventListener('game:sim-state', syncAll);
    window.addEventListener('game:progress-change', syncWallet);
    syncAll();

    return () => {
      g.ReactVictoryActive = false;
      window.removeEventListener('game:sim-state', syncAll);
      window.removeEventListener('game:progress-change', syncWallet);
      for (const t of transitionTimersRef.current) {
        window.clearTimeout(t);
      }
      transitionTimersRef.current = [];
    };
  }, []);

  const welcomeOpen = (() => {
    const g = (window as unknown as LevelCompleteGlobalBridge).GAME;
    return g?.HUD?.isWelcomeOpen?.() ?? false;
  })();

  const isVictory = Boolean(
    simState?.victory && !simState?.defeated && !welcomeOpen && !isHudHiddenByQuery()
  );

  const scoreInfo = useMemo(() => computeScoreBreakdown(simState), [simState]);
  const baseEarnedShards = Math.max(0, Number(simState?.lastReward?.totalShards) || 0);
  const displayTotalShardsEarned = simState?.lastDoubleClaimed
    ? baseEarnedShards * 2
    : baseEarnedShards;

  const nextPreview = useMemo(
    () => readNextLevelPreview(scoreInfo.levelId + 1),
    [scoreInfo.levelId]
  );

  useEffect(() => {
    if (!isVictory) {
      lastAnimKeyRef.current = '';
      setAnimatedScore(0);
      setAnimatedShards(0);
      return;
    }

    const animKey = `${scoreInfo.levelId}_${scoreInfo.totalScore}_${displayTotalShardsEarned}`;
    if (lastAnimKeyRef.current === animKey) return;
    lastAnimKeyRef.current = animKey;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setAnimatedScore(scoreInfo.totalScore);
      setAnimatedShards(displayTotalShardsEarned);
      return;
    }

    let rafId = 0;
    const duration = 640;
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedScore(Math.round(scoreInfo.totalScore * eased));
      setAnimatedShards(Math.round(displayTotalShardsEarned * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isVictory, scoreInfo.levelId, scoreInfo.totalScore, displayTotalShardsEarned]);

  const handleDoubleShards = async () => {
    if (busyAd || simState?.lastDoubleClaimed) return;
    void hapticTap();
    setBusyAd(true);
    try {
      const granted = await showRewarded('victory2x');
      if (granted) {
        dispatchEngineEvent('game:claim-double-shards', { levelId: scoreInfo.levelId });
        void hapticReward();
      }
    } finally {
      setBusyAd(false);
    }
  };

  const handleReplay = () => {
    if (busyNext) return;
    void hapticTap();
    setTransitionState({ active: false, phase: 'out', nextPreview: null });
    dispatchEngineEvent('game:replay-level', { levelId: scoreInfo.levelId });
  };

  const handleOpenShop = () => {
    void hapticTap();
    const g = (window as unknown as LevelCompleteGlobalBridge).GAME;
    g?.Audio?.playSelect?.();
    dispatchEngineEvent('game:open-armory', { source: 'level-complete', levelId: scoreInfo.levelId });
  };

  const handleNextLevelTransition = async () => {
    if (busyNext) return;
    setBusyNext(true);
    void hapticTap();
    const curLvl = scoreInfo.levelId;
    const targetPreview = readNextLevelPreview(curLvl + 1);

    try {
      await maybeShowInterstitialAfterClear(curLvl);
    } catch {
      // Proceed smoothly if interstitial unavailable
    }

    for (const t of transitionTimersRef.current) {
      window.clearTimeout(t);
    }
    transitionTimersRef.current = [];

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const g = (window as unknown as LevelCompleteGlobalBridge).GAME;
    g?.Audio?.playSelect?.();

    if (prefersReduced) {
      dispatchEngineEvent('game:next-level', { levelId: targetPreview.id, fromLevelId: curLvl });
      setBusyNext(false);
      return;
    }

    dispatchEngineEvent('game:level-transition', { fromLevelId: curLvl, toLevelId: targetPreview.id });
    setTransitionState({ active: true, phase: 'in', nextPreview: targetPreview });

    const swapTimer = window.setTimeout(() => {
      dispatchEngineEvent('game:next-level', { levelId: targetPreview.id, fromLevelId: curLvl });
      setTransitionState((prev) => ({ ...prev, phase: 'out' }));
      setBusyNext(false);
    }, 380);

    const endTimer = window.setTimeout(() => {
      setTransitionState({ active: false, phase: 'out', nextPreview: null });
    }, 840);

    transitionTimersRef.current.push(swapTimer, endTimer);
  };

  const stageName = simState?.title || simState?.name || `Island ${scoreInfo.levelId}`;
  const chapterLimit =
    ((window as unknown as LevelCompleteGlobalBridge).GAME?.LEVEL_COUNT) || 100;
  const stageKindLabel =
    scoreInfo.levelId > chapterLimit
      ? `Endless Horizon #${scoreInfo.levelId}`
      : scoreInfo.isBossTrial
        ? `Boss Trial #${scoreInfo.levelId}`
        : `Chapter ${scoreInfo.levelId}`;

  return (
    <>
      {isVictory && (
        <div
          className="cs-lvlcomp-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Level Complete"
        >
          <div className={`cs-lvlcomp-card ${scoreInfo.isBossTrial ? 'is-boss' : ''}`}>
            <div className="cs-lvlcomp-kicker">
              {scoreInfo.isBossTrial
                ? 'Boss Trial Conquered · Rogue Banished'
                : 'Level Complete · Sanctuary Purified'}
            </div>

            <h2 className="cs-lvlcomp-title">
              {stageKindLabel} · {stageName}
            </h2>

            <div className="cs-lvlcomp-stars" aria-label={`Earned ${scoreInfo.stars} of 3 stars`}>
              {[1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`cs-lvlcomp-star ${scoreInfo.stars >= idx ? 'is-lit' : ''}`}
                  style={{ animationDelay: `${(idx - 1) * 120}ms` }}
                >
                  ★
                </span>
              ))}
            </div>

            <div className="cs-lvlcomp-metrics">
              <div className="cs-lvlcomp-metric">
                <span className="cs-lvlcomp-metric-label">Stage Score</span>
                <strong className="cs-lvlcomp-metric-value cs-lvlcomp-num">
                  {animatedScore.toLocaleString()}
                </strong>
                <span className="cs-lvlcomp-metric-sub cs-lvlcomp-num">
                  {scoreInfo.steps}/{scoreInfo.parSteps} Steps · {scoreInfo.gargoylesDefeated}{' '}
                  Shattered{scoreInfo.isBossTrial ? ' · 1.5× Boss' : ''}
                  {simState?.completionTimeMs && simState.completionTimeMs > 0
                    ? ` · ⏱️ ${(simState.completionTimeMs / 1000).toFixed(2)}s${simState.isNewBestTime ? ' ⚡ NEW BEST!' : ''}`
                    : ''}
                </span>
              </div>

              <div className="cs-lvlcomp-metric is-currency">
                <span className="cs-lvlcomp-metric-label">Earned Currency</span>
                <strong className="cs-lvlcomp-metric-value cs-lvlcomp-num">
                  +{animatedShards} 💎
                </strong>
                <span className="cs-lvlcomp-metric-sub cs-lvlcomp-num">
                  Balance: {walletShards} 💎
                  {simState?.lastReward?.bossBonus ? ` · +${simState.lastReward.bossBonus} Boss` : ''}
                </span>
              </div>
            </div>

            <div className={`cs-lvlcomp-next-preview ${nextPreview.isBossTrial ? 'is-boss' : ''}`}>
              <div className="cs-lvlcomp-next-head">
                Next Difficulty · Level {nextPreview.id}
                {nextPreview.isBossTrial ? ' · Apex Boss Trial' : ''}
              </div>
              <div className="cs-lvlcomp-next-title">{nextPreview.title}</div>
              <div className="cs-lvlcomp-next-meta">
                {nextPreview.gridSize}×{nextPreview.gridSize} Board · {nextPreview.gargoyleCount} Gargoyles · Shadow Rogue {nextPreview.rogueSpeedLabel}
              </div>
            </div>

            <div className="cs-lvlcomp-actions">
              <button
                type="button"
                className="cs-vic-btn is-ad-reward cs-lvlcomp-btn"
                disabled={busyAd || Boolean(simState?.lastDoubleClaimed)}
                onClick={() => void handleDoubleShards()}
              >
                {simState?.lastDoubleClaimed
                  ? '2× Claimed ✓'
                  : busyAd
                    ? 'Loading Ad...'
                    : '🎬 2× Shards (Ad)'}
              </button>

              <button
                type="button"
                className="cs-vic-btn cs-lvlcomp-btn"
                disabled={busyNext}
                onClick={handleReplay}
              >
                Replay
              </button>

              <button
                type="button"
                className="cs-vic-btn cs-lvlcomp-btn"
                onClick={handleOpenShop}
              >
                Armory
              </button>

              <button
                type="button"
                className="cs-vic-btn is-primary cs-lvlcomp-btn is-cta"
                disabled={busyNext}
                onClick={() => void handleNextLevelTransition()}
              >
                {busyNext ? 'Loading...' : `Next Level (Lv ${nextPreview.id}) →`}
              </button>
            </div>
          </div>
        </div>
      )}

      {transitionState.active && transitionState.nextPreview && (
        <div
          className={`cs-stage-transition ${transitionState.phase === 'out' ? 'is-exit' : 'is-enter'} ${
            transitionState.nextPreview.isBossTrial ? 'is-boss' : ''
          }`}
          aria-live="polite"
        >
          <div className="cs-stage-transition-crest">
            <div className="cs-stage-transition-ring" aria-hidden="true" />
            <div className="cs-stage-transition-kicker">
              {transitionState.nextPreview.isBossTrial
                ? 'Incoming Apex Boss Trial'
                : 'Ascending Sky Island'}
            </div>
            <div className="cs-stage-transition-title">
              Level {transitionState.nextPreview.id} · {transitionState.nextPreview.title}
            </div>
            <div className="cs-stage-transition-sub">
              {transitionState.nextPreview.gridSize}×{transitionState.nextPreview.gridSize} · {transitionState.nextPreview.gargoyleCount} Gargoyles · Rogue{' '}
              {transitionState.nextPreview.rogueSpeedLabel}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
