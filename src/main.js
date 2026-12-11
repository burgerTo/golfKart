import { GameEngine } from './game/GameEngine.js';

const canvas = document.getElementById('game-canvas');
new GameEngine(canvas);

// Register PWA Service Worker on HTTPS (skip & clean up on localhost so dev edits appear immediately)
if ('serviceWorker' in navigator) {
  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (isLocal) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      for (const reg of regs) reg.unregister();
    });
    if ('caches' in window) {
      caches.keys().then((keys) => {
        for (const k of keys) {
          if (k.startsWith('golf-plus-kart-')) caches.delete(k);
        }
      });
    }
  } else if (location.protocol === 'https:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore registration issues in restricted environments
      });
    });
  }
}
