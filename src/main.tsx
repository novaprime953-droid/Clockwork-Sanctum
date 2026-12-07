import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import { App } from './App';

// Remove any previously installed auto-updating service workers in dev or Capacitor native WebView
// without triggering page reloads.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  let isNative = false;
  try {
    isNative = Capacitor.isNativePlatform();
  } catch {
    isNative = false;
  }
  if (import.meta.env.DEV || isNative) {
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
      .catch(() => {});
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}
