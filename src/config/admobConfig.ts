// Google AdMob configuration for Clockwork Sanctum (Android + Web preview fallback)
// Replace VITE_ADMOB_* env vars or fallback IDs with your AdMob Console IDs before Play Store release.

export interface AdMobUnitMap {
  banner: string;
  interstitial: string;
  rewarded: string;
}

export const ADMOB_APP_ID_ANDROID: string =
  import.meta.env.VITE_ADMOB_APP_ID || 'ca-app-pub-3940256099942544~3347511713';

// Google official test ad unit IDs for Android AdMob
export const ADMOB_TEST_UNITS: AdMobUnitMap = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
};

export const ADMOB_UNITS: AdMobUnitMap = {
  banner: import.meta.env.VITE_ADMOB_BANNER_ID || ADMOB_TEST_UNITS.banner,
  interstitial: import.meta.env.VITE_ADMOB_INTERSTITIAL_ID || ADMOB_TEST_UNITS.interstitial,
  rewarded: import.meta.env.VITE_ADMOB_REWARDED_ID || ADMOB_TEST_UNITS.rewarded,
};

export const ADMOB_SETTINGS = {
  // Flip VITE_ADMOB_PRODUCTION=true in production .env when using live Play Store AdMob IDs
  isTesting: import.meta.env.VITE_ADMOB_PRODUCTION !== 'true',
  // Frequency-capping so ads never frustrate puzzle flow
  interstitialEveryNClears: 3,
  interstitialMinIntervalMs: 120_000,
  npaDefault: false,
};
