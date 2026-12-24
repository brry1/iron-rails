/**
 * Iron Rails — Lightweight Web Audio API Sound Effects
 */

export function createAudio(getPrefs) {
  let ctx = null;

  function ensureContext() {
    const prefs = getPrefs();
    if (!prefs.soundEnabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'triangle', volume = 0.08, delay = 0) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    playCard() {
      tone(520, 0.07, 'sine', 0.06, 0);
      tone(700, 0.06, 'sine', 0.04, 0.03);
    },
    playClaim() {
      tone(196, 0.09, 'square', 0.045, 0);
      tone(294, 0.11, 'triangle', 0.07, 0.05);
      tone(392, 0.14, 'triangle', 0.065, 0.11);
    },
    playTicket() {
      tone(587, 0.1, 'triangle', 0.065, 0);
      tone(880, 0.18, 'triangle', 0.06, 0.08);
    },
    playTurn() {
      tone(440, 0.08, 'sine', 0.04, 0);
      tone(554, 0.09, 'sine', 0.04, 0.07);
    },
    playWin() {
      tone(392, 0.14, 'triangle', 0.07, 0);
      tone(523, 0.14, 'triangle', 0.07, 0.12);
      tone(659, 0.16, 'triangle', 0.07, 0.24);
      tone(784, 0.32, 'triangle', 0.08, 0.36);
    },
  };
}
