import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdPosition,
  BannerAdSize,
  MaxAdContentRating,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import { ADMOB_SETTINGS, ADMOB_UNITS } from '../config/admobConfig';

export type RewardPlacement = 'victory2x' | 'daily2x' | 'rescue' | 'astral' | 'shards';

export interface WebAdPreviewState {
  open: boolean;
  placement: RewardPlacement;
  title: string;
  rewardLabel: string;
  secondsLeft: number;
}

type PreviewListener = (state: WebAdPreviewState | null) => void;

const PLACEMENT_COPY: Record<RewardPlacement, { title: string; rewardLabel: string }> = {
  victory2x: { title: 'Sanctum Sponsor Spotlight', rewardLabel: '2× Victory Sun Shards' },
  daily2x: { title: 'Clockwork Guild Dispatch', rewardLabel: '2× Daily Login Chest' },
  rescue: { title: 'Astral Chronomancer Aid', rewardLabel: 'Second Wind + 2-Step Freeze' },
  astral: { title: 'Starlight Conduit Boost', rewardLabel: '+1 Astral Aid Charge [F]' },
  shards: { title: 'Sun Treasury Caravan', rewardLabel: '+35 Sun Shards 💎' },
};

let initialized = false;
let lastInterstitialAt = 0;
let previewListener: PreviewListener | null = null;
let pendingResolve: ((earned: boolean) => void) | null = null;
let countdownTimer: number | null = null;

function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function subscribeWebAdPreview(listener: PreviewListener): () => void {
  previewListener = listener;
  return () => {
    if (previewListener === listener) {
      previewListener = null;
    }
  };
}

export function completeWebAdPreview(granted: boolean): void {
  if (countdownTimer !== null) {
    window.clearInterval(countdownTimer);
    countdownTimer = null;
  }
  previewListener?.(null);
  if (pendingResolve) {
    const resolve = pendingResolve;
    pendingResolve = null;
    resolve(granted);
  }
}

function showWebRewardedSimulation(placement: RewardPlacement): Promise<boolean> {
  if (pendingResolve) {
    completeWebAdPreview(false);
  }
  const copy = PLACEMENT_COPY[placement] || PLACEMENT_COPY.shards;
  return new Promise((resolve) => {
    pendingResolve = resolve;
    let remaining = 3;
    previewListener?.({
      open: true,
      placement,
      title: copy.title,
      rewardLabel: copy.rewardLabel,
      secondsLeft: remaining,
    });
    countdownTimer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (countdownTimer !== null) {
          window.clearInterval(countdownTimer);
          countdownTimer = null;
        }
        previewListener?.({
          open: true,
          placement,
          title: copy.title,
          rewardLabel: copy.rewardLabel,
          secondsLeft: 0,
        });
      } else {
        previewListener?.({
          open: true,
          placement,
          title: copy.title,
          rewardLabel: copy.rewardLabel,
          secondsLeft: remaining,
        });
      }
    }, 900);
  });
}

async function preloadNativeAds(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await AdMob.prepareInterstitial({
      adId: ADMOB_UNITS.interstitial,
      isTesting: ADMOB_SETTINGS.isTesting,
      npa: ADMOB_SETTINGS.npaDefault,
    });
  } catch {
    // Non-fatal if offline or SDK not ready
  }
  try {
    await AdMob.prepareRewardVideoAd({
      adId: ADMOB_UNITS.rewarded,
      isTesting: ADMOB_SETTINGS.isTesting,
      npa: ADMOB_SETTINGS.npaDefault,
    });
  } catch {
    // Non-fatal if offline or SDK not ready
  }
}

export async function initializeAdMob(): Promise<void> {
  if (initialized) return;
  initialized = true;

  if (isNativeAndroid()) {
    try {
      await AdMob.initialize({
        initializeForTesting: ADMOB_SETTINGS.isTesting,
        maxAdContentRating: MaxAdContentRating.General,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });
      await preloadNativeAds();
    } catch {
      // Safe fallback when running offline or during emulator warmup
    }
  }
}

export async function showBanner(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await AdMob.showBanner({
      adId: ADMOB_UNITS.banner,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: ADMOB_SETTINGS.isTesting,
      npa: ADMOB_SETTINGS.npaDefault,
    });
  } catch {
    // Ignore transient banner failure
  }
}

export async function hideBanner(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await AdMob.hideBanner();
  } catch {
    // Ignore
  }
}

export async function maybeShowInterstitialAfterClear(clearedLevelId: number): Promise<boolean> {
  const n = Math.max(1, Number(clearedLevelId) || 1);
  if (n % ADMOB_SETTINGS.interstitialEveryNClears !== 0) {
    return false;
  }
  const now = Date.now();
  if (now - lastInterstitialAt < ADMOB_SETTINGS.interstitialMinIntervalMs) {
    return false;
  }
  if (!isNativeAndroid()) {
    // Keep desktop/web browser experience frictionless between levels
    lastInterstitialAt = now;
    return false;
  }

  try {
    await AdMob.prepareInterstitial({
      adId: ADMOB_UNITS.interstitial,
      isTesting: ADMOB_SETTINGS.isTesting,
      npa: ADMOB_SETTINGS.npaDefault,
    });
    await AdMob.showInterstitial();
    lastInterstitialAt = Date.now();
    void preloadNativeAds();
    return true;
  } catch {
    return false;
  }
}

export async function showRewarded(placement: RewardPlacement): Promise<boolean> {
  if (!isNativeAndroid()) {
    return showWebRewardedSimulation(placement);
  }

  let rewarded = false;
  const handles: Array<{ remove: () => Promise<void> }> = [];
  try {
    const rewardHandle = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
      rewarded = true;
    });
    handles.push(rewardHandle);

    await AdMob.prepareRewardVideoAd({
      adId: ADMOB_UNITS.rewarded,
      isTesting: ADMOB_SETTINGS.isTesting,
      npa: ADMOB_SETTINGS.npaDefault,
    });

    const rewardItem = await AdMob.showRewardVideoAd();
    if (rewardItem && (typeof rewardItem.amount === 'number' ? rewardItem.amount > 0 : true)) {
      rewarded = true;
    }
  } catch {
    rewarded = false;
  } finally {
    for (const h of handles) {
      try {
        await h.remove();
      } catch {
        // Ignore cleanup errors
      }
    }
    void preloadNativeAds();
  }
  return rewarded;
}

export function attachAdMobGlobalBridge(): void {
  const win = window as unknown as {
    GAME?: Record<string, unknown>;
  };
  win.GAME = win.GAME || {};
  win.GAME.AdMob = {
    isNativeAndroid,
    initialize: initializeAdMob,
    showBanner,
    hideBanner,
    maybeShowInterstitialAfterClear,
    showRewarded,
  };
}
