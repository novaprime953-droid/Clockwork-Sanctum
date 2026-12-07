import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isHudHiddenByQuery(): boolean {
  try {
    const p = new URLSearchParams(window.location.search);
    return p.get('hud') === '0' || p.get('thumb') === '1';
  } catch {
    return false;
  }
}

function isStandaloneMode(): boolean {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone)
    );
  } catch {
    return false;
  }
}

export function PWAInstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isHudHiddenByQuery() || isStandaloneMode()) return;
    try {
      if (Capacitor.isNativePlatform()) return;
    } catch {
      // Web fallback
    }

    const ua = window.navigator.userAgent || '';
    const iosDevice = /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIos(iosDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (dismissed || isHudHiddenByQuery() || isStandaloneMode()) {
    return null;
  }

  try {
    if (Capacitor.isNativePlatform()) return null;
  } catch {
    // Web fallback
  }

  if (!deferredPrompt && !isIos) {
    return null;
  }

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    if (isIos) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        className="cs-pwa-install-btn"
        onClick={() => void handleClick()}
        aria-label="Install Clockwork Sanctum App"
      >
        <span>📲</span>
        <span>Install App</span>
      </button>

      {showIosGuide && (
        <div className="cs-pwa-ios-backdrop" onClick={() => setShowIosGuide(false)}>
          <div className="cs-pwa-ios-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cs-pwa-ios-head">
              <span className="cs-pwa-ios-title">Install Clockwork Sanctum</span>
              <button
                type="button"
                className="cs-pwa-ios-close"
                onClick={() => setShowIosGuide(false)}
                aria-label="Close install instructions"
              >
                ✕
              </button>
            </div>
            <p className="cs-pwa-ios-copy">
              Add this game to your iPhone or iPad Home Screen for full-screen offline play:
            </p>
            <ol className="cs-pwa-ios-steps">
              <li>
                Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and select <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> in the top-right corner.
              </li>
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
