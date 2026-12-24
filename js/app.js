/**
 * Iron Rails — App Bootstrap & Service Worker Registration
 */

import { loadPrefs } from './storage.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      console.warn('Service worker registration failed:', err);
    });
  };
  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }
}

function init() {
  const root = document.getElementById('app');
  if (!root) return;

  const prefsRef = { current: loadPrefs() };
  const audio = createAudio(() => prefsRef.current);

  const unlockOnce = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });

  createUI(root, { prefsRef, audio });
  registerServiceWorker();
}

init();
