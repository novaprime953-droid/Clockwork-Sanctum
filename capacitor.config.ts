import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.clockworksanctum.game',
  appName: 'Clockwork Sanctum',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  ios: {
    contentInset: 'always',
  },
  plugins: {
    AdMob: {
      initializeForTesting: false,
    },
  },
};

export default config;
