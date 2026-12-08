import { GameEngine } from './game/GameEngine.js';

const canvas = document.getElementById('game-canvas');
new GameEngine(canvas);

// Register PWA Service Worker for offline / Home Screen play
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore registration issues in restricted environments
    });
  });
}
