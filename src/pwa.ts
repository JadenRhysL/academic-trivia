// Offline support and the install button. The service worker only runs on a real https host:
// sandboxed previews (like the artifact viewer) refuse it, and the game simply runs online there.
import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export function startPwa() {
  try {
    if ('serviceWorker' in navigator && window.isSecureContext) registerSW({ immediate: true, onRegisterError: () => {} });
  } catch {
    /* not available here */
  }
}

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as InstallEvent;
  listeners.forEach((l) => l());
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  listeners.forEach((l) => l());
});

/** A function that shows the browser's install dialog, or null when the game can't be installed right now. */
export function useInstallPrompt(): (() => void) | null {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  if (!deferred) return null;
  return () => {
    deferred?.prompt().catch(() => {});
    deferred = null;
  };
}
