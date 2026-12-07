# Clockwork Sanctum — Google Play Store & AdMob Release Guide

This project ships with a complete Capacitor Android (`android/`) and iOS (`ios/`) native wrapper, Google AdMob integration (`@capacitor-community/admob`), Capacitor Haptics feedback, Progressive Web App offline caching, **100 curated chapters** with escalating 8×8 / 10×10 / 12×12 / 14×14 boards, Boss Trials every 3rd island (`3, 6, 9 ...`) + 10 Grand Boss battles every 10 levels (`10, 20, ..., 100`), unlimited endless levels (`Lv 101–∞`), an interactive Tutorial for Levels 1–3, Daily Login Shard Rewards + 3 rotating Daily Missions, a Sanctum Armory Shop with real usable combat consumables & cosmetics, Audio/Haptics Settings, a local Best Times speedrun leaderboard, and a 5-day Solar Flare streak unlock.

---

## 1. Prerequisites
- **Node.js** `>= 22.0.0`
- **Android Studio** (Ladybug or newer) with Android SDK 36 (`compileSdkVersion = 36`, `targetSdkVersion = 36`, `minSdkVersion = 24`)
- **Java JDK 17+** (included with Android Studio)

---

## 2. Configure Production Google AdMob IDs
Currently, the app uses **Google Official Android Test Ad IDs** so testing never risks invalid-traffic policy strikes.

1. In [Google AdMob Console](https://admob.google.com/), add your Android app and create 3 Ad Units:
   - **Adaptive Banner** (auto-hidden on Welcome, Sanctum Hub, and Shop overlays; shown during active board play)
   - **Interstitial** (frequency-capped at 1 ad per 3 clears and 2 minutes)
   - **Rewarded** (2× victory shards, 2× daily chest, second wind rescue, +1 Astral Aid charge, and +35 Shop Sun Shards)
2. Copy `.env.example` to `.env.production` (do not commit live publisher secrets if private, or configure in CI):
   ```env
   VITE_ADMOB_PRODUCTION=true
   VITE_ADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY
   VITE_ADMOB_BANNER_ID=ca-app-pub-XXXXXXXXXXXXXXXX/1111111111
   VITE_ADMOB_INTERSTITIAL_ID=ca-app-pub-XXXXXXXXXXXXXXXX/2222222222
   VITE_ADMOB_REWARDED_ID=ca-app-pub-XXXXXXXXXXXXXXXX/3333333333
   ```
3. Update `admob_app_id` inside `android/app/src/main/res/values/strings.xml`:
   ```xml
   <string name="admob_app_id">ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY</string>
   ```
4. Set `initializeForTesting: false` inside `capacitor.config.ts` (already set by default).

---

## 3. Generate Upload Keystore & Signing Config
Run `keytool` once to generate your Play Store upload key:
```bash
keytool -genkey -v -keystore android/clockwork-sanctum-release.jks -alias clockwork -keyalg RSA -keysize 2048 -validity 10000
```
Create `android/keystore.properties` (never commit this file to git!):
```properties
storeFile=../clockwork-sanctum-release.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=clockwork
keyPassword=YOUR_KEY_PASSWORD
```
`android/app/build.gradle` automatically picks up `keystore.properties` during `release` builds with `minifyEnabled true` and `shrinkResources true`.

---

## 4. Build Web Bundle, Sync Android & Export `.aab`
```bash
# 1. Build Vite + PWA bundle and sync to Capacitor Android
npm run android:sync

# 2. Build signed Android App Bundle (.aab) for Google Play
cd android
./gradlew bundleRelease
```
Your Play Store–ready bundle is generated at:
`android/app/build/outputs/bundle/release/app-release.aab`

You can also open Android Studio directly via:
```bash
npm run android:open
```

---

## 5. Google Play Console Checklist
- **Package ID**: `com.clockworksanctum.game` (`versionCode 1`, `versionName "1.0.0"`)
- **Data Safety Declaration**:
  - Game progress, stars, daily login streaks, daily missions, Armory Shop cosmetics, and shards are stored locally on-device (`localStorage`).
  - Google AdMob SDK collects Advertising ID / device diagnostics for ad delivery and fraud prevention (declare "Device or other IDs" and "App interactions" collected ephemerally/by AdMob SDK).
- **App Content**:
  - Contains Ads: **Yes** (Banner during active board play, Interstitial capped at once every 3 clears & 2 minutes, Opt-in Rewarded Ads).
  - Target Audience: Ages 13+ / General (`MaxAdContentRating.General`).
  - Host `public/privacy-policy.html` (replace placeholder support email) and enter its public HTTPS URL under **App content → Privacy policy** in Play Console.

