/**
 * Iron Rails — Core Game Rules, Graph Algorithms & State Machine (pure ESM, no DOM)
 *
 * Exports:
 * - Rules/constants: TRAIN_COLORS, COLOR_META, PLAYER_COLORS, ROUTE_POINTS,
 *   STARTING_TRAINS, LONGEST_PATH_BONUS, MOST_TICKETS_BONUS, STATION_UNUSED_POINTS,
 *   MAX_STATIONS, FINAL_ROUND_TRIGGER_TRAINS, MARKET_SIZE
 * - Deck & payment helpers: createTrainDeck, shuffle, countHand, getClaimPaymentOptions,
 *   getStationCost, getStationPaymentOptions
 * - Graph algorithms: isDoubleRouteBlocked, isTicketCompleted (BFS),
 *   computeLongestContinuousPath (DFS), evaluatePlayerTickets (optimal station borrowing)
 * - State machine: createGame, keepInitialTickets, drawFaceUpCard, drawDeckCard,
 *   claimRoute, resolveTunnel, buildStation, drawTickets, keepDrawnTickets,
 *   passTurn, refillMarket, finalizeGame
 * - Queries/serialization: getStateMap, getStateExpansion, getPlayerRoutes,
 *   getPlayerEffectiveRoutes, getLegalRouteIds, getLegalStationCityIds,
 *   canDrawSecondCard, hasAnyLegalMove, serializeState, deserializeState
 */

import {
  CITIES,
  ROUTES,
  ROUTE_BY_ID,
  CITY_BY_ID,
  DEFAULT_MAP_ID,
  getMap,
  getExpansion,
} from './mapData.js';

export const TRAIN_COLORS = ['red', 'blue', 'green', 'yellow', 'orange', 'pink', 'white', 'black'];

/**
 * High-contrast color palette with distinct geometric symbols for mobile clarity
 * and colorblind accessibility.
 */
export const COLOR_META = {
  red:    { label: 'Red',    short: 'RED',  hex: '#d94545', dark: '#942222', textHex: '#ffffff', symbol: '●' },
  blue:   { label: 'Blue',   short: 'BLU',  hex: '#2b7de0', dark: '#174f96', textHex: '#ffffff', symbol: '◆' },
  green:  { label: 'Green',  short: 'GRN',  hex: '#229954', dark: '#146234', textHex: '#181c24', symbol: '▲' },
  yellow: { label: 'Yellow', short: 'YLW',  hex: '#f0c429', dark: '#9d7c0b', textHex: '#181c24', symbol: '★' },
  orange: { label: 'Orange', short: 'ORG',  hex: '#e97624', dark: '#9e470c', textHex: '#181c24', symbol: '■' },
  pink:   { label: 'Pink',   short: 'PNK',  hex: '#d84f9e', dark: '#8d2462', textHex: '#181c24', symbol: '♥' },
  white:  { label: 'White',  short: 'WHT',  hex: '#f2efe9', dark: '#a9a293', textHex: '#1a202c', symbol: '○' },
  black:  { label: 'Black',  short: 'BLK',  hex: '#262d3a', dark: '#0e1218', textHex: '#f5f7fa', symbol: '✖' },
  wild:   { label: 'Loco',   short: 'LOCO', hex: '#e5b554', dark: '#8d6418', textHex: '#161b24', symbol: '✦' },
  gray:   { label: 'Any',    short: 'ANY',  hex: '#8994a5', dark: '#545e6e', textHex: '#121822', symbol: '═' },
};

export const PLAYER_COLORS = [
  { id: 'crimson', label: 'Crimson', hex: '#d94545', light: '#ff9494', textHex: '#ffffff' },
  { id: 'cobalt',  label: 'Cobalt',  hex: '#2f7be5', light: '#92beff', textHex: '#ffffff' },
  { id: 'emerald', label: 'Emerald', hex: '#23a665', light: '#80e5b2', textHex: '#181c24' },
  { id: 'amber',   label: 'Amber',   hex: '#e5a324', light: '#ffd884', textHex: '#181c24' },
  { id: 'plum',    label: 'Plum',    hex: '#9d5bd2', light: '#d6adf7', textHex: '#ffffff' },
];

export const ROUTE_POINTS = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10, 6: 15, 8: 21 };
export const STARTING_TRAINS = 45;
export const LONGEST_PATH_BONUS = 10;
export const MOST_TICKETS_BONUS = 15;
export const BULLET_BONUS_TABLES = {
  2: [10, -10],
  3: [15, 5, -10],
  4: [20, 10, 5, -10],
  5: [25, 15, 10, 5, -10],
};
export const BULLET_ZERO_PENALTY = -20;

export function isRouteClaimableAsBullet(state, route) {
  return Boolean(route?.isBullet && (state?.bulletTrainsLeft || 0) >= route.length);
}
export const STATION_UNUSED_POINTS = 4;
export const MAX_STATIONS = 3;
export const FINAL_ROUND_TRIGGER_TRAINS = 2;
export const CARDS_PER_COLOR = 12;
export const WILD_CARD_COUNT = 14;
export const MARKET_SIZE = 5;

const MAX_WIPE_ITERATIONS = 10;

export function getStateMap(state) {
  return getMap(state?.mapId || DEFAULT_MAP_ID);
}

export function getStateExpansion(state) {
  return getExpansion(state?.mapId || DEFAULT_MAP_ID, state?.expansionId);
}

// ===== Deck & Payment Rules =====

/** Create a standard 110-card train deck (12 x 8 colors + 14 wild locomotives). */
export function createTrainDeck() {
  const deck = [];
  for (const color of TRAIN_COLORS) {
    for (let i = 0; i < CARDS_PER_COLOR; i += 1) {
      deck.push(color);
    }
  }
  for (let i = 0; i < WILD_CARD_COUNT; i += 1) {
    deck.push('wild');
  }
  return deck;
}

/** Fisher-Yates shuffle returning a new array. */
export function shuffle(array, rng = Math.random) {
  const copy = array.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Count occurrences of each card color in a hand array. */
export function countHand(hand) {
  const counts = { wild: 0 };
  for (const c of TRAIN_COLORS) counts[c] = 0;
  for (const card of hand) {
    counts[card] = (counts[card] || 0) + 1;
  }
  return counts;
}

export function buildPaymentCards(baseColor, colorCount, wildCount) {
  const cards = [];
  if (baseColor !== 'wild') {
    for (let i = 0; i < colorCount; i += 1) cards.push(baseColor);
  }
  for (let i = 0; i < wildCount; i += 1) cards.push('wild');
  return cards;
}

/**
 * Return all distinct valid payment options for claiming `route` with `hand`.
 * Enforces `route.ferryLocos` minimum wild locomotive requirement when present.
 * Each option: { baseColor, colorCount, wildCount, cards }
 * Sorted by fewest wilds used first, then by most plentiful hand color.
 */
export function getClaimPaymentOptions(hand, route) {
  const counts = countHand(hand);
  const len = route.length;
  const minWilds = route.ferryLocos || 0;
  const wildAvail = counts.wild || 0;
  if (wildAvail < minWilds) return [];

  const options = [];
  const seen = new Set();
  const candidateColors = route.color === 'gray' ? TRAIN_COLORS : [route.color];

  for (const color of candidateColors) {
    const avail = counts[color] || 0;
    const minColor = Math.max(0, len - wildAvail);
    const maxColor = Math.min(avail, len - minWilds);
    for (let colorCount = maxColor; colorCount >= minColor; colorCount -= 1) {
      const wildCount = len - colorCount;
      if (wildCount < minWilds) continue;
      if (colorCount === 0) {
        const key = `wild:0:${wildCount}`;
        if (!seen.has(key) && wildCount <= wildAvail) {
          seen.add(key);
          options.push({
            baseColor: 'wild',
            colorCount: 0,
            wildCount,
            cards: buildPaymentCards('wild', 0, wildCount),
          });
        }
        continue;
      }
      const key = `${color}:${colorCount}:${wildCount}`;
      if (!seen.has(key)) {
        seen.add(key);
        options.push({
          baseColor: color,
          colorCount,
          wildCount,
          cards: buildPaymentCards(color, colorCount, wildCount),
        });
      }
    }
  }

  if (wildAvail >= len && len >= minWilds) {
    const key = `wild:0:${len}`;
    if (!seen.has(key)) {
      seen.add(key);
      options.push({
        baseColor: 'wild',
        colorCount: 0,
        wildCount: len,
        cards: buildPaymentCards('wild', 0, len),
      });
    }
  }

  options.sort((a, b) => {
    if (a.wildCount !== b.wildCount) return a.wildCount - b.wildCount;
    const aAvail = a.baseColor === 'wild' ? wildAvail : (counts[a.baseColor] || 0);
    const bAvail = b.baseColor === 'wild' ? wildAvail : (counts[b.baseColor] || 0);
    if (aAvail !== bAvail) return bAvail - aAvail;
    return a.baseColor.localeCompare(b.baseColor);
  });

  return options;
}

/**
 * Helper to show the player's closest progress toward claiming an unaffordable route.
 */
export function getBestRouteProgress(hand, route) {
  const counts = countHand(hand);
  const wildAvail = counts.wild || 0;
  const ferryLocos = route.ferryLocos || 0;
  const missingFerryLocos = Math.max(0, ferryLocos - wildAvail);
  if (route.color !== 'gray') {
    const colorAvail = counts[route.color] || 0;
    return {
      color: route.color,
      colorAvail,
      wildAvail,
      total: colorAvail + wildAvail,
      needed: route.length,
      ferryLocos,
      missingFerryLocos,
    };
  }
  let bestColor = TRAIN_COLORS[0];
  let bestAvail = 0;
  for (const c of TRAIN_COLORS) {
    if ((counts[c] || 0) > bestAvail) {
      bestAvail = counts[c];
      bestColor = c;
    }
  }
  return {
    color: bestColor,
    colorAvail: bestAvail,
    wildAvail,
    total: bestAvail + wildAvail,
    needed: route.length,
    ferryLocos,
    missingFerryLocos,
  };
}

/** Return the card cost to build a player's next train station (1, 2, or 3). */
export function getStationCost(player) {
  const left = player?.stationsLeft ?? 0;
  if (left <= 0) return Infinity;
  return MAX_STATIONS + 1 - left;
}

/** Return all valid payment combinations of matching cards (+ wilds) for a station. */
export function getStationPaymentOptions(hand, player) {
  const cost = getStationCost(player);
  if (!Number.isFinite(cost)) return [];
  return getClaimPaymentOptions(hand, { length: cost, color: 'gray' });
}

/**
 * Double-route locking rules:
 * - 2–3 players: claiming one track blocks the sibling track for everyone.
 * - 4–5 players: same player cannot claim both parallel tracks.
 */
export function isDoubleRouteBlocked(route, routes, claimedBy, playerId, playerCount) {
  if (!route.doubleGroup) return false;
  for (const other of routes) {
    if (other.id === route.id || other.doubleGroup !== route.doubleGroup) continue;
    const owner = claimedBy[other.id];
    if (owner === undefined || owner === null) continue;
    if (playerCount <= 3) return true;
    if (owner === playerId) return true;
  }
  return false;
}

// ===== Graph Algorithms =====

/** BFS connectivity check for destination ticket completion. */
export function isTicketCompleted(ticket, playerRoutes) {
  if (ticket.from === ticket.to) return true;
  const adj = new Map();
  for (const r of playerRoutes) {
    if (!adj.has(r.from)) adj.set(r.from, []);
    if (!adj.has(r.to)) adj.set(r.to, []);
    adj.get(r.from).push(r.to);
    adj.get(r.to).push(r.from);
  }
  if (!adj.has(ticket.from) || !adj.has(ticket.to)) return false;

  const visited = new Set([ticket.from]);
  const queue = [ticket.from];
  let head = 0;
  while (head < queue.length) {
    const city = queue[head++];
    if (city === ticket.to) return true;
    for (const next of adj.get(city)) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

/**
 * Exact longest continuous path over a player's claimed routes (edges).
 * Each edge is used at most once; vertices may be revisited.
 * Uses connected-component splitting, Eulerian-trail shortcuts, and
 * reachable-subgraph odd-degree deficit branch-and-bound.
 */
export function computeLongestContinuousPath(playerRoutes) {
  if (!playerRoutes || playerRoutes.length === 0) {
    return { length: 0, routeIds: [] };
  }

  const adj = new Map();
  for (let i = 0; i < playerRoutes.length; i += 1) {
    const r = playerRoutes[i];
    if (!adj.has(r.from)) adj.set(r.from, []);
    if (!adj.has(r.to)) adj.set(r.to, []);
    adj.get(r.from).push({ to: r.to, edgeIdx: i, length: r.length, id: r.id });
    adj.get(r.to).push({ to: r.from, edgeIdx: i, length: r.length, id: r.id });
  }

  const visitedCities = new Set();
  const components = [];
  for (const city of adj.keys()) {
    if (visitedCities.has(city)) continue;
    const compCities = [];
    const compEdgeSet = new Set();
    const stack = [city];
    visitedCities.add(city);
    while (stack.length > 0) {
      const c = stack.pop();
      compCities.push(c);
      for (const e of adj.get(c)) {
        compEdgeSet.add(e.edgeIdx);
        if (!visitedCities.has(e.to)) {
          visitedCities.add(e.to);
          stack.push(e.to);
        }
      }
    }
    let totalWeight = 0;
    for (const idx of compEdgeSet) totalWeight += playerRoutes[idx].length;
    components.push({ cities: compCities, edgeCount: compEdgeSet.size, totalWeight });
  }

  components.sort((a, b) => b.totalWeight - a.totalWeight);

  let bestLength = 0;
  let bestRouteIds = [];
  const used = new Uint8Array(playerRoutes.length);
  const pathStack = [];

  for (const comp of components) {
    if (comp.totalWeight <= bestLength) continue;

    const orderedStarts = comp.cities.slice().sort((a, b) => {
      const da = adj.get(a).length;
      const db = adj.get(b).length;
      const aOdd = da % 2 === 1 ? 0 : 1;
      const bOdd = db % 2 === 1 ? 0 : 1;
      if (aOdd !== bOdd) return aOdd - bOdd;
      return db - da;
    });

    const oddCount = comp.cities.filter((c) => adj.get(c).length % 2 === 1).length;
    if (oddCount === 0 || oddCount === 2) {
      const trail = findEulerianTrail(orderedStarts[0], adj, used);
      if (trail && trail.length === comp.edgeCount) {
        bestLength = comp.totalWeight;
        bestRouteIds = trail;
        continue;
      }
      used.fill(0);
    }

    const nV = comp.cities.length;
    const cityToIdx = new Map();
    for (let i = 0; i < nV; i += 1) cityToIdx.set(comp.cities[i], i);

    const compAdj = Array.from({ length: nV }, () => []);
    for (let i = 0; i < nV; i += 1) {
      const sorted = adj.get(comp.cities[i]).slice().sort((a, b) => b.length - a.length);
      for (const e of sorted) {
        compAdj[i].push({
          to: cityToIdx.get(e.to),
          edgeIdx: e.edgeIdx,
          length: e.length,
          id: e.id,
        });
      }
    }

    const bfsQueue = new Int32Array(nV);
    const edgeSeen = new Int32Array(playerRoutes.length);
    const nodeStamp = new Int32Array(nV);
    const degStamp = new Int32Array(nV);
    const degArr = new Int32Array(nV);
    const minWArr = new Int32Array(nV);
    let stamp = 0;

    function computeReachableUpperBound(startNode) {
      if (stamp >= 2000000000) {
        stamp = 0;
        edgeSeen.fill(0);
        nodeStamp.fill(0);
        degStamp.fill(0);
      }
      stamp += 1;
      let qHead = 0;
      let qTail = 0;
      bfsQueue[qTail++] = startNode;
      nodeStamp[startNode] = stamp;

      let reachWeight = 0;
      while (qHead < qTail) {
        const u = bfsQueue[qHead++];
        const edges = compAdj[u];
        for (let i = 0; i < edges.length; i += 1) {
          const e = edges[i];
          if (used[e.edgeIdx]) continue;
          if (edgeSeen[e.edgeIdx] !== stamp) {
            edgeSeen[e.edgeIdx] = stamp;
            reachWeight += e.length;
          }
          if (degStamp[u] !== stamp) {
            degStamp[u] = stamp;
            degArr[u] = 1;
            minWArr[u] = e.length;
          } else {
            degArr[u] += 1;
            if (e.length < minWArr[u]) minWArr[u] = e.length;
          }
          const v = e.to;
          if (nodeStamp[v] !== stamp) {
            nodeStamp[v] = stamp;
            bfsQueue[qTail++] = v;
          }
        }
      }

      if (reachWeight === 0) return 0;

      let needFlipSum = 0;
      let maxFlipW = 0;
      for (let q = 0; q < qTail; q += 1) {
        const u = bfsQueue[q];
        const d = degStamp[u] === stamp ? degArr[u] : 0;
        if (d === 0) continue;
        const mustFlip = u === startNode ? (d % 2 === 0) : (d % 2 === 1);
        if (mustFlip) {
          const mw = minWArr[u];
          needFlipSum += mw;
          if (mw > maxFlipW) maxFlipW = mw;
        }
      }

      const wastedLowerBound = needFlipSum > maxFlipW ? Math.ceil((needFlipSum - maxFlipW) / 2) : 0;
      return reachWeight - wastedLowerBound;
    }

    function dfs(node, curLen, remainingWeight) {
      if (curLen > bestLength) {
        bestLength = curLen;
        bestRouteIds = pathStack.slice();
      }
      if (curLen + remainingWeight <= bestLength) return;

      const bound = computeReachableUpperBound(node);
      if (curLen + bound <= bestLength) return;

      const edges = compAdj[node];
      for (let i = 0; i < edges.length; i += 1) {
        const e = edges[i];
        if (used[e.edgeIdx]) continue;
        used[e.edgeIdx] = 1;
        pathStack.push(e.id);
        dfs(e.to, curLen + e.length, remainingWeight - e.length);
        pathStack.pop();
        used[e.edgeIdx] = 0;
        if (bestLength === comp.totalWeight) return;
      }
    }

    for (const startCity of orderedStarts) {
      dfs(cityToIdx.get(startCity), 0, comp.totalWeight);
      if (bestLength === comp.totalWeight) break;
    }
  }

  return { length: bestLength, routeIds: bestRouteIds };
}

function findEulerianTrail(startCity, adj, used) {
  const edgeStack = [];
  const nodeStack = [startCity];
  const cursor = new Map();
  const trail = [];

  while (nodeStack.length > 0) {
    const v = nodeStack[nodeStack.length - 1];
    const edges = adj.get(v);
    let idx = cursor.get(v) || 0;
    while (idx < edges.length && used[edges[idx].edgeIdx]) idx += 1;
    cursor.set(v, idx);

    if (idx < edges.length) {
      const e = edges[idx];
      used[e.edgeIdx] = 1;
      nodeStack.push(e.to);
      edgeStack.push(e.id);
    } else {
      nodeStack.pop();
      if (edgeStack.length > 0) trail.push(edgeStack.pop());
    }
  }
  used.fill(0);
  return trail.reverse();
}

// ===== Game State Machine =====

function logEvent(state, message, playerIndex = null) {
  state.log.unshift({ turn: state.turnNumber, playerIndex, message, ts: Date.now() });
  if (state.log.length > 60) state.log.length = 60;
}

function pullFromDeck(state, rng = Math.random) {
  if (state.trainDeck.length === 0 && state.discardPile.length > 0) {
    state.trainDeck = shuffle(state.discardPile, rng);
    state.discardPile = [];
    logEvent(state, 'Discard pile reshuffled into the train deck.');
  }
  if (state.trainDeck.length === 0) return null;
  return state.trainDeck.pop();
}

function countTotalNonWildCards(state) {
  let count = 0;
  for (const c of state.market) if (c && c !== 'wild') count += 1;
  for (const c of state.trainDeck) if (c !== 'wild') count += 1;
  for (const c of state.discardPile) if (c !== 'wild') count += 1;
  return count;
}

/** Refill market to 5 cards and safely enforce the 3-locomotive wipe rule. */
export function refillMarket(state, rng = Math.random) {
  let flushed = false;
  while (state.market.length < MARKET_SIZE) {
    const next = pullFromDeck(state, rng);
    if (!next) break;
    state.market.push(next);
  }

  let iterations = 0;
  let capped = false;
  while (iterations < MAX_WIPE_ITERATIONS) {
    const wildCount = state.market.filter((c) => c === 'wild').length;
    if (wildCount < 3) break;

    if (countTotalNonWildCards(state) < 3) {
      logEvent(state, 'Too few non-locomotive cards remain to flush the market.');
      break;
    }

    state.discardPile.push(...state.market);
    state.market = [];
    while (state.market.length < MARKET_SIZE) {
      const next = pullFromDeck(state, rng);
      if (!next) break;
      state.market.push(next);
    }
    iterations += 1;
    flushed = true;
  }
  if (iterations >= MAX_WIPE_ITERATIONS && state.market.filter((c) => c === 'wild').length >= 3) {
    capped = true;
  }
  if (flushed) {
    const msg = iterations > 1
      ? `3+ Locomotives appeared! Face-up market flushed ${iterations}×${capped ? ' (retry cap reached)' : ''}.`
      : '3+ Locomotives appeared! Face-up market flushed and replaced.';
    logEvent(state, msg);
  }
  return { flushed };
}

export function createGame(config, rng = Math.random) {
  const playerConfigs = config?.players || [];
  if (playerConfigs.length < 2 || playerConfigs.length > 5) {
    throw new Error('Iron Rails requires between 2 and 5 players.');
  }

  const map = getMap(config?.mapId || DEFAULT_MAP_ID);
  const exp = getExpansion(map.id, config?.expansionId);
  const startingTrains = map.startingTrains ?? STARTING_TRAINS;
  const startingStations = map.stationsEnabled ? (map.maxStations ?? MAX_STATIONS) : 0;

  const players = playerConfigs.map((p, idx) => {
    const fallbackColor = PLAYER_COLORS[idx % PLAYER_COLORS.length];
    const color = PLAYER_COLORS.find((c) => c.id === p.colorId) || fallbackColor;
    return {
      id: idx,
      name: (p.name || `Player ${idx + 1}`).trim(),
      type: p.type === 'ai' ? 'ai' : 'human',
      difficulty: p.difficulty || 'standard',
      colorId: color.id,
      colorHex: color.hex,
      colorLight: color.light,
      colorTextHex: color.textHex,
      trains: startingTrains,
      stationsLeft: startingStations,
      bulletContribution: 0,
      hand: [],
      tickets: [],
      completedTicketIds: [],
      routePoints: 0,
      score: 0,
    };
  });

  const trainDeck = shuffle(createTrainDeck(), rng);
  let ticketDeck = [];
  let longTicketDeck = [];

  if (exp.ticketDeckMode === 'long_plus_regular') {
    longTicketDeck = shuffle(
      (exp.longTickets || []).map((t) => ({ ...t, isLong: true })),
      rng
    );
    ticketDeck = shuffle(
      (exp.regularTickets || []).map((t) => ({ ...t, isLong: false })),
      rng
    );
  } else {
    ticketDeck = shuffle(
      (exp.tickets || []).map((t) => ({ ...t, isLong: false })),
      rng
    );
  }

  const state = {
    version: 2,
    mapId: map.id,
    expansionId: exp.id,
    rules: {
      ticketDeckMode: exp.ticketDeckMode || 'single',
      initialDraw: exp.initialDraw || 3,
      initialLongDraw: exp.initialLongDraw || 0,
      initialRegularDraw: exp.initialRegularDraw || 0,
      initialMinKeep: exp.initialMinKeep || 2,
      drawCount: exp.drawCount || 3,
      drawMinKeep: exp.drawMinKeep || 1,
      unkeptInitialToBottom: exp.unkeptInitialToBottom !== false,
      bonuses: { ...(exp.bonuses || {}) },
      stationsEnabled: Boolean(map.stationsEnabled),
      bulletEnabled: Boolean(map.bulletEnabled),
      startingTrains,
    },
    phase: 'initial_tickets', // 'initial_tickets' | 'playing' | 'game_over'
    subPhase: 'choosing_tickets', // 'turn_start' | 'drawing_second' | 'choosing_tickets' | 'resolving_tunnel'
    turnNumber: 1,
    currentPlayerIndex: 0,
    players,
    trainDeck,
    discardPile: [],
    market: [],
    ticketDeck,
    longTicketDeck,
    removedTickets: [],
    claimedBy: {},
    bulletBuiltByRoute: {},
    stationsByCity: {},
    bulletTrainsLeft: map.bulletPool || 0,
    pendingTickets: [],
    pendingTunnel: null,
    finalRound: false,
    finalRoundTriggerPlayer: null,
    finalTurnsRemaining: null,
    lastAction: null,
    results: null,
    log: [],
  };

  for (const player of state.players) {
    for (let i = 0; i < 4; i += 1) {
      player.hand.push(state.trainDeck.pop());
    }
  }

  refillMarket(state, rng);
  dealInitialTicketsToCurrentPlayer(state);
  logEvent(state, `Match started on ${map.name} (${exp.name}) with ${players.length} players.`);
  return state;
}

function dealInitialTicketsToCurrentPlayer(state) {
  const exp = getStateExpansion(state);
  state.pendingTickets = [];
  if (exp.ticketDeckMode === 'long_plus_regular') {
    const longCount = exp.initialLongDraw ?? 1;
    const regCount = exp.initialRegularDraw ?? 3;
    for (let i = 0; i < longCount; i += 1) {
      if (state.longTicketDeck.length > 0) {
        state.pendingTickets.push({ ...state.longTicketDeck.shift(), isLong: true });
      }
    }
    for (let i = 0; i < regCount; i += 1) {
      if (state.ticketDeck.length > 0) {
        state.pendingTickets.push(state.ticketDeck.shift());
      }
    }
  } else {
    const count = exp.initialDraw ?? 3;
    for (let i = 0; i < count; i += 1) {
      if (state.ticketDeck.length > 0) state.pendingTickets.push(state.ticketDeck.shift());
    }
  }
  state.subPhase = 'choosing_tickets';
}

/** Return a player's own claimed non-bullet routes (used for Longest Continuous Path). */
export function getPlayerRoutes(state, playerIndex) {
  const map = getStateMap(state);
  const result = [];
  for (const route of map.routes) {
    if (state.bulletBuiltByRoute?.[route.id]) continue;
    if (state.claimedBy[route.id] === playerIndex) result.push(route);
  }
  return result;
}

/** Return all routes a player can use for ticket completion (personal + shared claimed Bullet routes). */
export function getPlayerEffectiveRoutes(state, playerIndex) {
  const map = getStateMap(state);
  const result = [];
  for (const route of map.routes) {
    const owner = state.claimedBy[route.id];
    if (owner === undefined || owner === null) continue;
    if (owner === playerIndex || Boolean(state.bulletBuiltByRoute?.[route.id])) {
      result.push(route);
    }
  }
  return result;
}

/**
 * Evaluate a player's destination tickets with exact optimal station route borrowing.
 * Each station may borrow at most 1 incident opponent non-bullet route for tickets only.
 */
export function evaluatePlayerTickets(state, playerIndex) {
  const map = getStateMap(state);
  const player = state.players[playerIndex];
  const baseRoutes = getPlayerEffectiveRoutes(state, playerIndex);
  const tickets = player?.tickets || [];

  const evalWithRoutes = (routeList) => {
    const completedTickets = [];
    const failedTickets = [];
    let completedPoints = 0;
    let failedPoints = 0;
    for (const t of tickets) {
      if (isTicketCompleted(t, routeList)) {
        completedTickets.push(t);
        completedPoints += t.points;
      } else {
        failedTickets.push(t);
        failedPoints += t.points;
      }
    }
    return {
      completedTickets,
      failedTickets,
      completedPoints,
      failedPoints,
      net: completedPoints - failedPoints,
    };
  };

  if (!map.stationsEnabled || tickets.length === 0) {
    const base = evalWithRoutes(baseRoutes);
    return {
      ...base,
      borrowedRouteIds: [],
      stationAssignments: [],
    };
  }

  const stationCityIds = Object.entries(state.stationsByCity || {})
    .filter(([, owner]) => owner === playerIndex)
    .map(([cityId]) => cityId);

  if (stationCityIds.length === 0) {
    const base = evalWithRoutes(baseRoutes);
    return {
      ...base,
      borrowedRouteIds: [],
      stationAssignments: [],
    };
  }

  const choicesPerStation = stationCityIds.map((cityId) => {
    const opts = [null];
    for (const r of map.routes) {
      if (state.bulletBuiltByRoute?.[r.id]) continue;
      const owner = state.claimedBy[r.id];
      if (owner === undefined || owner === null || owner === playerIndex) continue;
      if (r.from === cityId || r.to === cityId) {
        opts.push(r);
      }
    }
    return opts;
  });

  let bestEval = null;
  let bestBorrowed = [];
  let bestAssignments = [];
  const chosenRoutes = [];

  function backtrack(idx) {
    if (idx === stationCityIds.length) {
      const seenIds = new Set();
      const extra = [];
      for (const r of chosenRoutes) {
        if (r && !seenIds.has(r.id)) {
          seenIds.add(r.id);
          extra.push(r);
        }
      }
      const ev = evalWithRoutes(extra.length > 0 ? baseRoutes.concat(extra) : baseRoutes);
      const isBetter =
        !bestEval ||
        ev.net > bestEval.net ||
        (ev.net === bestEval.net && ev.completedTickets.length > bestEval.completedTickets.length) ||
        (ev.net === bestEval.net &&
          ev.completedTickets.length === bestEval.completedTickets.length &&
          extra.length < bestBorrowed.length);
      if (isBetter) {
        bestEval = ev;
        bestBorrowed = extra.map((r) => r.id);
        bestAssignments = stationCityIds.map((cityId, sIdx) => ({
          cityId,
          routeId: chosenRoutes[sIdx] ? chosenRoutes[sIdx].id : null,
        }));
      }
      return;
    }

    for (const opt of choicesPerStation[idx]) {
      chosenRoutes.push(opt);
      backtrack(idx + 1);
      chosenRoutes.pop();
    }
  }

  backtrack(0);
  return {
    ...bestEval,
    borrowedRouteIds: bestBorrowed,
    stationAssignments: bestAssignments,
  };
}

export function refreshPlayerTicketStatus(state, playerIndex) {
  const player = state.players[playerIndex];
  const prevSet = new Set(player.completedTicketIds || []);
  const evaluated = evaluatePlayerTickets(state, playerIndex);
  const nextCompleted = evaluated.completedTickets.map((t) => t.id);
  const newlyCompleted = evaluated.completedTickets.filter((t) => !prevSet.has(t.id));
  player.completedTicketIds = nextCompleted;
  return newlyCompleted;
}

export function keepInitialTickets(state, playerIndex, keptTicketIds) {
  if (state.phase !== 'initial_tickets') {
    return { ok: false, error: 'Not in starting ticket selection phase.' };
  }
  if (playerIndex !== state.currentPlayerIndex) {
    return { ok: false, error: 'Not this player’s turn to choose tickets.' };
  }

  const exp = getStateExpansion(state);
  const pendingIds = new Set(state.pendingTickets.map((t) => t.id));
  const uniqueKept = Array.from(new Set(keptTicketIds));
  const minKeep = Math.min(exp.initialMinKeep ?? 2, state.pendingTickets.length);
  if (uniqueKept.length < minKeep) {
    return { ok: false, error: `Keep at least ${minKeep} destination tickets.` };
  }
  for (const id of uniqueKept) {
    if (!pendingIds.has(id)) return { ok: false, error: 'Invalid ticket selection.' };
  }

  const player = state.players[playerIndex];
  const keptSet = new Set(uniqueKept);
  for (const t of state.pendingTickets) {
    if (keptSet.has(t.id)) {
      player.tickets.push(t);
    } else if (t.isLong || exp.unkeptInitialToBottom === false) {
      state.removedTickets.push(t);
    } else {
      state.ticketDeck.push(t);
    }
  }

  state.pendingTickets = [];
  logEvent(state, `${player.name} kept ${uniqueKept.length} starting tickets.`, playerIndex);

  if (playerIndex + 1 < state.players.length) {
    state.currentPlayerIndex = playerIndex + 1;
    dealInitialTicketsToCurrentPlayer(state);
  } else {
    state.phase = 'playing';
    state.currentPlayerIndex = 0;
    state.subPhase = 'turn_start';
    logEvent(state, `${state.players[0].name} goes first!`, 0);
  }
  return { ok: true, state };
}

export function canDrawSecondCard(state) {
  if (state.trainDeck.length > 0 || state.discardPile.length > 0) return true;
  return state.market.some((c) => c !== 'wild');
}

export function getLegalRouteIds(state, playerIndex = state.currentPlayerIndex) {
  const map = getStateMap(state);
  const player = state.players[playerIndex];
  if (!player) return [];
  const legal = [];
  for (const route of map.routes) {
    if (state.claimedBy[route.id] !== undefined) continue;
    if (isRouteClaimableAsBullet(state, route)) {
      // Uses shared Bullet pool (no personal trains needed)
    } else if (player.trains < route.length) {
      continue;
    }
    if (isDoubleRouteBlocked(route, map.routes, state.claimedBy, playerIndex, state.players.length)) {
      continue;
    }
    if (getClaimPaymentOptions(player.hand, route).length > 0) {
      legal.push(route.id);
    }
  }
  return legal;
}

export function getLegalStationCityIds(state, playerIndex = state.currentPlayerIndex) {
  const map = getStateMap(state);
  if (!map.stationsEnabled) return [];
  const player = state.players[playerIndex];
  if (!player || (player.stationsLeft || 0) <= 0) return [];
  if (getStationPaymentOptions(player.hand, player).length === 0) return [];
  const legal = [];
  for (const city of map.cities) {
    if (state.stationsByCity[city.id] === undefined) {
      legal.push(city.id);
    }
  }
  return legal;
}

export function hasAnyLegalMove(state) {
  if (state.phase !== 'playing') return false;
  if (state.subPhase === 'choosing_tickets') return state.pendingTickets.length > 0;
  if (state.subPhase === 'resolving_tunnel') return Boolean(state.pendingTunnel);
  if (state.subPhase === 'drawing_second') return canDrawSecondCard(state);
  if (state.trainDeck.length > 0 || state.discardPile.length > 0) return true;
  if (state.market.length > 0) return true;
  if (state.ticketDeck.length > 0) return true;
  if (getLegalStationCityIds(state, state.currentPlayerIndex).length > 0) return true;
  return getLegalRouteIds(state, state.currentPlayerIndex).length > 0;
}

export function drawFaceUpCard(state, marketIndex, rng = Math.random) {
  if (state.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase.' };
  if (state.subPhase === 'choosing_tickets') {
    return { ok: false, error: 'Finish choosing destination tickets first.' };
  }
  if (state.subPhase === 'resolving_tunnel') {
    return { ok: false, error: 'Finish resolving the tunnel first.' };
  }
  if (marketIndex < 0 || marketIndex >= state.market.length) {
    return { ok: false, error: 'Invalid market card slot.' };
  }

  const card = state.market[marketIndex];
  if (card === 'wild' && state.subPhase === 'drawing_second') {
    return { ok: false, error: 'Face-up Locomotives count as a full turn.' };
  }

  const player = state.players[state.currentPlayerIndex];
  player.hand.push(card);
  state.market.splice(marketIndex, 1);

  const replacement = pullFromDeck(state, rng);
  if (replacement) state.market.splice(marketIndex, 0, replacement);
  const { flushed: marketFlushed } = refillMarket(state, rng);

  state.lastAction = {
    type: 'draw_face_up',
    playerIndex: state.currentPlayerIndex,
    card,
    marketFlushed,
  };
  const label = card === 'wild' ? 'a Locomotive' : `a ${COLOR_META[card].label} card`;
  logEvent(state, `${player.name} drew ${label}.`, state.currentPlayerIndex);

  if (card === 'wild' || state.subPhase === 'drawing_second') {
    endTurn(state);
    return { ok: true, drawnCard: card, turnEnded: true, marketFlushed, state };
  }

  if (canDrawSecondCard(state)) {
    state.subPhase = 'drawing_second';
    return { ok: true, drawnCard: card, turnEnded: false, marketFlushed, state };
  }

  logEvent(state, 'No more drawable cards remain — turn ends.');
  endTurn(state);
  return { ok: true, drawnCard: card, turnEnded: true, marketFlushed, state };
}

export function drawDeckCard(state, rng = Math.random) {
  if (state.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase.' };
  if (state.subPhase === 'choosing_tickets') {
    return { ok: false, error: 'Finish choosing destination tickets first.' };
  }
  if (state.subPhase === 'resolving_tunnel') {
    return { ok: false, error: 'Finish resolving the tunnel first.' };
  }

  const card = pullFromDeck(state, rng);
  if (!card) return { ok: false, error: 'The draw deck is empty.' };

  const player = state.players[state.currentPlayerIndex];
  player.hand.push(card);
  state.lastAction = { type: 'draw_deck', playerIndex: state.currentPlayerIndex, card: 'hidden' };
  logEvent(state, `${player.name} drew from the deck.`, state.currentPlayerIndex);

  if (state.subPhase === 'drawing_second') {
    endTurn(state);
    return { ok: true, drawnCard: card, turnEnded: true, state };
  }
  if (canDrawSecondCard(state)) {
    state.subPhase = 'drawing_second';
    return { ok: true, drawnCard: card, turnEnded: false, state };
  }

  logEvent(state, 'No more drawable cards remain — turn ends.');
  endTurn(state);
  return { ok: true, drawnCard: card, turnEnded: true, state };
}

function getTunnelExtraOptions(hand, baseChosen, extraNeeded) {
  const remaining = hand.slice();
  for (const card of baseChosen.cards) {
    const idx = remaining.indexOf(card);
    if (idx !== -1) remaining.splice(idx, 1);
  }
  const counts = countHand(remaining);
  const remWild = counts.wild || 0;
  const options = [];

  if (baseChosen.baseColor === 'wild') {
    if (remWild >= extraNeeded) {
      options.push({
        baseColor: 'wild',
        colorCount: 0,
        wildCount: extraNeeded,
        cards: buildPaymentCards('wild', 0, extraNeeded),
      });
    }
    return options;
  }

  const remColor = counts[baseChosen.baseColor] || 0;
  const minColor = Math.max(0, extraNeeded - remWild);
  const maxColor = Math.min(remColor, extraNeeded);
  for (let colorCount = maxColor; colorCount >= minColor; colorCount -= 1) {
    const wildCount = extraNeeded - colorCount;
    options.push({
      baseColor: colorCount === 0 ? 'wild' : baseChosen.baseColor,
      colorCount,
      wildCount,
      cards: buildPaymentCards(baseChosen.baseColor, colorCount, wildCount),
    });
  }
  return options;
}

function finalizeClaimedRoute(state, map, playerIndex, route, cardsToDiscard, tunnelRevealed = null, rng = Math.random) {
  const player = state.players[playerIndex];
  for (const card of cardsToDiscard) {
    const idx = player.hand.indexOf(card);
    if (idx === -1) return { ok: false, error: 'Internal hand mismatch.' };
    player.hand.splice(idx, 1);
    state.discardPile.push(card);
  }
  if (state.market.length < MARKET_SIZE) refillMarket(state, rng);

  state.claimedBy[route.id] = playerIndex;
  const fromName = map.cityById[route.from]?.name || route.from;
  const toName = map.cityById[route.to]?.name || route.to;
  let pts = 0;
  let newlyCompleted = [];

  const builtAsBullet = isRouteClaimableAsBullet(state, route);
  if (builtAsBullet) {
    state.bulletBuiltByRoute[route.id] = true;
    state.bulletTrainsLeft = Math.max(0, (state.bulletTrainsLeft || 0) - route.length);
    player.bulletContribution = (player.bulletContribution || 0) + route.length;
    logEvent(
      state,
      `${player.name} built Bullet Track ${fromName}–${toName} (+${route.length} Bullet track, shared line!).`,
      playerIndex
    );
    for (let i = 0; i < state.players.length; i += 1) {
      const nc = refreshPlayerTicketStatus(state, i);
      if (i === playerIndex) newlyCompleted = nc;
    }
  } else {
    player.trains -= route.length;
    pts = ROUTE_POINTS[route.length] || 0;
    player.routePoints += pts;
    player.score = player.routePoints;
    newlyCompleted = refreshPlayerTicketStatus(state, playerIndex);
    if (map.stationsEnabled) {
      for (let i = 0; i < state.players.length; i += 1) {
        if (i !== playerIndex) refreshPlayerTicketStatus(state, i);
      }
    }
    const suffix = tunnelRevealed
      ? ' (tunnel)'
      : route.ferryLocos
        ? ' (ferry)'
        : route.isBullet
          ? ' (personal line)'
          : '';
    logEvent(state, `${player.name} claimed ${fromName}–${toName}${suffix} (+${pts} pts).`, playerIndex);
  }

  state.lastAction = {
    type: 'claim_route',
    playerIndex,
    routeId: route.id,
    points: pts,
    isBullet: builtAsBullet,
    tunnelRevealed,
    newlyCompleted: newlyCompleted.map((t) => t.id),
  };

  for (const t of newlyCompleted) {
    logEvent(
      state,
      `${player.name} connected ${map.cityById[t.from]?.name}–${map.cityById[t.to]?.name} (+${t.points} pts)!`,
      playerIndex
    );
  }

  endTurn(state);
  return { ok: true, points: pts, isBullet: builtAsBullet, newlyCompleted, tunnelRevealed, state };
}

export function claimRoute(state, routeId, paymentOption = null, rng = Math.random) {
  if (state.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase.' };
  if (state.subPhase !== 'turn_start') {
    return { ok: false, error: 'Finish your current action first.' };
  }

  const map = getStateMap(state);
  const route = map.routeById[routeId];
  if (!route) return { ok: false, error: 'Unknown route.' };
  if (state.claimedBy[routeId] !== undefined) {
    return { ok: false, error: 'That route is already claimed.' };
  }

  const playerIndex = state.currentPlayerIndex;
  const player = state.players[playerIndex];
  if (!isRouteClaimableAsBullet(state, route) && player.trains < route.length) {
    return { ok: false, error: `Need ${route.length} trains (you have ${player.trains}).` };
  }

  if (isDoubleRouteBlocked(route, map.routes, state.claimedBy, playerIndex, state.players.length)) {
    return { ok: false, error: 'This double route is locked.' };
  }

  const validOptions = getClaimPaymentOptions(player.hand, route);
  if (validOptions.length === 0) {
    return {
      ok: false,
      error: route.ferryLocos
        ? `Need ${route.length} cards total (including at least ${route.ferryLocos} Locomotive(s)).`
        : 'Not enough matching cards.',
    };
  }

  let chosen = validOptions[0];
  if (paymentOption) {
    const match = validOptions.find(
      (opt) =>
        opt.baseColor === paymentOption.baseColor &&
        opt.colorCount === paymentOption.colorCount &&
        opt.wildCount === paymentOption.wildCount
    );
    if (!match) return { ok: false, error: 'Invalid payment combination.' };
    chosen = match;
  }

  if (route.isTunnel) {
    const revealed = [];
    for (let i = 0; i < 3; i += 1) {
      const flipped = pullFromDeck(state, rng);
      if (!flipped) break;
      revealed.push(flipped);
    }
    if (revealed.length > 0) {
      state.discardPile.push(...revealed);
    }
    const extraNeeded =
      chosen.baseColor === 'wild'
        ? revealed.filter((c) => c === 'wild').length
        : revealed.filter((c) => c === chosen.baseColor || c === 'wild').length;

    if (extraNeeded === 0) {
      return finalizeClaimedRoute(state, map, playerIndex, route, chosen.cards, revealed, rng);
    }

    const extraPaymentOptions = getTunnelExtraOptions(player.hand, chosen, extraNeeded);
    state.subPhase = 'resolving_tunnel';
    state.pendingTunnel = {
      routeId,
      playerIndex,
      chosen,
      revealed,
      extraNeeded,
      extraPaymentOptions,
    };
    const fromName = map.cityById[route.from]?.name || route.from;
    const toName = map.cityById[route.to]?.name || route.to;
    logEvent(
      state,
      `${player.name} attempted tunnel ${fromName}–${toName}: flipped ${revealed.length} card(s), needs +${extraNeeded}.`,
      playerIndex
    );
    return { ok: true, pendingTunnel: state.pendingTunnel, tunnelRevealed: revealed, extraNeeded, state };
  }

  return finalizeClaimedRoute(state, map, playerIndex, route, chosen.cards, null, rng);
}

export function resolveTunnel(state, accept, extraPaymentOption = null, rng = Math.random) {
  if (state.phase !== 'playing' || state.subPhase !== 'resolving_tunnel' || !state.pendingTunnel) {
    return { ok: false, error: 'No tunnel claim to resolve.' };
  }
  const map = getStateMap(state);
  const pt = state.pendingTunnel;
  const route = map.routeById[pt.routeId];
  const player = state.players[pt.playerIndex];

  if (!accept || pt.extraPaymentOptions.length === 0) {
    state.pendingTunnel = null;
    if (state.market.length < MARKET_SIZE) refillMarket(state, rng);
    state.lastAction = {
      type: 'tunnel_abort',
      playerIndex: pt.playerIndex,
      routeId: pt.routeId,
      revealed: pt.revealed,
    };
    const fromName = map.cityById[route.from]?.name || route.from;
    const toName = map.cityById[route.to]?.name || route.to;
    logEvent(state, `${player.name} aborted tunnel ${fromName}–${toName} (kept all cards).`, pt.playerIndex);
    endTurn(state);
    return { ok: true, aborted: true, state };
  }

  let extraChosen = pt.extraPaymentOptions[0];
  if (extraPaymentOption) {
    const match = pt.extraPaymentOptions.find(
      (opt) =>
        opt.baseColor === extraPaymentOption.baseColor &&
        opt.colorCount === extraPaymentOption.colorCount &&
        opt.wildCount === extraPaymentOption.wildCount
    );
    if (!match) return { ok: false, error: 'Invalid extra tunnel payment.' };
    extraChosen = match;
  }

  const allCards = pt.chosen.cards.concat(extraChosen.cards);
  const revealed = pt.revealed;
  state.pendingTunnel = null;
  return finalizeClaimedRoute(state, map, pt.playerIndex, route, allCards, revealed, rng);
}

export function buildStation(state, cityId, paymentOption = null, rng = Math.random) {
  if (state.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase.' };
  if (state.subPhase !== 'turn_start') {
    return { ok: false, error: 'Build a station only at the start of your turn.' };
  }
  const map = getStateMap(state);
  if (!map.stationsEnabled) return { ok: false, error: 'Stations are not enabled on this map.' };
  const city = map.cityById[cityId];
  if (!city) return { ok: false, error: 'Unknown city.' };
  if (state.stationsByCity[cityId] !== undefined) {
    return { ok: false, error: 'A station already stands in that city.' };
  }

  const playerIndex = state.currentPlayerIndex;
  const player = state.players[playerIndex];
  if ((player.stationsLeft || 0) <= 0) {
    return { ok: false, error: 'No train stations remaining.' };
  }

  const validOptions = getStationPaymentOptions(player.hand, player);
  if (validOptions.length === 0) {
    const cost = getStationCost(player);
    return { ok: false, error: `Need ${cost} matching card(s) to build a station.` };
  }

  let chosen = validOptions[0];
  if (paymentOption) {
    const match = validOptions.find(
      (opt) =>
        opt.baseColor === paymentOption.baseColor &&
        opt.colorCount === paymentOption.colorCount &&
        opt.wildCount === paymentOption.wildCount
    );
    if (!match) return { ok: false, error: 'Invalid station payment.' };
    chosen = match;
  }

  for (const card of chosen.cards) {
    const idx = player.hand.indexOf(card);
    if (idx === -1) return { ok: false, error: 'Internal hand mismatch.' };
    player.hand.splice(idx, 1);
    state.discardPile.push(card);
  }
  if (state.market.length < MARKET_SIZE) refillMarket(state, rng);

  state.stationsByCity[cityId] = playerIndex;
  player.stationsLeft -= 1;
  const newlyCompleted = refreshPlayerTicketStatus(state, playerIndex);
  state.lastAction = {
    type: 'build_station',
    playerIndex,
    cityId,
    cost: chosen.cards.length,
  };
  logEvent(state, `${player.name} built a Station in ${city.name}.`, playerIndex);
  endTurn(state);
  return { ok: true, cityId, newlyCompleted, state };
}

export function drawTickets(state) {
  if (state.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase.' };
  if (state.subPhase !== 'turn_start') {
    return { ok: false, error: 'Draw tickets only at the start of your turn.' };
  }
  if (state.ticketDeck.length === 0) {
    return { ok: false, error: 'No destination tickets remain.' };
  }

  const exp = getStateExpansion(state);
  state.pendingTickets = [];
  const drawCount = Math.min(exp.drawCount ?? 3, state.ticketDeck.length);
  for (let i = 0; i < drawCount; i += 1) {
    state.pendingTickets.push(state.ticketDeck.shift());
  }
  state.subPhase = 'choosing_tickets';
  logEvent(state, `${state.players[state.currentPlayerIndex].name} drew ${drawCount} tickets.`, state.currentPlayerIndex);
  return { ok: true, tickets: state.pendingTickets, state };
}

export function keepDrawnTickets(state, keptTicketIds) {
  if (state.phase !== 'playing' || state.subPhase !== 'choosing_tickets') {
    return { ok: false, error: 'Not currently choosing drawn tickets.' };
  }

  const exp = getStateExpansion(state);
  const pendingIds = new Set(state.pendingTickets.map((t) => t.id));
  const uniqueKept = Array.from(new Set(keptTicketIds));
  const minKeep = Math.min(exp.drawMinKeep ?? 1, state.pendingTickets.length);
  if (uniqueKept.length < minKeep) {
    return { ok: false, error: `Keep at least ${minKeep} destination ticket(s).` };
  }
  for (const id of uniqueKept) {
    if (!pendingIds.has(id)) return { ok: false, error: 'Invalid ticket selection.' };
  }

  const playerIndex = state.currentPlayerIndex;
  const player = state.players[playerIndex];
  const keptSet = new Set(uniqueKept);
  for (const t of state.pendingTickets) {
    if (keptSet.has(t.id)) player.tickets.push(t);
    else state.ticketDeck.push(t);
  }

  state.pendingTickets = [];
  const newlyCompleted = refreshPlayerTicketStatus(state, playerIndex);
  state.lastAction = { type: 'draw_tickets', playerIndex, keptCount: uniqueKept.length };
  logEvent(state, `${player.name} kept ${uniqueKept.length} new ticket(s).`, playerIndex);

  endTurn(state);
  return { ok: true, newlyCompleted, state };
}

export function passTurn(state) {
  if (state.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase.' };
  if (hasAnyLegalMove(state)) return { ok: false, error: 'Cannot pass while legal moves remain.' };
  const player = state.players[state.currentPlayerIndex];
  logEvent(state, `${player.name} had no legal moves and passed.`, state.currentPlayerIndex);
  state.lastAction = { type: 'pass', playerIndex: state.currentPlayerIndex };
  endTurn(state);
  return { ok: true, state };
}

function hasClaimableBulletRoute(state, map) {
  return map.routes.some(
    (r) => state.claimedBy[r.id] === undefined && isRouteClaimableAsBullet(state, r)
  );
}

function endTurn(state) {
  const map = getStateMap(state);
  const current = state.players[state.currentPlayerIndex];
  if (!state.finalRound) {
    if (map.bulletEnabled) {
      const lowPlayer = state.players.find((p) => p.trains <= FINAL_ROUND_TRIGGER_TRAINS);
      const bulletLow =
        (state.bulletTrainsLeft || 0) <= FINAL_ROUND_TRIGGER_TRAINS ||
        !hasClaimableBulletRoute(state, map);
      if (lowPlayer && bulletLow) {
        state.finalRound = true;
        state.finalRoundTriggerPlayer = state.currentPlayerIndex;
        state.finalTurnsRemaining = state.players.length;
        logEvent(
          state,
          `FINAL ROUND! ${lowPlayer.name} has ${lowPlayer.trains} train(s) left and ${state.bulletTrainsLeft || 0} Bullet car(s) remain.`,
          state.currentPlayerIndex
        );
      }
    } else if (current.trains <= FINAL_ROUND_TRIGGER_TRAINS) {
      state.finalRound = true;
      state.finalRoundTriggerPlayer = state.currentPlayerIndex;
      state.finalTurnsRemaining = state.players.length;
      logEvent(
        state,
        `FINAL ROUND! ${current.name} has ${current.trains} train(s) left.`,
        state.currentPlayerIndex
      );
    }
  } else {
    state.finalTurnsRemaining -= 1;
    if (state.finalTurnsRemaining <= 0) {
      finalizeGame(state);
      return;
    }
  }
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.subPhase = 'turn_start';
  state.turnNumber += 1;
}

function computeBulletBonuses(players) {
  const count = players.length;
  const table = BULLET_BONUS_TABLES[count] || BULLET_BONUS_TABLES[5];
  const entries = players
    .map((p, idx) => ({ idx, contrib: p.bulletContribution || 0 }))
    .sort((a, b) => b.contrib - a.contrib);

  const bonuses = new Array(count).fill(BULLET_ZERO_PENALTY);
  const ranks = new Array(count).fill(count);
  let i = 0;
  while (i < entries.length) {
    const val = entries[i].contrib;
    let j = i;
    while (j < entries.length && entries[j].contrib === val) j += 1;
    const rank = i + 1;
    for (let k = i; k < j; k += 1) {
      const pIdx = entries[k].idx;
      if (val <= 0) {
        ranks[pIdx] = null;
        bonuses[pIdx] = BULLET_ZERO_PENALTY;
      } else {
        ranks[pIdx] = rank;
        bonuses[pIdx] = table[Math.min(rank - 1, table.length - 1)];
      }
    }
    i = j;
  }
  return { bonuses, ranks };
}

export function finalizeGame(state) {
  state.phase = 'game_over';
  state.subPhase = 'turn_start';
  state.pendingTickets = [];
  state.pendingTunnel = null;

  const map = getStateMap(state);
  const exp = getStateExpansion(state);
  const bonusCfg = exp.bonuses || {};

  const pathResults = state.players.map((_, idx) =>
    computeLongestContinuousPath(getPlayerRoutes(state, idx))
  );
  const maxPathLength = Math.max(0, ...pathResults.map((p) => p.length));

  const ticketEvals = state.players.map((_, idx) => evaluatePlayerTickets(state, idx));
  const maxCompletedTickets = Math.max(0, ...ticketEvals.map((e) => e.completedTickets.length));

  const bulletResults = bonusCfg.bulletRanking ? computeBulletBonuses(state.players) : null;

  const standings = state.players.map((player, idx) => {
    const ev = ticketEvals[idx];
    const longestPath = pathResults[idx];

    const hasLongestPath =
      Boolean(bonusCfg.longestPath) && maxPathLength > 0 && longestPath.length === maxPathLength;
    const longestPathBonus = hasLongestPath ? bonusCfg.longestPath : 0;

    const hasMostTickets =
      Boolean(bonusCfg.mostTickets) &&
      maxCompletedTickets > 0 &&
      ev.completedTickets.length === maxCompletedTickets;
    const mostTicketsBonus = hasMostTickets ? bonusCfg.mostTickets : 0;

    const stationsLeft = map.stationsEnabled ? (player.stationsLeft || 0) : 0;
    const unusedStationBonus = map.stationsEnabled
      ? stationsLeft * (map.stationUnusedPoints ?? STATION_UNUSED_POINTS)
      : 0;

    const bulletContribution = player.bulletContribution || 0;
    const bulletBonus = bulletResults ? bulletResults.bonuses[idx] : 0;
    const bulletRank = bulletResults ? bulletResults.ranks[idx] : null;

    const totalScore =
      player.routePoints +
      ev.completedPoints -
      ev.failedPoints +
      longestPathBonus +
      mostTicketsBonus +
      unusedStationBonus +
      bulletBonus;

    player.completedTicketIds = ev.completedTickets.map((t) => t.id);
    player.score = totalScore;

    return {
      playerIndex: idx,
      name: player.name,
      colorHex: player.colorHex,
      colorLight: player.colorLight,
      type: player.type,
      trainsLeft: player.trains,
      routePoints: player.routePoints,
      completedTickets: ev.completedTickets,
      completedPoints: ev.completedPoints,
      failedTickets: ev.failedTickets,
      failedPoints: ev.failedPoints,
      borrowedRouteIds: ev.borrowedRouteIds,
      stationAssignments: ev.stationAssignments,
      stationsLeft,
      unusedStationBonus,
      longestPathLength: longestPath.length,
      longestPathRouteIds: longestPath.routeIds,
      hasLongestPath,
      longestPathBonus,
      hasMostTickets,
      mostTicketsBonus,
      bulletContribution,
      bulletBonus,
      bulletRank,
      totalScore,
    };
  });

  standings.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.completedTickets.length !== a.completedTickets.length) {
      return b.completedTickets.length - a.completedTickets.length;
    }
    if (map.stationsEnabled && b.stationsLeft !== a.stationsLeft) {
      return b.stationsLeft - a.stationsLeft;
    }
    if (bonusCfg.longestPath && Number(b.hasLongestPath) !== Number(a.hasLongestPath)) {
      return Number(b.hasLongestPath) - Number(a.hasLongestPath);
    }
    if (map.bulletEnabled && b.bulletContribution !== a.bulletContribution) {
      return b.bulletContribution - a.bulletContribution;
    }
    return 0;
  });

  const winner = standings[0];
  state.results = {
    maxPathLength,
    maxCompletedTickets,
    standings,
    winnerIndices: standings
      .filter(
        (s) =>
          s.totalScore === winner.totalScore &&
          s.completedTickets.length === winner.completedTickets.length &&
          (!map.stationsEnabled || s.stationsLeft === winner.stationsLeft) &&
          (!bonusCfg.longestPath || s.hasLongestPath === winner.hasLongestPath) &&
          (!map.bulletEnabled || s.bulletContribution === winner.bulletContribution)
      )
      .map((s) => s.playerIndex),
  };
  const winnerNames = standings
    .filter((s) => state.results.winnerIndices.includes(s.playerIndex))
    .map((s) => s.name);
  if (winnerNames.length > 1) {
    logEvent(state, `Game over! Tie: ${winnerNames.join(' & ')} with ${winner.totalScore} pts.`, null);
  } else {
    logEvent(state, `Game over! ${winner.name} wins with ${winner.totalScore} pts.`, winner.playerIndex);
  }
  return state.results;
}

export function serializeState(state) {
  return JSON.stringify(state);
}

export function deserializeState(json) {
  const parsed = JSON.parse(json);
  if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.players)) {
    throw new Error('Invalid saved game state.');
  }
  const map = getMap(parsed.mapId);
  if (!map || map.id !== parsed.mapId) {
    throw new Error('Unknown saved map.');
  }
  const exp = getExpansion(map.id, parsed.expansionId);
  if (!exp || exp.id !== parsed.expansionId) {
    throw new Error('Unknown saved expansion.');
  }
  if (!parsed.claimedBy || typeof parsed.claimedBy !== 'object') {
    parsed.claimedBy = {};
  }
  if (!parsed.bulletBuiltByRoute || typeof parsed.bulletBuiltByRoute !== 'object') {
    parsed.bulletBuiltByRoute = {};
  }
  if (!parsed.stationsByCity || typeof parsed.stationsByCity !== 'object') {
    parsed.stationsByCity = {};
  }
  for (const key of [
    'removedTickets',
    'longTicketDeck',
    'pendingTickets',
    'ticketDeck',
    'trainDeck',
    'discardPile',
    'market',
    'log',
  ]) {
    if (!Array.isArray(parsed[key])) parsed[key] = [];
  }
  parsed.bulletTrainsLeft = Number.isFinite(parsed.bulletTrainsLeft) ? parsed.bulletTrainsLeft : 0;

  for (const p of parsed.players) {
    if (!Array.isArray(p.hand)) p.hand = [];
    if (!Array.isArray(p.tickets)) p.tickets = [];
    if (!Array.isArray(p.completedTicketIds)) p.completedTicketIds = [];
    p.stationsLeft = Number.isFinite(p.stationsLeft) ? p.stationsLeft : 0;
    p.bulletContribution = Number.isFinite(p.bulletContribution) ? p.bulletContribution : 0;
  }

  if (parsed.subPhase === 'resolving_tunnel') {
    const pt = parsed.pendingTunnel;
    const validTunnel =
      pt &&
      typeof pt === 'object' &&
      Boolean(map.routeById[pt.routeId]) &&
      Boolean(pt.chosen && Array.isArray(pt.chosen.cards)) &&
      Array.isArray(pt.revealed) &&
      Array.isArray(pt.extraPaymentOptions);
    if (!validTunnel) {
      parsed.subPhase = 'turn_start';
      parsed.pendingTunnel = null;
    }
  }
  return parsed;
}

export { CITIES, ROUTES, ROUTE_BY_ID, CITY_BY_ID };
