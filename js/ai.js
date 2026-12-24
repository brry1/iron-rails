/**
 * Iron Rails — AI Opponent Module (pure ESM, no DOM)
 * Uses Dijkstra shortest-path heuristics to prioritize secret destination tickets,
 * draw matching colors from the face-up market, and claim high-value routes if blocked.
 */

import { ROUTES, ROUTE_BY_ID } from './mapData.js';
import {
  countHand,
  getClaimPaymentOptions,
  isDoubleRouteBlocked,
  isTicketCompleted,
  getLegalRouteIds,
  getPlayerRoutes,
} from './gameEngine.js';

export function findShortestTicketPath(state, playerIndex, fromCity, toCity) {
  const adj = new Map();
  const playerCount = state.players.length;

  for (const r of ROUTES) {
    const owner = state.claimedBy[r.id];
    let cost;
    if (owner === playerIndex) {
      cost = 0;
    } else if (owner === undefined) {
      if (isDoubleRouteBlocked(r, ROUTES, state.claimedBy, playerIndex, playerCount)) continue;
      cost = r.length;
    } else {
      continue;
    }

    if (!adj.has(r.from)) adj.set(r.from, []);
    if (!adj.has(r.to)) adj.set(r.to, []);
    adj.get(r.from).push({ to: r.to, cost, routeId: r.id });
    adj.get(r.to).push({ to: r.from, cost, routeId: r.id });
  }

  const dist = new Map([[fromCity, 0]]);
  const prev = new Map();
  const visited = new Set();

  while (true) {
    let bestNode = null;
    let bestDist = Infinity;
    for (const [node, d] of dist.entries()) {
      if (!visited.has(node) && d < bestDist) {
        bestDist = d;
        bestNode = node;
      }
    }
    if (bestNode === null || bestNode === toCity) break;
    visited.add(bestNode);

    const neighbors = adj.get(bestNode);
    if (!neighbors) continue;
    for (const e of neighbors) {
      const nd = bestDist + e.cost;
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, { from: bestNode, routeId: e.routeId });
      }
    }
  }

  if (!dist.has(toCity)) return null;

  const routeIds = [];
  let cur = toCity;
  while (cur !== fromCity) {
    const step = prev.get(cur);
    if (!step) break;
    routeIds.push(step.routeId);
    cur = step.from;
  }
  return { cost: dist.get(toCity), routeIds };
}

export function chooseAiTickets(state, playerIndex, pendingTickets, minKeep, rng = Math.random) {
  const player = state.players[playerIndex];
  const difficulty = player.difficulty || 'standard';
  const playerRoutes = getPlayerRoutes(state, playerIndex);

  if (difficulty === 'easy') {
    const sorted = pendingTickets.slice().sort((a, b) => a.points - b.points);
    return sorted.slice(0, minKeep).map((t) => t.id);
  }

  const scored = pendingTickets.map((ticket) => {
    if (isTicketCompleted(ticket, playerRoutes)) {
      return { ticket, score: 1000 + ticket.points, cost: 0 };
    }
    const path = findShortestTicketPath(state, playerIndex, ticket.from, ticket.to);
    if (!path) return { ticket, score: -999, cost: Infinity };
    const trainsMargin = player.trains - path.cost;
    const ratio = ticket.points / Math.max(1, path.cost);
    let score = ratio * 12 + (trainsMargin >= 4 ? 10 : trainsMargin * 2 - 6);
    if (path.cost > player.trains) score -= 50;
    const touchesExisting = playerRoutes.some(
      (r) => r.from === ticket.from || r.to === ticket.from || r.from === ticket.to || r.to === ticket.to
    );
    if (touchesExisting) score += 8;
    return { ticket, score, cost: path.cost };
  });

  scored.sort((a, b) => b.score - a.score);
  const kept = scored.slice(0, minKeep);
  const hubCities = new Set();
  for (const k of kept) {
    hubCities.add(k.ticket.from);
    hubCities.add(k.ticket.to);
  }

  for (let i = minKeep; i < scored.length; i += 1) {
    const cand = scored[i];
    const threshold = difficulty === 'hard' ? 14 : 18;
    const sharesHub = hubCities.has(cand.ticket.from) || hubCities.has(cand.ticket.to);
    if (
      player.trains >= 20 &&
      cand.cost <= player.trains - 8 &&
      (cand.score >= threshold || (sharesHub && cand.score >= 10 && rng() < 0.7))
    ) {
      kept.push(cand);
      hubCities.add(cand.ticket.from);
      hubCities.add(cand.ticket.to);
    }
  }
  return kept.map((k) => k.ticket.id);
}

export function chooseAiAction(state, rng = Math.random) {
  const playerIndex = state.currentPlayerIndex;
  const player = state.players[playerIndex];
  const difficulty = player.difficulty || 'standard';
  const handCounts = countHand(player.hand);

  if (state.subPhase === 'drawing_second') {
    const needed = computeNeededColors(state, playerIndex);
    const pick = pickBestMarketIndex(state.market, needed, handCounts, false, difficulty, rng);
    if (pick !== null) return { type: 'draw_face_up', marketIndex: pick };
    if (state.trainDeck.length > 0 || state.discardPile.length > 0) return { type: 'draw_deck' };
    const anyNonWild = state.market.findIndex((c) => c !== 'wild');
    if (anyNonWild !== -1) return { type: 'draw_face_up', marketIndex: anyNonWild };
    return { type: 'pass' };
  }

  const playerRoutes = getPlayerRoutes(state, playerIndex);
  const incompleteTickets = player.tickets.filter((t) => !isTicketCompleted(t, playerRoutes));
  const targetRouteScore = new Map();
  const neededColors = computeNeededColors(state, playerIndex, incompleteTickets, targetRouteScore);

  const legalRouteIds = getLegalRouteIds(state, playerIndex);
  const claimCandidates = [];
  for (const routeId of legalRouteIds) {
    const route = ROUTE_BY_ID[routeId];
    const options = getClaimPaymentOptions(player.hand, route);
    if (options.length === 0) continue;
    const bestOpt = options[0];

    const ticketPriority = targetRouteScore.get(routeId) || 0;
    let score = route.length * 2.2;
    if (ticketPriority > 0) {
      score += 40 + ticketPriority * (difficulty === 'hard' ? 1.5 : 1.0);
    }
    score -= bestOpt.wildCount * (route.length >= 4 ? 1.2 : 3.5);
    if (player.trains <= 10 || incompleteTickets.length === 0 || state.finalRound) {
      score += route.length * 3.5;
    }
    if (difficulty === 'hard') {
      if (route.length >= 5) score += 8;
      if (ticketPriority > 0 && !route.doubleGroup) score += 10;
      if (player.trains <= 6 && route.length === player.trains) score += 12;
    }
    if (difficulty === 'easy') {
      score += (rng() - 0.3) * 18;
      if (ticketPriority > 0) score -= 12;
    }
    claimCandidates.push({ routeId, route, paymentOption: bestOpt, score, ticketPriority });
  }

  claimCandidates.sort((a, b) => b.score - a.score);

  if (claimCandidates.length > 0) {
    const top = claimCandidates[0];
    const isUrgent =
      top.ticketPriority > 0 ||
      state.finalRound ||
      player.trains <= 12 ||
      top.route.length >= 4 ||
      player.hand.length >= 10;
    if (isUrgent) {
      return { type: 'claim_route', routeId: top.routeId, paymentOption: top.paymentOption };
    }
    if (difficulty === 'easy' && rng() < 0.45) {
      return { type: 'claim_route', routeId: top.routeId, paymentOption: top.paymentOption };
    }
    if (incompleteTickets.length === 0 && top.route.length >= 3) {
      return { type: 'claim_route', routeId: top.routeId, paymentOption: top.paymentOption };
    }
  }

  const minTrainsForTickets = difficulty === 'hard' ? 14 : 16;
  if (
    difficulty !== 'easy' &&
    incompleteTickets.length === 0 &&
    !state.finalRound &&
    player.trains >= minTrainsForTickets &&
    state.ticketDeck.length >= 1 &&
    player.tickets.length < 7
  ) {
    return { type: 'draw_tickets' };
  }

  const marketPick = pickBestMarketIndex(state.market, neededColors, handCounts, true, difficulty, rng);
  if (marketPick !== null) return { type: 'draw_face_up', marketIndex: marketPick };
  if (state.trainDeck.length > 0 || state.discardPile.length > 0) return { type: 'draw_deck' };
  if (state.market.length > 0) return { type: 'draw_face_up', marketIndex: 0 };
  if (claimCandidates.length > 0) {
    return {
      type: 'claim_route',
      routeId: claimCandidates[0].routeId,
      paymentOption: claimCandidates[0].paymentOption,
    };
  }
  if (state.ticketDeck.length > 0) return { type: 'draw_tickets' };
  return { type: 'pass' };
}

function computeNeededColors(state, playerIndex, precomputedIncomplete = null, outRouteScores = null) {
  const player = state.players[playerIndex];
  const playerRoutes = getPlayerRoutes(state, playerIndex);
  const incomplete =
    precomputedIncomplete || player.tickets.filter((t) => !isTicketCompleted(t, playerRoutes));
  const colorNeed = {};

  for (const ticket of incomplete) {
    const path = findShortestTicketPath(state, playerIndex, ticket.from, ticket.to);
    if (!path) continue;
    for (const routeId of path.routeIds) {
      if (state.claimedBy[routeId] !== undefined) continue;
      const route = ROUTE_BY_ID[routeId];
      if (outRouteScores) {
        outRouteScores.set(routeId, (outRouteScores.get(routeId) || 0) + ticket.points);
      }
      if (route.color !== 'gray') {
        colorNeed[route.color] = (colorNeed[route.color] || 0) + route.length + ticket.points * 0.2;
      }
    }
  }
  return colorNeed;
}

function pickBestMarketIndex(market, neededColors, handCounts, allowWild, difficulty, rng) {
  let bestIdx = null;
  let bestScore = -1;

  for (let i = 0; i < market.length; i += 1) {
    const card = market[i];
    if (card === 'wild' && !allowWild) continue;
    let score = 1;
    if (card === 'wild') {
      score = difficulty === 'easy' ? 2.5 : 8.5;
    } else {
      const need = neededColors[card] || 0;
      const have = handCounts[card] || 0;
      score = need * 2.2 + Math.min(have, 5) * 0.8 + (difficulty === 'easy' ? rng() * 3 : 0);
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx !== null && difficulty !== 'easy' && bestScore < 2.2 && rng() < 0.45) {
    return null;
  }
  return bestIdx;
}
