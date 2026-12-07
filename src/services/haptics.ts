import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export type HapticIntensity = 'off' | 'light' | 'medium' | 'strong';

const HAPTIC_INTENSITY_KEY = 'cs_haptic_intensity_v1';
let currentIntensity: HapticIntensity = readSavedIntensity();

function readSavedIntensity(): HapticIntensity {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(HAPTIC_INTENSITY_KEY);
      if (raw === 'off' || raw === 'light' || raw === 'medium' || raw === 'strong') {
        return raw;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return 'medium';
}

export function getHapticIntensity(): HapticIntensity {
  return currentIntensity;
}

export function setHapticIntensity(level: HapticIntensity): HapticIntensity {
  if (level !== 'off' && level !== 'light' && level !== 'medium' && level !== 'strong') {
    level = 'medium';
  }
  currentIntensity = level;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HAPTIC_INTENSITY_KEY, level);
    }
  } catch {
    // Ignore storage access errors
  }
  try {
    window.dispatchEvent(new CustomEvent('game:haptics-change', { detail: { intensity: level } }));
  } catch {
    // Ignore dispatch errors
  }
  return currentIntensity;
}

function getDurationScale(): number {
  if (currentIntensity === 'off') return 0;
  if (currentIntensity === 'light') return 0.6;
  if (currentIntensity === 'strong') return 1.55;
  return 1.0;
}

function resolveImpactStyle(requested: 'light' | 'medium' | 'heavy'): ImpactStyle {
  if (currentIntensity === 'light') {
    return requested === 'heavy' ? ImpactStyle.Medium : ImpactStyle.Light;
  }
  if (currentIntensity === 'strong') {
    return requested === 'light' ? ImpactStyle.Medium : ImpactStyle.Heavy;
  }
  return requested === 'heavy'
    ? ImpactStyle.Heavy
    : requested === 'light'
      ? ImpactStyle.Light
      : ImpactStyle.Medium;
}

function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function webVibrate(pattern: number | number[]): void {
  const scale = getDurationScale();
  if (scale <= 0) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const scaled = Array.isArray(pattern)
        ? pattern.map((ms) => Math.max(4, Math.round(ms * scale)))
        : Math.max(4, Math.round(pattern * scale));
      navigator.vibrate(scaled);
    }
  } catch {
    // Ignore blocked vibration calls
  }
}

export async function hapticTap(durationMs = 10): Promise<void> {
  if (currentIntensity === 'off') return;
  if (isNativePlatform()) {
    try {
      await Haptics.impact({ style: resolveImpactStyle('light') });
      return;
    } catch {
      // Fallback below
    }
  }
  webVibrate(durationMs);
}

export async function hapticImpact(style: 'light' | 'medium' | 'heavy' = 'medium'): Promise<void> {
  if (currentIntensity === 'off') return;
  if (isNativePlatform()) {
    try {
      await Haptics.impact({ style: resolveImpactStyle(style) });
      return;
    } catch {
      // Fallback below
    }
  }
  webVibrate(style === 'heavy' ? 32 : style === 'light' ? 10 : 18);
}

export async function hapticBounce(bounceCount = 1): Promise<void> {
  if (currentIntensity === 'off') return;
  const b = Math.max(1, Math.min(6, Math.round(bounceCount || 1)));
  if (isNativePlatform()) {
    try {
      const baseStyle = b >= 3 ? 'heavy' : b === 2 ? 'medium' : 'light';
      await Haptics.impact({ style: resolveImpactStyle(baseStyle) });
      return;
    } catch {
      // Fallback below
    }
  }
  webVibrate(8 + b * 4);
}

export async function hapticNotification(
  type: 'success' | 'warning' | 'error' = 'success'
): Promise<void> {
  if (currentIntensity === 'off') return;
  if (isNativePlatform()) {
    try {
      const mapped =
        type === 'warning'
          ? NotificationType.Warning
          : type === 'error'
            ? NotificationType.Error
            : NotificationType.Success;
      await Haptics.notification({ type: mapped });
      return;
    } catch {
      // Fallback below
    }
  }
  webVibrate(type === 'success' ? [18, 28, 32] : [28, 36, 28]);
}

export async function hapticShatter(): Promise<void> {
  if (currentIntensity === 'off') return;
  if (isNativePlatform()) {
    try {
      await Haptics.impact({ style: resolveImpactStyle('heavy') });
      window.setTimeout(() => {
        void Haptics.impact({ style: resolveImpactStyle('medium') }).catch(() => {});
      }, 55);
      return;
    } catch {
      // Fallback below
    }
  }
  webVibrate([24, 28, 42]);
}

export async function hapticReward(): Promise<void> {
  if (currentIntensity === 'off') return;
  if (isNativePlatform()) {
    try {
      await Haptics.notification({ type: NotificationType.Success });
      return;
    } catch {
      // Fallback below
    }
  }
  webVibrate([16, 28, 34]);
}

export async function hapticVictory(): Promise<void> {
  if (currentIntensity === 'off') return;
  if (isNativePlatform()) {
    try {
      await Haptics.notification({ type: NotificationType.Success });
      window.setTimeout(() => {
        void Haptics.impact({ style: resolveImpactStyle('heavy') }).catch(() => {});
      }, 110);
      return;
    } catch {
      // Fallback below
    }
  }
  webVibrate([20, 32, 36, 32, 48]);
}

export async function hapticWarning(): Promise<void> {
  if (currentIntensity === 'off') return;
  if (isNativePlatform()) {
    try {
      await Haptics.notification({ type: NotificationType.Warning });
      return;
    } catch {
      // Fallback below
    }
  }
  webVibrate([32, 36, 32]);
}

export function attachHapticsGlobalBridge(): void {
  const win = window as unknown as {
    GAME?: Record<string, unknown>;
  };
  win.GAME = win.GAME || {};
  win.GAME.Haptics = {
    isNativePlatform,
    getIntensity: getHapticIntensity,
    setIntensity: setHapticIntensity,
    tap: hapticTap,
    impact: hapticImpact,
    bounce: hapticBounce,
    notification: hapticNotification,
    shatter: hapticShatter,
    reward: hapticReward,
    victory: hapticVictory,
    warning: hapticWarning,
  };
}
