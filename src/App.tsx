import { useEffect, useRef, useState } from 'react';
import {
  attachAdMobGlobalBridge,
  completeWebAdPreview,
  initializeAdMob,
  subscribeWebAdPreview,
  type WebAdPreviewState,
} from './services/admob';
import { attachHapticsGlobalBridge } from './services/haptics';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SanctumShopModal } from './components/SanctumShopModal';
import { SettingsModal } from './components/SettingsModal';
import { LevelCompleteOverlay } from './components/LevelCompleteOverlay';

const ORDERED_ENGINE_SCRIPTS: readonly string[] = [
  './lib/three.min.js',
  './js/config.js',
  './js/progression.js',
  './js/daily-mission-manager.js',
  './js/boss-manager.js',
  './js/levels.js',
  './js/textures.js',
  './js/world.js',
  './js/contraptions.js',
  './js/units.js',
  './js/vfx-post.js',
  './js/vfx-manager.js',
  './js/audio.js',
  './js/rogue-ai.js',
  './js/simulation.js',
  './js/hud.js',
  './js/tutorial-manager.js',
  './js/main.js',
];

interface SanctumWindow extends Window {
  GAME?: {
    Main?: unknown;
  };
}

function loadClassicScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-sanctum-src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.dataset.sanctumSrc = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
    document.body.appendChild(script);
  });
}

export function App() {
  const bootedRef = useRef(false);
  const [adPreview, setAdPreview] = useState<WebAdPreviewState | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    attachAdMobGlobalBridge();
    attachHapticsGlobalBridge();
    void initializeAdMob();
    const unsubAd = subscribeWebAdPreview((state) => {
      setAdPreview(state);
    });

    const onOpenShop = () => setShopOpen(true);
    const onCloseShop = () => setShopOpen(false);
    const onOpenSettings = () => setSettingsOpen(true);
    const onCloseSettings = () => setSettingsOpen(false);
    window.addEventListener('game:open-shop', onOpenShop);
    window.addEventListener('game:close-shop', onCloseShop);
    window.addEventListener('game:open-settings', onOpenSettings);
    window.addEventListener('game:close-settings', onCloseSettings);

    const win = window as unknown as SanctumWindow;
    if (!bootedRef.current && !win.GAME?.Main) {
      bootedRef.current = true;
      void (async () => {
        for (const src of ORDERED_ENGINE_SCRIPTS) {
          await loadClassicScript(src);
        }
      })();
    }

    return () => {
      unsubAd();
      window.removeEventListener('game:open-shop', onOpenShop);
      window.removeEventListener('game:close-shop', onCloseShop);
      window.removeEventListener('game:open-settings', onOpenSettings);
      window.removeEventListener('game:close-settings', onCloseSettings);
    };
  }, []);

  return (
    <>
      <PWAInstallButton />
      <OfflineIndicator />
      <SanctumShopModal open={shopOpen} onClose={() => setShopOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <LevelCompleteOverlay />

      {adPreview?.open && (
        <div className="cs-ad-preview-backdrop" role="dialog" aria-modal="true" aria-label="Rewarded Ad Preview">
          <div className="cs-ad-preview-card">
            <div className="cs-ad-preview-kicker">Google AdMob Rewarded Preview</div>
            <div className="cs-ad-preview-title">{adPreview.title}</div>
            <div className="cs-ad-preview-reward">Reward: {adPreview.rewardLabel}</div>
            <div className="cs-ad-preview-timer">
              {adPreview.secondsLeft > 0
                ? `Reward unlocks in ${adPreview.secondsLeft}s...`
                : 'Sponsor spotlight complete — claim your reward!'}
            </div>
            <div className="cs-ad-preview-actions">
              <button
                type="button"
                className="cs-vic-btn"
                onClick={() => completeWebAdPreview(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="cs-vic-btn is-ad-reward"
                disabled={adPreview.secondsLeft > 0}
                onClick={() => completeWebAdPreview(true)}
              >
                {adPreview.secondsLeft > 0
                  ? `Wait (${adPreview.secondsLeft}s)`
                  : 'Claim Reward'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
