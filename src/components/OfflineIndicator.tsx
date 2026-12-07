import { useEffect, useState } from 'react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState<boolean>(() => {
    try {
      return typeof navigator !== 'undefined' ? !navigator.onLine : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="cs-offline-pill" role="status" aria-live="polite">
      <span className="cs-offline-dot" />
      <span>Offline Mode — Endless Islands Cached</span>
    </div>
  );
}
