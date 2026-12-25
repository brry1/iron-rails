/**
 * Iron Rails — AI Opponent Module (pure ESM, no DOM)
 * Multi-map & expansion aware: handles Ferries, Tunnels, Stations, and shared Bullet Trains.
 *
 * Difficulty tiers:
 * - easy:     relaxed, kid-friendly opponent (keeps shortest tickets, light planning)
 * - standard: solid ticket-focused planner with tunnel/ferry/station/bullet awareness
 * - hard:     incremental corridor planner, chokepoint urgency, strict ticket budgets,
 *             bonus awareness (Longest Path / Most Tickets / Bullet rank), smart wilds
 */

import {
  countHand,
  getStateMap,
  getStateExpansion,
  getClaimPaymentOptions,
  getStationPaymentOptions,
  getLegalStationCityIds,
  isDoubleRouteBlocked,
  isTicketCompleted,
  isRouteClaimableAsBullet,
  getLegalRouteIds,
  getPlayerEffectiveRoutes,
  evaluatePlayerTickets,
  ROUTE_POINTS,
} from './gameEngine.js';

/**
 * Shortest-path Dijkstra between two cities for `playerIndex`.
 * - Owned routes & already-built shared Bullet routes cost 0.
 * - Optional `plannedRouteIds` (routes already budgeted for another ticket) cost 0.
 * - Unclaimed Bullet routes (when pool suffices) cost 0 personal trains (small tie-break weight).
 * - Returns `{ cost, trainCost, routeIds }` where `trainCost` is exact personal trains needed.
 */
export function findShortestTicketPath(state, playerIndex, fromCity, toCity, options = null) {
  const map = getStateMap(state);
  const adj = new Map();
  const playerCount = state.players.length;
  const planned = options?.plannedRouteIds || null;
  const discountBullets = Boolean(options?.discountBullets);
  const riskAware = Boolean(options?.riskAware);

  for (const r of map.routes) {
    const owner = state.claimedBy[r.id];
    let cost;
    let trainCost;
    if (owner === playerIndex) {
      cost = 0;
      trainCost = 0;
    } else if (owner !== undefined && owner !== null && state.bulletBuiltByRoute?.[r.id]) {
      cost = 0;
      trainCost = 0;
    } else if (owner === undefined) {
      if (isDoubleRouteBlocked(r, map.routes, state.claimedBy, playerIndex, playerCount)) continue;
      const asBullet = isRouteClaimableAsBullet(state, r);
      const alreadyPlanned = planned ? planned.has(r.id) : false;
      trainCost = asBullet || alreadyPlanned ? 0 : r.length;
      if (alreadyPlanned) {
        cost = 0;
      } else if (asBullet && discountBullets) {
        cost = 0.25 * r.length;
      } else {
        cost = r.length;
        if (riskAware) {
          if (r.ferryLocos) cost += r.ferryLocos * 0.65;
          if (r.isTunnel) cost += 0.55;
        }
      }
    } else {
      continue;
    }

    if (!adj.has(r.from)) adj.set(r.from, []);
    if (!adj.has(r.to)) adj.set(r.to, []);
    adj.get(r.from).push({ to: r.to, cost, trainCost, routeId: r.id });
    adj.get(r.to).push({ to: r.from, cost, trainCost, routeId: r.id });
  }

  const dist = new Map([[fromCity, 0]]);
  const trainDist = new Map([[fromCity, 0]]);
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
    const curTrain = trainDist.get(bestNode) || 0;
    for (const e of neighbors) {
      const nd = bestDist + e.cost;
      const nt = curTrain + e.trainCost;
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        trainDist.set(e.to, nt);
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
  return { cost: trainDist.get(toCity) ?? 0, weightedCost: dist.get(toCity), routeIds };
}

function getPlannedRoutesForExistingTickets(state, playerIndex, effRoutes, failedTickets) {
  const planned = new Set();
  const ordered = failedTickets.slice().sort((a, b) => b.points - a.points);
  let totalTrains = 0;
  for (const t of ordered) {
    if (isTicketCompleted(t, effRoutes)) continue;
    const path = findShortestTicketPath(state, playerIndex, t.from, t.to, {
      plannedRouteIds: planned,
      discountBullets: true,
      riskAware: true,
    });
    if (!path) continue;
    totalTrains += path.cost;
    for (const rid of path.routeIds) {
      if (state.claimedBy[rid] === undefined) planned.add(rid);
    }
  }
  return { planned, totalTrains };
}

export function chooseAiTickets(state, playerIndex, pendingTickets, minKeep, rng = Math.random) {
  const map = getStateMap(state);
  const player = state.players[playerIndex];
  const difficulty = player.difficulty || 'standard';
  const effRoutes = getPlayerEffectiveRoutes(state, playerIndex);
  const clampedMin = Math.min(minKeep, pendingTickets.length);

  if (difficulty === 'easy') {
    const sorted = pendingTickets.slice().sort((a, b) => a.points - b.points);
    return sorted.slice(0, clampedMin).map((t) => t.id);
  }

  const isOpening = state.phase === 'initial_tickets';
  const existingEval = evaluatePlayerTickets(state, playerIndex);
  const basePlan = getPlannedRoutesForExistingTickets(state, playerIndex, effRoutes, existingEval.failedTickets);

  // Check if any route in a ticket requires scarce Locomotives (Ferries) or Tunnels
  const evaluateTicket = (ticket, plannedSet, remainingBudget) => {
    if (isTicketCompleted(ticket, effRoutes)) {
      return { ticket, score: 1000 + ticket.points, cost: 0, routeIds: [], feasible: true };
    }
    const path = findShortestTicketPath(state, playerIndex, ticket.from, ticket.to, {
      plannedRouteIds: plannedSet,
      discountBullets: map.bulletEnabled,
      riskAware: map.stationsEnabled,
    });
    if (!path) return { ticket, score: -999, cost: Infinity, routeIds: [], feasible: false };

    let tunnelCount = 0;
    let ferryLocos = 0;
    for (const rid of path.routeIds) {
      if (state.claimedBy[rid] !== undefined || plannedSet.has(rid)) continue;
      const r = map.routeById[rid];
      if (!r) continue;
      if (r.isTunnel) tunnelCount += 1;
      if (r.ferryLocos) ferryLocos += r.ferryLocos;
    }

    const incCost = path.cost;
    const feasible = incCost <= remainingBudget;

    // Penalize risky long-haul commitments (especially Europe Long Routes) when budget is tight
    const riskPenalty = tunnelCount * 1.4 + ferryLocos * 1.8;
    const pointsPerTrain = incCost === 0 ? 5 : ticket.points / Math.max(1, incCost);
    let score = ticket.points * 0.9 + pointsPerTrain * 10 - incCost * 1.15 - riskPenalty;

    if (!feasible) score -= 60;
    if (ticket.isLong && map.stationsEnabled) {
      // On Europe, missing a 20–21 pt Long Route is devastating unless it overlaps cleanly
      if (incCost > 16) score -= difficulty === 'hard' ? 12 : 8;
    }
    if (map.bulletEnabled) {
      // Bullet lines make shared mid-length tickets much easier to finish
      score += 4;
    }
    const touchesExisting = effRoutes.some(
      (r) => r.from === ticket.from || r.to === ticket.from || r.from === ticket.to || r.to === ticket.to
    );
    if (touchesExisting) score += 7;

    return { ticket, score, cost: incCost, routeIds: path.routeIds, feasible };
  };

  // Initial deal: choose the best `clampedMin` combo by minimizing combined incremental trains + risk
  const safetyReserve = map.stationsEnabled
    ? (difficulty === 'hard' ? 9 : 11)
    : map.bulletEnabled
      ? (difficulty === 'hard' ? 4 : 5)
      : (difficulty === 'hard' ? 7 : 9);

  const playerBudget = Math.max(0, player.trains - safetyReserve);
  const availBudget = Math.max(0, playerBudget - basePlan.totalTrains);

  let selected = [];
  const planned = new Set(basePlan.planned);
  let usedTrains = basePlan.totalTrains;

  if (isOpening && pendingTickets.length <= 5 && clampedMin >= 1 && clampedMin < pendingTickets.length) {
    // Evaluate all subsets of size `clampedMin` to find the best overlapping starter set
    let bestCombo = null;
    let bestComboScore = -Infinity;
    const indices = [];

    const search = (start) => {
      if (indices.length === clampedMin) {
        const tempPlanned = new Set();
        let totalCost = 0;
        let totalPts = 0;
        let risk = 0;
        let ok = true;
        for (const idx of indices) {
          const t = pendingTickets[idx];
          const p = findShortestTicketPath(state, playerIndex, t.from, t.to, {
            plannedRouteIds: tempPlanned,
            discountBullets: map.bulletEnabled,
            riskAware: map.stationsEnabled,
          });
          if (!p) { ok = false; break; }
          totalCost += p.cost;
          totalPts += t.points;
          for (const rid of p.routeIds) {
            if (tempPlanned.has(rid) || state.claimedBy[rid] !== undefined) continue;
            const r = map.routeById[rid];
            if (r?.isTunnel) risk += 1.5;
            if (r?.ferryLocos) risk += r.ferryLocos * 1.8;
            tempPlanned.add(rid);
          }
        }
        if (!ok) return;
        const margin = player.trains - totalCost;
        let comboScore = totalPts * 1.15 - totalCost * 1.25 - risk;
        if (margin < safetyReserve) comboScore -= (safetyReserve - margin) * 6;
        // Slight preference against huge risky Long Routes on Europe when shorter safe combos exist
        if (map.stationsEnabled && totalCost > 20) comboScore -= (totalCost - 20) * 1.8;
        if (difficulty === 'standard') comboScore += (rng() - 0.5) * 2.5;
        if (comboScore > bestComboScore) {
          bestComboScore = comboScore;
          bestCombo = indices.slice();
        }
        return;
      }
      for (let i = start; i <= pendingTickets.length - (clampedMin - indices.length); i += 1) {
        indices.push(i);
        search(i + 1);
        indices.pop();
      }
    };

    search(0);
    if (bestCombo) {
      const chosenSet = new Set(bestCombo);
      for (const idx of bestCombo) {
        const t = pendingTickets[idx];
        const ev = evaluateTicket(t, planned, Math.max(0, player.trains - usedTrains));
        selected.push(ev);
        usedTrains += ev.cost;
        for (const rid of ev.routeIds) {
          if (state.claimedBy[rid] === undefined) planned.add(rid);
        }
      }
      // Consider remaining optional tickets strictly against remaining budget
      const extras = pendingTickets
        .filter((_, idx) => !chosenSet.has(idx))
        .map((t) => evaluateTicket(t, planned, Math.max(0, playerBudget - usedTrains)))
        .sort((a, b) => b.score - a.score);

      for (const cand of extras) {
        if (cand.cost === 0 && cand.score > 0) {
          selected.push(cand);
          continue;
        }
        const maxExtraCost = map.stationsEnabled ? 8 : map.bulletEnabled ? 6 : 10;
        const threshold = difficulty === 'hard' ? 12 : 16;
        if (cand.feasible && cand.cost <= maxExtraCost && cand.score >= threshold) {
          selected.push(cand);
          usedTrains += cand.cost;
          for (const rid of cand.routeIds) {
            if (state.claimedBy[rid] === undefined) planned.add(rid);
          }
        }
      }
      return selected.map((s) => s.ticket.id);
    }
  }

  // In-game ticket draw (or fallback): greedily pick `clampedMin` best tickets
  const remaining = pendingTickets.slice();
  for (let k = 0; k < clampedMin && remaining.length > 0; k += 1) {
    let bestIdx = 0;
    let bestEv = null;
    for (let i = 0; i < remaining.length; i += 1) {
      const ev = evaluateTicket(remaining[i], planned, Math.max(0, player.trains - usedTrains));
      if (!bestEv || ev.score > bestEv.score) {
        bestEv = ev;
        bestIdx = i;
      }
    }
    remaining.splice(bestIdx, 1);
    selected.push(bestEv);
    usedTrains += bestEv.cost;
    for (const rid of bestEv.routeIds) {
      if (state.claimedBy[rid] === undefined) planned.add(rid);
    }
  }

  // Keep additional drawn tickets ONLY if already completed or cheap & overlapping within strict budget
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestEv = null;
    const remBudget = Math.max(0, playerBudget - usedTrains);
    for (let i = 0; i < remaining.length; i += 1) {
      const ev = evaluateTicket(remaining[i], planned, remBudget);
      if (!bestEv || ev.score > bestEv.score) {
        bestEv = ev;
        bestIdx = i;
      }
    }
    remaining.splice(bestIdx, 1);
    if (bestEv.cost === 0 && bestEv.feasible) {
      selected.push(bestEv);
      continue;
    }
    const maxExtraCost = map.stationsEnabled ? 6 : map.bulletEnabled ? 6 : 8;
    const threshold = difficulty === 'hard' ? 11 : 15;
    if (bestEv.feasible && bestEv.cost <= maxExtraCost && bestEv.score >= threshold && availBudget >= 0) {
      selected.push(bestEv);
      usedTrains += bestEv.cost;
      for (const rid of bestEv.routeIds) {
        if (state.claimedBy[rid] === undefined) planned.add(rid);
      }
    }
  }

  return selected.map((s) => s.ticket.id);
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

  // Prefer borrowing an opponent route that actually completes a high-value blocked ticket
  const sortedBlocked = blocked.slice().sort((a, b) => b.points - a.points);
  const baseCompleted = new Set(evaluatePlayerTickets(state, playerIndex).completedTickets.map((t) => t.id));
  let bestChoice = null;
  let bestGain = -1;

  for (const t of sortedBlocked) {
    for (const targetCity of [t.from, t.to]) {
      if (!legalSet.has(targetCity)) continue;
      const hasOpponentRoute = map.routes.some(
        (r) =>
          (r.from === targetCity || r.to === targetCity) &&
          !state.bulletBuiltByRoute?.[r.id] &&
          state.claimedBy[r.id] !== undefined &&
          state.claimedBy[r.id] !== playerIndex
      );
      if (!hasOpponentRoute) continue;
      const hypState = {
        ...state,
        stationsByCity: { ...state.stationsByCity, [targetCity]: playerIndex },
      };
      const hypEval = evaluatePlayerTickets(hypState, playerIndex);
      let gain = 0;
      for (const ct of hypEval.completedTickets) {
        if (!baseCompleted.has(ct.id)) gain += ct.points * 2;
      }
      if (gain > bestGain) {
        bestGain = gain;
        bestChoice = { type: 'build_station', cityId: targetCity, paymentOption: opts[0] };
      }
    }
  }

  // Only spend a station card (+4 unused pts lost) if it actually unlocks a blocked ticket
  if (bestGain >= 8 || (bestChoice && state.finalRound)) return bestChoice;
  return null;
}

function getNetworkEndpointCounts(playerRoutes) {
  const deg = new Map();
  for (const r of playerRoutes) {
    deg.set(r.from, (deg.get(r.from) || 0) + 1);
    deg.set(r.to, (deg.get(r.to) || 0) + 1);
  }
  return deg;
}

function getBulletStandingInfo(state, playerIndex) {
  const contribs = state.players.map((p) => p.bulletContribution || 0);
  const mine = contribs[playerIndex];
  const maxOther = Math.max(0, ...contribs.filter((_, i) => i !== playerIndex));
  const minOther = Math.min(...contribs.filter((_, i) => i !== playerIndex));
  return { mine, maxOther, minOther, leading: mine > maxOther, tiedFirst: mine === maxOther && mine > 0 };
}

export function chooseAiAction(state, rng = Math.random) {
  const map = getStateMap(state);
  const exp = getStateExpansion(state);
  const bonusCfg = exp.bonuses || {};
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
    // On Hard, still abort if forced to spend 3+ extra cards on a tiny non-essential tunnel
    if (difficulty === 'hard' && pt.extraNeeded >= 3 && !state.finalRound) {
      const route = map.routeById[pt.routeId];
      const evalRes = evaluatePlayerTickets(state, playerIndex);
      const needsThis = evalRes.failedTickets.some((t) => {
        const path = findShortestTicketPath(state, playerIndex, t.from, t.to);
        return path && path.routeIds.includes(pt.routeId);
      });
      if (!needsThis && route && route.length <= 2) {
        return { type: 'resolve_tunnel', accept: false };
      }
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
  const effRoutes = getPlayerEffectiveRoutes(state, playerIndex);
  const ownDeg = bonusCfg.longestPath ? getNetworkEndpointCounts(effRoutes) : null;
  const bulletInfo = map.bulletEnabled ? getBulletStandingInfo(state, playerIndex) : null;

  const targetRouteScore = new Map();
  const neededColors = computeNeededColors(state, map, playerIndex, incompleteTickets, targetRouteScore);

  // Estimate remaining personal trains needed for active incomplete tickets
  const ticketPlan = getPlannedRoutesForExistingTickets(state, playerIndex, effRoutes, incompleteTickets);
  const spareTrains = player.trains - ticketPlan.totalTrains;

  const legalRouteIds = getLegalRouteIds(state, playerIndex);
  const claimCandidates = [];
  for (const routeId of legalRouteIds) {
    const route = map.routeById[routeId];
    const options = getClaimPaymentOptions(player.hand, route);
    if (options.length === 0) continue;
    const bestOpt = options[0];

    const asBullet = isRouteClaimableAsBullet(state, route);
    const ticketPriority = targetRouteScore.get(routeId) || 0;
    const routePts = ROUTE_POINTS[route.length] || route.length;
    const ptsPerTrain = asBullet ? 1.5 : routePts / Math.max(1, route.length);

    let score = routePts * 1.45 + ptsPerTrain * 2.5;

    if (asBullet && bulletInfo) {
      // Strongly avoid the -20 zero-contribution penalty
      if (bulletInfo.mine === 0) {
        score += 36;
      } else if (!bulletInfo.leading && bulletInfo.mine + route.length > bulletInfo.maxOther) {
        score += 18;
      } else if (bulletInfo.leading && bulletInfo.mine - bulletInfo.maxOther >= 4) {
        score -= 4;
      } else {
        score += 7;
      }
      if (state.players.some((p) => p.trains <= 2) && (state.bulletTrainsLeft || 0) > 2) {
        score += 20;
      }
    }

    if (ticketPriority > 0) {
      score += 48 + ticketPriority * (difficulty === 'hard' ? 1.8 : 1.15);
      // Chokepoint urgency: single-track routes can be permanently blocked
      if (!route.doubleGroup) {
        score += difficulty === 'hard' ? 14 : 6;
      }
    } else if (incompleteTickets.length > 0 && spareTrains < route.length + 5 && !asBullet) {
      // Protect remaining trains so we don't starve our incomplete tickets
      score -= difficulty === 'hard' ? 32 : 20;
    }

    // Wild preservation
    score -= bestOpt.wildCount * (route.length >= 4 ? 1.2 : 3.8);

    // Tunnel buffer caution on Europe
    if (route.isTunnel && difficulty !== 'easy') {
      const extraOfColor =
        bestOpt.baseColor === 'wild'
          ? Math.max(0, (handCounts.wild || 0) - bestOpt.wildCount)
          : Math.max(0, (handCounts[bestOpt.baseColor] || 0) - bestOpt.colorCount) +
            Math.max(0, (handCounts.wild || 0) - bestOpt.wildCount);
      if (extraOfColor === 0 && !state.finalRound) {
        score -= difficulty === 'hard' ? 14 : 9;
      } else if (extraOfColor === 1 && !state.finalRound) {
        score -= 4;
      }
    }

    // Longest continuous path extension bonus when tickets are done (or plenty of spare trains)
    if (ownDeg && (incompleteTickets.length === 0 || spareTrains >= route.length + 8)) {
      const da = ownDeg.get(route.from) || 0;
      const db = ownDeg.get(route.to) || 0;
      if ((da === 1 && db === 0) || (db === 1 && da === 0)) {
        score += difficulty === 'hard' ? 8 : 4;
      }
    }

    // End-game dump: spend remaining trains on the highest-scoring routes possible
    if (state.finalRound || player.trains <= 8) {
      score += routePts * 2.2;
    } else if (incompleteTickets.length === 0) {
      score += routePts * 1.4;
    }

    if (difficulty === 'hard') {
      if (route.length >= 5 && (incompleteTickets.length === 0 || spareTrains >= route.length + 6)) {
        score += 12;
      }
      if (player.trains <= 6 && route.length === player.trains) score += 14;
      // Subtle defensive blocking: prefer single-track routes touching busy hubs when off-ticket
      if (ticketPriority === 0 && !route.doubleGroup && route.length <= 2 && incompleteTickets.length === 0) {
        score -= 4;
      }
    }

    if (difficulty === 'easy') {
      score += (rng() - 0.35) * 20;
      if (ticketPriority > 0) score -= 14;
    }

    claimCandidates.push({ routeId, route, paymentOption: bestOpt, score, ticketPriority, asBullet });
  }

  claimCandidates.sort((a, b) => b.score - a.score);

  if (claimCandidates.length > 0) {
    const top = claimCandidates[0];
    const hasHealthySpare = spareTrains >= top.route.length + 6;
    const isUrgent =
      top.ticketPriority > 0 ||
      state.finalRound ||
      player.trains <= 10 ||
      (top.asBullet && (player.bulletContribution || 0) === 0) ||
      (top.asBullet && state.players.some((p) => p.trains <= 2) && (state.bulletTrainsLeft || 0) > 2) ||
      (top.route.length >= 5 && (incompleteTickets.length === 0 || hasHealthySpare)) ||
      (top.route.length >= 4 && incompleteTickets.length === 0) ||
      player.hand.length >= 12;

    if (isUrgent && top.score > 0) {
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

  // Draw new tickets only when all current tickets are complete AND enough trains remain
  const minTrainsForTickets = map.bulletEnabled
    ? (difficulty === 'hard' ? 10 : 9)
    : bonusCfg.mostTickets
      ? (difficulty === 'hard' ? 13 : 14)
      : (difficulty === 'hard' ? 16 : 17);

  if (
    difficulty !== 'easy' &&
    incompleteTickets.length === 0 &&
    !state.finalRound &&
    player.trains >= minTrainsForTickets &&
    state.ticketDeck.length >= 1 &&
    player.tickets.length < (bonusCfg.mostTickets ? 9 : 7)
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
  const planned = new Set();

  const ordered = incomplete.slice().sort((a, b) => b.points - a.points);
  for (const ticket of ordered) {
    const path = findShortestTicketPath(state, playerIndex, ticket.from, ticket.to, {
      plannedRouteIds: planned,
      discountBullets: map.bulletEnabled,
      riskAware: map.stationsEnabled,
    });
    if (!path) continue;
    for (const routeId of path.routeIds) {
      if (state.claimedBy[routeId] !== undefined) continue;
      const route = map.routeById[routeId];
      if (!route) continue;
      planned.add(routeId);
      if (outRouteScores) {
        const bonus = route.doubleGroup ? 0 : 3;
        outRouteScores.set(routeId, (outRouteScores.get(routeId) || 0) + ticket.points + bonus);
      }
      if (route.ferryLocos) {
        colorNeed.wild = (colorNeed.wild || 0) + route.ferryLocos * 6;
      }
      if (route.color !== 'gray') {
        const tunnelExtra = route.isTunnel ? 1.5 : 0;
        colorNeed[route.color] = (colorNeed[route.color] || 0) + route.length + ticket.points * 0.28 + tunnelExtra;
      } else {
        colorNeed.wild = (colorNeed.wild || 0) + 1.2;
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
      score = (difficulty === 'easy' ? 2.5 : difficulty === 'hard' ? 10.5 : 8.5) + (neededColors.wild || 0) * 0.4;
    } else {
      const need = neededColors[card] || 0;
      const have = handCounts[card] || 0;
      score = need * 2.5 + Math.min(have, 5) * 0.85 + (difficulty === 'easy' ? rng() * 3 : 0);
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  const blindThreshold = difficulty === 'hard' ? 3.0 : 2.2;
  if (bestIdx !== null && difficulty !== 'easy' && bestScore < blindThreshold && rng() < 0.65) {
    return null;
  }
  return bestIdx;
}
