/**
 * Iron Rails — Core Game Rules, Graph Algorithms & State Machine (pure ESM, no DOM)
 *
 * Exports:
 * - Rules/constants: TRAIN_COLORS, COLOR_META, PLAYER_COLORS, ROUTE_POINTS,
 *   STARTING_TRAINS, LONGEST_PATH_BONUS, FINAL_ROUND_TRIGGER_TRAINS, MARKET_SIZE
 * - Deck & payment helpers: createTrainDeck, shuffle, countHand, getClaimPaymentOptions
 * - Graph algorithms: isDoubleRouteBlocked, isTicketCompleted (BFS), computeLongestContinuousPath (DFS)
 * - State machine: createGame, keepInitialTickets, drawFaceUpCard, drawDeckCard,
 *   claimRoute, drawTickets, keepDrawnTickets, passTurn, refillMarket, finalizeGame
 * - Queries/serialization: getPlayerRoutes, getLegalRouteIds, canDrawSecondCard,
 *   hasAnyLegalMove, serializeState, deserializeState
 */

import { CITIES, ROUTES, ROUTE_BY_ID, DESTINATION_TICKETS, CITY_BY_ID } from './mapData.js';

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

export const ROUTE_POINTS = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10, 6: 15 };
export const STARTING_TRAINS = 45;
export const LONGEST_PATH_BONUS = 10;
export const FINAL_ROUND_TRIGGER_TRAINS = 2;
export const CARDS_PER_COLOR = 12;
export const WILD_CARD_COUNT = 14;
export const MARKET_SIZE = 5;

const MAX_WIPE_ITERATIONS = 10;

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
 * Each option: { baseColor, colorCount, wildCount, cards }
 * Sorted by fewest wilds used first, then by most plentiful hand color.
 */
export function getClaimPaymentOptions(hand, route) {
  const counts = countHand(hand);
  const len = route.length;
  const wildAvail = counts.wild || 0;
  const options = [];
  const seen = new Set();

  const candidateColors = route.color === 'gray' ? TRAIN_COLORS : [route.color];

  for (const color of candidateColors) {
    const avail = counts[color] || 0;
    const minColor = Math.max(0, len - wildAvail);
    const maxColor = Math.min(avail, len);
    for (let colorCount = maxColor; colorCount >= minColor; colorCount -= 1) {
      const wildCount = len - colorCount;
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

  if (wildAvail >= len) {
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
  if (route.color !== 'gray') {
    const colorAvail = counts[route.color] || 0;
    return {
      color: route.color,
      colorAvail,
      wildAvail,
      total: colorAvail + wildAvail,
      needed: route.length,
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
  };
}

/**
 * Double-route locking rules:
 * - 2–3 players: claiming one track blocks the sibling track for everyone.
 * - 4 players: same player cannot claim both parallel tracks.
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
    logEvent(state, '3+ Locomotives appeared! Face-up market flushed and replaced.');
  }
  return { flushed };
}

export function createGame(config, rng = Math.random) {
  const playerConfigs = config?.players || [];
  if (playerConfigs.length < 2 || playerConfigs.length > 4) {
    throw new Error('Iron Rails requires between 2 and 4 players.');
  }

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
      trains: STARTING_TRAINS,
      hand: [],
      tickets: [],
      completedTicketIds: [],
      routePoints: 0,
      score: 0,
    };
  });

  const trainDeck = shuffle(createTrainDeck(), rng);
  const ticketDeck = shuffle(DESTINATION_TICKETS.map((t) => ({ ...t })), rng);

  const state = {
    version: 1,
    phase: 'initial_tickets', // 'initial_tickets' | 'playing' | 'game_over'
    subPhase: 'choosing_tickets', // 'turn_start' | 'drawing_second' | 'choosing_tickets'
    turnNumber: 1,
    currentPlayerIndex: 0,
    players,
    trainDeck,
    discardPile: [],
    market: [],
    ticketDeck,
    claimedBy: {},
    pendingTickets: [],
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
  logEvent(state, `Match started with ${players.length} players.`);
  return state;
}

function dealInitialTicketsToCurrentPlayer(state) {
  state.pendingTickets = [];
  for (let i = 0; i < 3; i += 1) {
    if (state.ticketDeck.length > 0) state.pendingTickets.push(state.ticketDeck.shift());
  }
  state.subPhase = 'choosing_tickets';
}

export function getPlayerRoutes(state, playerIndex) {
  const result = [];
  for (const route of ROUTES) {
    if (state.claimedBy[route.id] === playerIndex) result.push(route);
  }
  return result;
}

export function refreshPlayerTicketStatus(state, playerIndex) {
  const player = state.players[playerIndex];
  const playerRoutes = getPlayerRoutes(state, playerIndex);
  const prevSet = new Set(player.completedTicketIds || []);
  const nextCompleted = [];
  const newlyCompleted = [];

  for (const t of player.tickets) {
    if (isTicketCompleted(t, playerRoutes)) {
      nextCompleted.push(t.id);
      if (!prevSet.has(t.id)) newlyCompleted.push(t);
    }
  }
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

  const pendingIds = new Set(state.pendingTickets.map((t) => t.id));
  const uniqueKept = Array.from(new Set(keptTicketIds));
  const minKeep = Math.min(2, state.pendingTickets.length);
  if (uniqueKept.length < minKeep) {
    return { ok: false, error: `Keep at least ${minKeep} destination tickets.` };
  }
  for (const id of uniqueKept) {
    if (!pendingIds.has(id)) return { ok: false, error: 'Invalid ticket selection.' };
  }

  const player = state.players[playerIndex];
  const keptSet = new Set(uniqueKept);
  for (const t of state.pendingTickets) {
    if (keptSet.has(t.id)) player.tickets.push(t);
    else state.ticketDeck.push(t);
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
  const player = state.players[playerIndex];
  if (!player) return [];
  const legal = [];
  for (const route of ROUTES) {
    if (state.claimedBy[route.id] !== undefined) continue;
    if (player.trains < route.length) continue;
    if (isDoubleRouteBlocked(route, ROUTES, state.claimedBy, playerIndex, state.players.length)) {
      continue;
    }
    if (getClaimPaymentOptions(player.hand, route).length > 0) {
      legal.push(route.id);
    }
  }
  return legal;
}

export function hasAnyLegalMove(state) {
  if (state.phase !== 'playing') return false;
  if (state.subPhase === 'choosing_tickets') return state.pendingTickets.length > 0;
  if (state.subPhase === 'drawing_second') return canDrawSecondCard(state);
  if (state.trainDeck.length > 0 || state.discardPile.length > 0) return true;
  if (state.market.length > 0) return true;
  if (state.ticketDeck.length > 0) return true;
  return getLegalRouteIds(state, state.currentPlayerIndex).length > 0;
}

export function drawFaceUpCard(state, marketIndex, rng = Math.random) {
  if (state.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase.' };
  if (state.subPhase === 'choosing_tickets') {
    return { ok: false, error: 'Finish choosing destination tickets first.' };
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

export function claimRoute(state, routeId, paymentOption = null) {
  if (state.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase.' };
  if (state.subPhase !== 'turn_start') {
    return { ok: false, error: 'Finish drawing your second card first.' };
  }

  const route = ROUTE_BY_ID[routeId];
  if (!route) return { ok: false, error: 'Unknown route.' };
  if (state.claimedBy[routeId] !== undefined) {
    return { ok: false, error: 'That route is already claimed.' };
  }

  const playerIndex = state.currentPlayerIndex;
  const player = state.players[playerIndex];
  if (player.trains < route.length) {
    return { ok: false, error: `Need ${route.length} trains (you have ${player.trains}).` };
  }
  if (isDoubleRouteBlocked(route, ROUTES, state.claimedBy, playerIndex, state.players.length)) {
    return { ok: false, error: 'This double route is locked.' };
  }

  const validOptions = getClaimPaymentOptions(player.hand, route);
  if (validOptions.length === 0) {
    return { ok: false, error: 'Not enough matching cards.' };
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

  for (const card of chosen.cards) {
    const idx = player.hand.indexOf(card);
    if (idx === -1) return { ok: false, error: 'Internal hand mismatch.' };
    player.hand.splice(idx, 1);
    state.discardPile.push(card);
  }

  state.claimedBy[routeId] = playerIndex;
  player.trains -= route.length;
  const pts = ROUTE_POINTS[route.length] || 0;
  player.routePoints += pts;
  player.score = player.routePoints;

  const newlyCompleted = refreshPlayerTicketStatus(state, playerIndex);
  const fromName = CITY_BY_ID[route.from]?.name || route.from;
  const toName = CITY_BY_ID[route.to]?.name || route.to;

  state.lastAction = {
    type: 'claim_route',
    playerIndex,
    routeId,
    points: pts,
    newlyCompleted: newlyCompleted.map((t) => t.id),
  };
  logEvent(state, `${player.name} claimed ${fromName}–${toName} (+${pts} pts).`, playerIndex);
  for (const t of newlyCompleted) {
    logEvent(
      state,
      `${player.name} connected ${CITY_BY_ID[t.from]?.name}–${CITY_BY_ID[t.to]?.name} (+${t.points} pts)!`,
      playerIndex
    );
  }

  endTurn(state);
  return { ok: true, points: pts, newlyCompleted, state };
}

export function drawTickets(state) {
  if (state.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase.' };
  if (state.subPhase !== 'turn_start') {
    return { ok: false, error: 'Draw tickets only at the start of your turn.' };
  }
  if (state.ticketDeck.length === 0) {
    return { ok: false, error: 'No destination tickets remain.' };
  }

  state.pendingTickets = [];
  const drawCount = Math.min(3, state.ticketDeck.length);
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

  const pendingIds = new Set(state.pendingTickets.map((t) => t.id));
  const uniqueKept = Array.from(new Set(keptTicketIds));
  if (uniqueKept.length < 1) return { ok: false, error: 'Keep at least 1 destination ticket.' };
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

function endTurn(state) {
  const current = state.players[state.currentPlayerIndex];
  if (!state.finalRound && current.trains <= FINAL_ROUND_TRIGGER_TRAINS) {
    state.finalRound = true;
    state.finalRoundTriggerPlayer = state.currentPlayerIndex;
    state.finalTurnsRemaining = state.players.length;
    logEvent(
      state,
      `FINAL ROUND! ${current.name} has ${current.trains} train(s) left.`,
      state.currentPlayerIndex
    );
  } else if (state.finalRound) {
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

export function finalizeGame(state) {
  state.phase = 'game_over';
  state.subPhase = 'turn_start';
  state.pendingTickets = [];

  const pathResults = state.players.map((_, idx) =>
    computeLongestContinuousPath(getPlayerRoutes(state, idx))
  );
  const maxPathLength = Math.max(0, ...pathResults.map((p) => p.length));

  const standings = state.players.map((player, idx) => {
    const routes = getPlayerRoutes(state, idx);
    const completedTickets = [];
    const failedTickets = [];
    let completedPoints = 0;
    let failedPoints = 0;

    for (const t of player.tickets) {
      if (isTicketCompleted(t, routes)) {
        completedTickets.push(t);
        completedPoints += t.points;
      } else {
        failedTickets.push(t);
        failedPoints += t.points;
      }
    }

    const longestPath = pathResults[idx];
    const hasLongestPath = maxPathLength > 0 && longestPath.length === maxPathLength;
    const longestPathBonus = hasLongestPath ? LONGEST_PATH_BONUS : 0;
    const totalScore = player.routePoints + completedPoints - failedPoints + longestPathBonus;

    player.completedTicketIds = completedTickets.map((t) => t.id);
    player.score = totalScore;

    return {
      playerIndex: idx,
      name: player.name,
      colorHex: player.colorHex,
      colorLight: player.colorLight,
      type: player.type,
      trainsLeft: player.trains,
      routePoints: player.routePoints,
      completedTickets,
      completedPoints,
      failedTickets,
      failedPoints,
      longestPathLength: longestPath.length,
      longestPathRouteIds: longestPath.routeIds,
      hasLongestPath,
      longestPathBonus,
      totalScore,
    };
  });

  standings.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.completedTickets.length !== a.completedTickets.length) {
      return b.completedTickets.length - a.completedTickets.length;
    }
    return b.longestPathLength - a.longestPathLength;
  });

  const winner = standings[0];
  state.results = {
    maxPathLength,
    standings,
    winnerIndices: standings
      .filter(
        (s) =>
          s.totalScore === winner.totalScore &&
          s.completedTickets.length === winner.completedTickets.length &&
          s.longestPathLength === winner.longestPathLength
      )
      .map((s) => s.playerIndex),
  };
  logEvent(state, `Game over! ${winner.name} wins with ${winner.totalScore} pts.`, winner.playerIndex);
  return state.results;
}

export function serializeState(state) {
  return JSON.stringify(state);
}

export function deserializeState(json) {
  const parsed = JSON.parse(json);
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.players)) {
    throw new Error('Invalid saved game state.');
  }
  return parsed;
}

export { CITIES, ROUTES, ROUTE_BY_ID, CITY_BY_ID };
