import { useEffect, useState } from 'react';
import { hideBanner, showBanner } from '../services/admob';
import {
  getHapticIntensity,
  hapticBounce,
  hapticTap,
  setHapticIntensity,
  type HapticIntensity,
} from '../services/haptics';

interface SettingsBridgeWindow {
  GAME?: {
    Audio?: {
      isMusicMuted?: () => boolean;
      setMusicMuted?: (muted: boolean) => boolean;
      getSfxVolume?: () => number;
      setSfxVolume?: (vol: number) => number;
      playSelect?: () => void;
      playMirrorRotate?: (count?: number) => void;
      unlock?: (fromGesture?: boolean) => boolean;
    };
    HUD?: {
      isWelcomeOpen?: () => boolean;
      showToast?: (msg: string, tone?: string) => void;
    };
    DailyMissions?: {
      getStreakStatus?: () => {
        currentStreak?: number;
        consecutiveDays?: number;
        solarFlareUnlocked: boolean;
        solarFlareCharges: number;
        daysRemaining?: number;
        targetDays: number;
      };
    };
    Progress?: {
      getShopState?: () => {
        consecutiveDays?: number;
        solarFlareUnlocked?: boolean;
        inventory?: Record<string, number>;
      };
    };
  };
}

interface SettingsSnapshot {
  musicOn: boolean;
  sfxPct: number;
  hapticIntensity: HapticIntensity;
  consecutiveDays: number;
  solarFlareUnlocked: boolean;
  solarFlareCharges: number;
}

function readSettingsSnapshot(): SettingsSnapshot {
  const g = (window as unknown as SettingsBridgeWindow).GAME;
  const audio = g?.Audio;
  const musicMuted = audio?.isMusicMuted?.() ?? false;
  const rawVol = audio?.getSfxVolume?.();
  const sfxPct =
    typeof rawVol === 'number' && Number.isFinite(rawVol)
      ? Math.round(Math.max(0, Math.min(1, rawVol)) * 100)
      : 88;
  const streak = g?.DailyMissions?.getStreakStatus?.();
  const shop = g?.Progress?.getShopState?.();
  return {
    musicOn: !musicMuted,
    sfxPct,
    hapticIntensity: getHapticIntensity(),
    consecutiveDays: streak?.currentStreak ?? streak?.consecutiveDays ?? shop?.consecutiveDays ?? 1,
    solarFlareUnlocked:
      streak?.solarFlareUnlocked ?? shop?.solarFlareUnlocked ?? false,
    solarFlareCharges:
      streak?.solarFlareCharges ?? shop?.inventory?.solar_flare ?? 0,
  };
}

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const HAPTIC_OPTIONS: readonly { value: HapticIntensity; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'strong', label: 'Strong' },
];

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const [snap, setSnap] = useState<SettingsSnapshot>(() => readSettingsSnapshot());

  useEffect(() => {
    const sync = () => setSnap(readSettingsSnapshot());
    sync();
    window.addEventListener('game:audio-mute', sync);
    window.addEventListener('game:haptics-change', sync);
    window.addEventListener('game:progress-change', sync);
    return () => {
      window.removeEventListener('game:audio-mute', sync);
      window.removeEventListener('game:haptics-change', sync);
      window.removeEventListener('game:progress-change', sync);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    void hideBanner();
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const g = (window as unknown as SettingsBridgeWindow).GAME;
      const welcomeOpen = g?.HUD?.isWelcomeOpen?.() ?? false;
      if (!welcomeOpen) {
        void showBanner();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleToggleMusic = () => {
    const g = (window as unknown as SettingsBridgeWindow).GAME;
    const nextMusicOn = !snap.musicOn;
    g?.Audio?.unlock?.(true);
    g?.Audio?.setMusicMuted?.(!nextMusicOn);
    if (nextMusicOn) {
      g?.Audio?.playSelect?.();
    }
    void hapticTap();
    setSnap(readSettingsSnapshot());
  };

  const handleSfxChange = (nextPct: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextPct)));
    const g = (window as unknown as SettingsBridgeWindow).GAME;
    g?.Audio?.unlock?.(true);
    g?.Audio?.setSfxVolume?.(clamped / 100);
    setSnap((prev) => ({ ...prev, sfxPct: clamped }));
  };

  const handleSfxPreview = () => {
    const g = (window as unknown as SettingsBridgeWindow).GAME;
    g?.Audio?.unlock?.(true);
    if (snap.sfxPct > 0) {
      g?.Audio?.playMirrorRotate?.(2);
    }
  };

  const handleSelectHaptics = (level: HapticIntensity) => {
    setHapticIntensity(level);
    setSnap((prev) => ({ ...prev, hapticIntensity: level }));
    if (level !== 'off') {
      void hapticBounce(2);
    }
    const g = (window as unknown as SettingsBridgeWindow).GAME;
    g?.Audio?.playSelect?.();
  };

  const flarePct = Math.min(100, Math.round((snap.consecutiveDays / 5) * 100));

  return (
    <div
      className="cs-settings-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Sanctum Settings"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="cs-settings-card">
        <div className="cs-shop-header">
          <div>
            <h2 className="cs-shop-title">Sanctum Settings</h2>
            <p className="cs-shop-subtitle">
              Soundtrack · SFX Volume · Sunbeam Bounce Haptics
            </p>
          </div>
          <button
            type="button"
            className="cs-shop-close"
            onClick={onClose}
            aria-label="Close Settings"
          >
            ✕
          </button>
        </div>

        <div className="cs-settings-body">
          <div className="cs-settings-row">
            <div className="cs-settings-copy">
              <div className="cs-settings-label">Background Music</div>
              <div className="cs-settings-hint">
                Clockwork harpsichord &amp; sanctuary score (persists across islands)
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={snap.musicOn}
              className={`cs-settings-switch ${snap.musicOn ? 'is-on' : 'is-off'}`}
              onClick={handleToggleMusic}
            >
              {snap.musicOn ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="cs-settings-row is-column">
            <div className="cs-settings-row-top">
              <div className="cs-settings-copy">
                <div className="cs-settings-label">Sound Effects Volume</div>
                <div className="cs-settings-hint">
                  Sunbeam shatters, mirror chimes, sword strikes &amp; gears
                </div>
              </div>
              <span className="cs-settings-val">{snap.sfxPct}%</span>
            </div>
            <div className="cs-settings-slider-wrap">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={snap.sfxPct}
                aria-label="Sound Effects Volume"
                className="cs-settings-slider"
                onChange={(ev) => handleSfxChange(Number(ev.target.value))}
                onMouseUp={handleSfxPreview}
                onTouchEnd={handleSfxPreview}
              />
              <button
                type="button"
                className="cs-settings-test-btn"
                onClick={handleSfxPreview}
              >
                Test SFX
              </button>
            </div>
          </div>

          <div className="cs-settings-row is-column">
            <div className="cs-settings-row-top">
              <div className="cs-settings-copy">
                <div className="cs-settings-label">
                  Haptic Feedback (Sunbeam Bounces)
                </div>
                <div className="cs-settings-hint">
                  Tactile vibration scaled per mirror bounce &amp; gargoyle shatter
                </div>
              </div>
              <span className="cs-settings-val">
                {snap.hapticIntensity.toUpperCase()}
              </span>
            </div>
            <div
              className="cs-settings-seg"
              role="radiogroup"
              aria-label="Haptic Feedback Intensity"
            >
              {HAPTIC_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={snap.hapticIntensity === opt.value}
                  className={`cs-settings-seg-btn ${
                    snap.hapticIntensity === opt.value ? 'is-active' : ''
                  }`}
                  onClick={() => handleSelectHaptics(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="cs-settings-streak-box">
            <div className="cs-settings-row-top">
              <div className="cs-settings-label">
                ☀️ 5-Day Streak Reward: Solar Flare [G]
              </div>
              <span className="cs-settings-val">
                {snap.solarFlareUnlocked
                  ? `Unlocked · ${snap.solarFlareCharges} Left`
                  : `Day ${Math.min(5, snap.consecutiveDays)} / 5`}
              </span>
            </div>
            <div className="cs-hub-prog-track">
              <div
                className="cs-hub-prog-fill"
                style={{ width: `${snap.solarFlareUnlocked ? 100 : flarePct}%` }}
              />
            </div>
            <div className="cs-settings-hint">
              {snap.solarFlareUnlocked
                ? 'Solar Flare active! Press [G] or cast from the HUD/Armory to shatter stone guards & freeze Rogues.'
                : `Play ${Math.max(0, 5 - snap.consecutiveDays)} more consecutive day(s) to unlock Solar Flare with +2 free charges!`}
            </div>
          </div>
        </div>

        <div className="cs-shop-footer">
          <span className="cs-shop-footer-note">
            All audio &amp; haptic preferences save automatically to this device.
          </span>
          <a className="cs-settings-privacy-link" href="./privacy-policy.html">
            Privacy Policy
          </a>
          <button
            type="button"
            className="cs-vic-btn is-primary"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
