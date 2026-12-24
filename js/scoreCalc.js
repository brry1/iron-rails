/**
 * Iron Rails — Tabletop Board Game Score Calculator (pure ESM, no DOM)
 * Tally routes, destination tickets, longest path bonus, and optional stations
 * when playing physical railway board games.
 */

import { PLAYER_COLORS } from './gameEngine.js';

export const CALC_ROUTE_POINTS = {
  1: 1,
  2: 2,
  3: 4,
  4: 7,
  5: 10,
  6: 15,
  8: 21,
};

export const CALC_ROUTE_LENGTHS = [1, 2, 3, 4, 5, 6];
export const CALC_OPTIONAL_LENGTHS = [8];
export const TICKET_PRESET_POINTS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 16, 17, 20, 21, 22];
export const STATION_POINTS = 4;
export const MAX_STATIONS = 3;
export const LONGEST_PATH_BONUS = 10;
export const MAX_CALC_PLAYERS = 5;
export const TARGET_TRAINS = 45;

function makeEmptyRoutes() {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 8: 0 };
}

function makePlayer(index, customColorId = null) {
  const color =
    PLAYER_COLORS.find((c) => c.id === customColorId) ||
    PLAYER_COLORS[index % PLAYER_COLORS.length];
  return {
    id: `cp_${index}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: `Player ${index + 1}`,
    colorId: color.id,
    colorHex: color.hex,
    colorTextHex: color.textHex,
    routes: makeEmptyRoutes(),
    tickets: [], // { points: number, completed: boolean }
    longestPath: false,
    stations: 0,
  };
}

export function createCalcState(playerCount = 2) {
  const count = Math.max(1, Math.min(MAX_CALC_PLAYERS, Number(playerCount) || 2));
  const players = [];
  for (let i = 0; i < count; i += 1) {
    players.push(makePlayer(i));
  }
  return {
    version: 1,
    activePlayerIndex: 0,
    players,
  };
}

export function addCalcPlayer(calc) {
  if (!calc || calc.players.length >= MAX_CALC_PLAYERS) return false;
  const used = new Set(calc.players.map((p) => p.colorId));
  const freeColor = PLAYER_COLORS.find((c) => !used.has(c.id)) || PLAYER_COLORS[calc.players.length % PLAYER_COLORS.length];
  calc.players.push(makePlayer(calc.players.length, freeColor.id));
  calc.activePlayerIndex = calc.players.length - 1;
  return true;
}

export function removeCalcPlayer(calc, index) {
  if (!calc || calc.players.length <= 1) return false;
  if (index < 0 || index >= calc.players.length) return false;
  calc.players.splice(index, 1);
  if (calc.activePlayerIndex >= calc.players.length) {
    calc.activePlayerIndex = calc.players.length - 1;
  }
  return true;
}

export function cycleCalcPlayerColor(calc, index) {
  const player = calc?.players?.[index];
  if (!player) return false;
  const curIdx = PLAYER_COLORS.findIndex((c) => c.id === player.colorId);
  const next = PLAYER_COLORS[(curIdx + 1) % PLAYER_COLORS.length];
  player.colorId = next.id;
  player.colorHex = next.hex;
  player.colorTextHex = next.textHex;
  return true;
}

export function renameCalcPlayer(calc, index, name) {
  const player = calc?.players?.[index];
  if (!player) return false;
  player.name = String(name ?? '').slice(0, 18);
  return true;
}

export function adjustCalcRoute(calc, playerIndex, length, delta) {
  const player = calc?.players?.[playerIndex];
  if (!player || !(length in CALC_ROUTE_POINTS)) return false;
  const cur = Number(player.routes[length]) || 0;
  player.routes[length] = Math.max(0, Math.min(45, cur + delta));
  return true;
}

export function addCalcTicket(calc, playerIndex, points, completed = true) {
  const player = calc?.players?.[playerIndex];
  if (!player) return false;
  const pts = Math.round(Number(points));
  if (!Number.isFinite(pts) || pts < 1 || pts > 40) return false;
  player.tickets.push({ points: pts, completed: Boolean(completed) });
  return true;
}

export function removeCalcTicket(calc, playerIndex, ticketIndex) {
  const player = calc?.players?.[playerIndex];
  if (!player || ticketIndex < 0 || ticketIndex >= player.tickets.length) return false;
  player.tickets.splice(ticketIndex, 1);
  return true;
}

export function toggleCalcLongestPath(calc, playerIndex) {
  const player = calc?.players?.[playerIndex];
  if (!player) return false;
  player.longestPath = !player.longestPath;
  return true;
}

export function adjustCalcStations(calc, playerIndex, delta) {
  const player = calc?.players?.[playerIndex];
  if (!player) return false;
  const cur = Number(player.stations) || 0;
  player.stations = Math.max(0, Math.min(MAX_STATIONS, cur + delta));
  return true;
}

export function resetCalcScores(calc) {
  if (!calc) return false;
  for (const player of calc.players) {
    player.routes = makeEmptyRoutes();
    player.tickets = [];
    player.longestPath = false;
    player.stations = 0;
  }
  return true;
}

export function computePlayerBreakdown(player) {
  let routePoints = 0;
  let trainsUsed = 0;
  for (const lenStr of Object.keys(CALC_ROUTE_POINTS)) {
    const len = Number(lenStr);
    const count = Math.max(0, Number(player.routes?.[len]) || 0);
    routePoints += count * CALC_ROUTE_POINTS[len];
    trainsUsed += count * len;
  }

  const completedTickets = [];
  const failedTickets = [];
  let completedPoints = 0;
  let failedPoints = 0;
  for (const t of player.tickets || []) {
    const pts = Number(t.points) || 0;
    if (t.completed) {
      completedTickets.push(t);
      completedPoints += pts;
    } else {
      failedTickets.push(t);
      failedPoints += pts;
    }
  }

  const longestBonus = player.longestPath ? LONGEST_PATH_BONUS : 0;
  const stationCount = Math.max(0, Math.min(MAX_STATIONS, Number(player.stations) || 0));
  const stationBonus = stationCount * STATION_POINTS;
  const ticketNet = completedPoints - failedPoints;
  const bonusTotal = longestBonus + stationBonus;
  const totalScore = routePoints + ticketNet + bonusTotal;

  return {
    routePoints,
    trainsUsed,
    completedTickets,
    failedTickets,
    completedPoints,
    failedPoints,
    ticketNet,
    longestBonus,
    stationBonus,
    bonusTotal,
    totalScore,
  };
}

export function computeCalcStandings(calc) {
  if (!calc || !Array.isArray(calc.players)) return [];
  const rows = calc.players.map((player, index) => ({
    playerIndex: index,
    name: (player.name || `Player ${index + 1}`).trim() || `Player ${index + 1}`,
    colorHex: player.colorHex,
    colorTextHex: player.colorTextHex,
    longestPath: Boolean(player.longestPath),
    stations: Math.max(0, Math.min(MAX_STATIONS, Number(player.stations) || 0)),
    ...computePlayerBreakdown(player),
  }));

  rows.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.completedTickets.length !== a.completedTickets.length) {
      return b.completedTickets.length - a.completedTickets.length;
    }
    if (b.stations !== a.stations) return b.stations - a.stations;
    return Number(b.longestPath) - Number(a.longestPath);
  });

  return rows;
}

export function getCalcWinnerIndices(standings) {
  if (!standings || standings.length === 0) return [];
  const top = standings[0];
  return standings
    .filter(
      (s) =>
        s.totalScore === top.totalScore &&
        s.completedTickets.length === top.completedTickets.length &&
        s.stations === top.stations &&
        s.longestPath === top.longestPath
    )
    .map((s) => s.playerIndex);
}

export function serializeCalcState(calc) {
  return JSON.stringify(calc);
}

export function deserializeCalcState(json) {
  const parsed = JSON.parse(json);
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.players) || parsed.players.length === 0) {
    throw new Error('Invalid saved calculator state.');
  }
  const players = parsed.players.slice(0, MAX_CALC_PLAYERS).map((p, idx) => {
    const color = PLAYER_COLORS.find((c) => c.id === p.colorId) || PLAYER_COLORS[idx % PLAYER_COLORS.length];
    const routes = makeEmptyRoutes();
    if (p.routes && typeof p.routes === 'object') {
      for (const lenStr of Object.keys(CALC_ROUTE_POINTS)) {
        const len = Number(lenStr);
        routes[len] = Math.max(0, Math.min(45, Number(p.routes[len]) || 0));
      }
    }
    const tickets = Array.isArray(p.tickets)
      ? p.tickets
          .map((t) => ({ points: Math.round(Number(t.points)), completed: Boolean(t.completed) }))
          .filter((t) => Number.isFinite(t.points) && t.points >= 1 && t.points <= 40)
      : [];
    return {
      id: typeof p.id === 'string' ? p.id : `cp_${idx}`,
      name: typeof p.name === 'string' ? p.name.slice(0, 18) : `Player ${idx + 1}`,
      colorId: color.id,
      colorHex: color.hex,
      colorTextHex: color.textHex,
      routes,
      tickets,
      longestPath: Boolean(p.longestPath),
      stations: Math.max(0, Math.min(MAX_STATIONS, Number(p.stations) || 0)),
    };
  });
  const activePlayerIndex = Math.max(0, Math.min(players.length - 1, Number(parsed.activePlayerIndex) || 0));
  return { version: 1, activePlayerIndex, players };
}
