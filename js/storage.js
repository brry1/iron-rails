/**
 * Iron Rails — localStorage Persistence (save, prefs, stats)
 */

import { serializeState, deserializeState } from './gameEngine.js';
import { serializeCalcState, deserializeCalcState } from './scoreCalc.js';

const SAVE_KEY = 'iron_rails_save_v3';
const PREFS_KEY = 'iron_rails_prefs_v2';
const STATS_KEY = 'iron_rails_stats_v2';
const CALC_KEY = 'iron_rails_calc_v1';

const DEFAULT_PREFS = {
  soundEnabled: true,
  colorblindSymbols: true,
  highlightClaimable: true,
};

const DEFAULT_STATS = {
  gamesPlayed: 0,
  wins: 0,
  bestScore: 0,
  ticketsCompleted: 0,
};

export function saveGameState(state) {
  try {
    if (!state || state.phase === 'game_over') {
      localStorage.removeItem(SAVE_KEY);
      return;
    }
    localStorage.setItem(SAVE_KEY, serializeState(state));
  } catch {
    // Ignore quota/private-mode errors
  }
}

export function loadGameState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return deserializeState(raw);
  } catch {
    return null;
  }
}

export function clearGameState() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...DEFAULT_PREFS, ...prefs }));
  } catch {
    // Ignore
  }
}

export function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    return { ...DEFAULT_STATS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function recordGameResult(results, humanPlayerIndices) {
  try {
    const stats = loadStats();
    stats.gamesPlayed += 1;
    if (humanPlayerIndices.length > 0) {
      const won = results.winnerIndices.some((idx) => humanPlayerIndices.includes(idx));
      if (won) stats.wins += 1;
      for (const s of results.standings) {
        if (humanPlayerIndices.includes(s.playerIndex)) {
          if (s.totalScore > stats.bestScore) stats.bestScore = s.totalScore;
          stats.ticketsCompleted += s.completedTickets.length;
        }
      }
    }
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return stats;
  } catch {
    return loadStats();
  }
}

export function saveCalcState(calc) {
  try {
    if (!calc) return;
    localStorage.setItem(CALC_KEY, serializeCalcState(calc));
  } catch {
    // Ignore quota/private-mode errors
  }
}

export function loadCalcState() {
  try {
    const raw = localStorage.getItem(CALC_KEY);
    if (!raw) return null;
    return deserializeCalcState(raw);
  } catch {
    return null;
  }
}

export function clearCalcState() {
  try {
    localStorage.removeItem(CALC_KEY);
  } catch {
    // Ignore
  }
}
