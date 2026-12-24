/**
 * Iron Rails — AI Opponent Module (pure ESM, no DOM)
 * Multi-map & expansion aware: handles Ferries, Tunnels, Stations, and shared Bullet Trains.
 */

import {
  countHand,
  getStateMap,
  getClaimPaymentOptions,
  getStationPaymentOptions,
  getLegalStationCityIds,
  isDoubleRouteBlocked,
  isTicketCompleted,
  isRouteClaimableAsBullet,
  getLegalRouteIds,
  getPlayerEffectiveRoutes,
  evaluatePlayerTickets,
} from './gameEngine.js';

export function findShortestTicketPath(state, playerIndex, fromCity, toCity) {
  const map = getStateMap(state);
  const adj = new Map();
  const playerCount = state.players.length;

  for (const r of map.routes) {
    const owner = state.claimedBy[r.id];
    let cost;
    if (owner === playerIndex) {
      cost = 0;
    } else if (owner !== undefined && owner !== null && state.bulletBuiltByRoute?.[r.id]) {
      cost = 0; // Shared claimed Bullet tracks benefit every player
    } else if (owner === undefined) {
      if (isDoubleRouteBlocked(r, map.routes, state.claimedBy, playerIndex, playerCount)) continue;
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
  const effRoutes = getPlayerEffectiveRoutes(state, playerIndex);
  const clampedMin = Math.min(minKeep, pendingTickets.length);

  if (difficulty === 'easy') {
    const sorted = pendingTickets.slice().sort((a, b) => a.points - b.points);
    return sorted.slice(0, clampedMin).map((t) => t.id);
  }

  const scored = pendingTickets.map((ticket) => {
    if (isTicketCompleted(ticket, effRoutes)) {
      return { ticket, score: 1000 + ticket.points, cost: 0 };
    }
    const path = findShortestTicketPath(state, playerIndex, ticket.from, ticket.to);
    if (!path) return { ticket, score: -999, cost: Infinity };
    const trainsMargin = player.trains - path.cost;
    const ratio = ticket.points / Math.max(1, path.cost);
    let score = ratio * 12 + (trainsMargin >= 4 ? 10 : trainsMargin * 2 - 6);
    if (path.cost > player.trains + (state.bulletTrainsLeft || 0)) score -= 50;
    const touchesExisting = effRoutes.some(
      (r) => r.from === ticket.from || r.to === ticket.from || r.from === ticket.to || r.to === ticket.to
    );
    if (touchesExisting) score += 8;
    return { ticket, score, cost: path.cost };
  });

  scored.sort((a, b) => b.score - a.score);
  const kept = scored.slice(0, clampedMin);
  const hubCities = new Set();
  for (const k of kept) {
    hubCities.add(k.ticket.from);
    hubCities.add(k.ticket.to);
  }

  for (let i = clampedMin; i < scored.length; i += 1) {
    const cand = scored[i];
    const threshold = difficulty === 'hard' ? 14 : 18;
    const sharesHub = hubCities.has(cand.ticket.from) || hubCities.has(cand.ticket.to);
    if (
      player.trains >= 14 &&
      cand.cost <= player.trains - 4 &&
      (cand.score >= threshold || (sharesHub && cand.score >= 10 && rng() < 0.7))
    ) {
      kept.push(cand);
      hubCities.add(cand.ticket.from);
      hubCities.add(cand.ticket.to);
    }
  }
  return kept.map((k) => k.ticket.id);
}

function maybeChooseStationAction(state, map, playerIndex, incompleteTickets) {
  if (!map.stationsEnabled || incompleteTickets.length === 0) return null;
  const player = state.players[playerIndex];
  const legalCities = getLegalStationCityIds(state, playerIndex);
  if (legalCities.length === 0) return null;
  const legalSet = new Set(legalCities);

  const blocked = incompleteTickets.filter(
    (t) => !findShortestTicketPath(state, playerIndex, t.from, t.to)
  );
  if (blocked.length === 0) return null;

  const opts = getStationPaymentOptions(player.hand, player);
  if (opts.length === 0) return null;

  // Look for an unoccupied endpoint of an opponent-claimed route touching a blocked ticket endpoint
  for (const t of blocked) {
    for (const targetCity of [t.from, t.to]) {
      if (!legalSet.has(targetCity)) continue;
      const hasOpponentRoute = map.routes.some(
        (r) =>
          (r.from === targetCity || r.to === targetCity) &&
          state.claimedBy[r.id] !== undefined &&
          state.claimedBy[r.id] !== playerIndex
      );
      if (hasOpponentRoute) {
        return { type: 'build_station', cityId: targetCity, paymentOption: opts[0] };
      }
    }
  }
  return null;
}

export function chooseAiAction(state, rng = Math.random) {
  const map = getStateMap(state);
  const playerIndex = state.currentPlayerIndex;
  const player = state.players[playerIndex];
  const difficulty = player.difficulty || 'standard';
  const handCounts = countHand(player.hand);

  if (state.subPhase === 'resolving_tunnel' && state.pendingTunnel) {
    const pt = state.pendingTunnel;
    if (!pt.extraPaymentOptions || pt.extraPaymentOptions.length === 0) {
      return { type: 'resolve_tunnel', accept: false };
    }
    if (difficulty === 'easy' && pt.extraNeeded > 2) {
      return { type: 'resolve_tunnel', accept: false };
    }
    return { type: 'resolve_tunnel', accept: true, extraPaymentOption: pt.extraPaymentOptions[0] };
  }

  if (state.subPhase === 'drawing_second') {
    const needed = computeNeededColors(state, map, playerIndex);
    const pick = pickBestMarketIndex(state.market, needed, handCounts, false, difficulty, rng);
    if (pick !== null) return { type: 'draw_face_up', marketIndex: pick };
    if (state.trainDeck.length > 0 || state.discardPile.length > 0) return { type: 'draw_deck' };
    const anyNonWild = state.market.findIndex((c) => c !== 'wild');
    if (anyNonWild !== -1) return { type: 'draw_face_up', marketIndex: anyNonWild };
    return { type: 'pass' };
  }

  const evalRes = evaluatePlayerTickets(state, playerIndex);
  const incompleteTickets = evalRes.failedTickets;
  const targetRouteScore = new Map();
  const neededColors = computeNeededColors(state, map, playerIndex, incompleteTickets, targetRouteScore);

  const legalRouteIds = getLegalRouteIds(state, playerIndex);
  const claimCandidates = [];
  for (const routeId of legalRouteIds) {
    const route = map.routeById[routeId];
    const options = getClaimPaymentOptions(player.hand, route);
    if (options.length === 0) continue;
    const bestOpt = options[0];

    const asBullet = isRouteClaimableAsBullet(state, route);
    const ticketPriority = targetRouteScore.get(routeId) || 0;
    let score = route.length * 2.2;
    if (asBullet) {
      // Avoid the -20 zero-contribution penalty and compete for Bullet Bonus
      score += (player.bulletContribution || 0) === 0 ? 28 : 6;
      if (state.players.some((p) => p.trains <= 2) && (state.bulletTrainsLeft || 0) > 2) {
        score += 18;
      }
    }
    if (ticketPriority > 0) {
      score += 40 + ticketPriority * (difficulty === 'hard' ? 1.5 : 1.0);
    }
    score -= bestOpt.wildCount * (route.length >= 4 ? 1.2 : 3.5);
    if (route.isTunnel && difficulty === 'standard' && player.hand.length < route.length + 2) {
      score -= 8;
    }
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
    claimCandidates.push({ routeId, route, paymentOption: bestOpt, score, ticketPriority, asBullet });
  }

  claimCandidates.sort((a, b) => b.score - a.score);

  if (claimCandidates.length > 0) {
    const top = claimCandidates[0];
    const isUrgent =
      top.ticketPriority > 0 ||
      state.finalRound ||
      player.trains <= 12 ||
      top.route.length >= 4 ||
      (top.asBullet && (player.bulletContribution || 0) === 0) ||
      (top.asBullet && state.players.some((p) => p.trains <= 2) && (state.bulletTrainsLeft || 0) > 2) ||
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

  if (difficulty !== 'easy') {
    const stationAction = maybeChooseStationAction(state, map, playerIndex, incompleteTickets);
    if (stationAction) return stationAction;
  }

  const minTrainsForTickets = map.bulletEnabled
    ? (difficulty === 'hard' ? 8 : 10)
    : (difficulty === 'hard' ? 14 : 16);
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
  if (map.stationsEnabled) {
    const legalCities = getLegalStationCityIds(state, playerIndex);
    if (legalCities.length > 0) {
      const opts = getStationPaymentOptions(player.hand, player);
      if (opts.length > 0) return { type: 'build_station', cityId: legalCities[0], paymentOption: opts[0] };
    }
  }
  return { type: 'pass' };
}

function computeNeededColors(state, map, playerIndex, precomputedIncomplete = null, outRouteScores = null) {
  const incomplete =
    precomputedIncomplete || evaluatePlayerTickets(state, playerIndex).failedTickets;
  const colorNeed = {};

  for (const ticket of incomplete) {
    const path = findShortestTicketPath(state, playerIndex, ticket.from, ticket.to);
    if (!path) continue;
    for (const routeId of path.routeIds) {
      if (state.claimedBy[routeId] !== undefined) continue;
      const route = map.routeById[routeId];
      if (!route) continue;
      if (outRouteScores) {
        outRouteScores.set(routeId, (outRouteScores.get(routeId) || 0) + ticket.points);
      }
      if (route.ferryLocos) {
        colorNeed.wild = (colorNeed.wild || 0) + route.ferryLocos * 5;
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
      score = (difficulty === 'easy' ? 2.5 : 8.5) + (neededColors.wild || 0) * 0.35;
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
