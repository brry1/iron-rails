/**
 * Iron Rails — Apple-Intuitive Mobile-First UI Orchestrator
 * - Zero-manual Home screen with Resume, Solo vs AI, Pass & Play, and collapsible player customizer
 * - Compact top bar (current turn, scores, remaining trains, tickets badge, menu)
 * - Explicit Reset Zoom pill on map alongside + / − / highlight toggle
 * - Collapsible bottom tray with segmented Play / Tickets switcher
 * - Tactile Claim Route confirmation modal showing exact cards & wilds (or progress meter)
 * - Pass-and-Play privacy interstitial between human turns
 * - Animated floating score popups on route claims
 */

import { MAPS, getMap, getExpansion, DEFAULT_MAP_ID } from './mapData.js';
import {
  TRAIN_COLORS,
  COLOR_META,
  PLAYER_COLORS,
  ROUTE_POINTS,
  BULLET_BONUS_TABLES,
  BULLET_ZERO_PENALTY,
  countHand,
  getClaimPaymentOptions,
  getBestRouteProgress,
  isDoubleRouteBlocked,
  isRouteClaimableAsBullet,
  getStateMap,
  getStateExpansion,
  getStationCost,
  getStationPaymentOptions,
  getLegalStationCityIds,
  createGame,
  keepInitialTickets,
  drawFaceUpCard,
  drawDeckCard,
  claimRoute,
  resolveTunnel,
  buildStation,
  drawTickets,
  keepDrawnTickets,
  passTurn,
  getLegalRouteIds,
  hasAnyLegalMove,
  getPlayerEffectiveRoutes,
  evaluatePlayerTickets,
  isTicketCompleted,
} from './gameEngine.js';
import { chooseAiTickets, chooseAiAction } from './ai.js';
import {
  saveGameState,
  loadGameState,
  clearGameState,
  savePrefs,
  loadStats,
  recordGameResult,
  saveCalcState,
  loadCalcState,
} from './storage.js';
import {
  CALC_ROUTE_POINTS,
  CALC_ROUTE_LENGTHS,
  TICKET_PRESET_POINTS,
  MAX_STATIONS,
  MAX_CALC_PLAYERS,
  TARGET_TRAINS,
  createCalcState,
  addCalcPlayer,
  removeCalcPlayer,
  cycleCalcPlayerColor,
  renameCalcPlayer,
  adjustCalcRoute,
  addCalcTicket,
  removeCalcTicket,
  toggleCalcLongestPath,
  adjustCalcStations,
  resetCalcScores,
  computePlayerBreakdown,
  computeCalcStandings,
  getCalcWinnerIndices,
} from './scoreCalc.js';
import { createMapRenderer } from './mapRenderer.js';

const DEFAULT_NAMES = ['You', 'Clara', 'Marcus', 'Evelyn', 'Nora'];

function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, String(v));
  }
  const arr = Array.isArray(children) ? children : [children];
  for (const child of arr) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(
      typeof child === 'string' || typeof child === 'number'
        ? document.createTextNode(String(child))
        : child
    );
  }
  return node;
}

function makeDefaultSeats(count = 3, mode = 'solo') {
  return Array.from({ length: count }, (_, idx) => {
    const col = PLAYER_COLORS[idx % PLAYER_COLORS.length];
    if (mode === 'pass') {
      return { name: `Player ${idx + 1}`, type: 'human', difficulty: 'standard', colorId: col.id };
    }
    return {
      name: DEFAULT_NAMES[idx] || `Player ${idx + 1}`,
      type: idx === 0 ? 'human' : 'ai',
      difficulty: idx === 1 ? 'standard' : idx === 2 ? 'hard' : 'easy',
      colorId: col.id,
    };
  });
}

export function createUI(root, { prefsRef, audio }) {
  let state = null;
  let screen = 'home';
  let selectedMapId = DEFAULT_MAP_ID;
  let selectedExpansionId = getMap(DEFAULT_MAP_ID).defaultExpansionId;
  let renderedMapId = null;
  let selectedStationCityId = null;
  let setupSeats = makeDefaultSeats(3, 'solo');
  let customOpen = false;
  let mapRenderer = null;
  let filterColor = null;
  let activeTicketOverlay = null;
  let pendingTicketSelection = new Set();
  let peekMapActive = false;
  let inspectBoardMode = false;
  let trayCollapsed = false;
  let trayTab = 'play'; // 'play' | 'tickets'
  let activeModal = null; // null | 'claim' | 'station' | 'scoreboard' | 'menu' | 'rules' | 'stats'
  let selectedRouteId = null;
  let privacyCurtainFor = null;
  let lastHumanTurnPlayer = null;
  let prevPlayerIndex = null;
  let lastPublicMoveSummary = null;
  let expandAllClaimOptions = false;
  let restartConfirmActive = false;
  let restartConfirmTimer = null;
  let aiTimer = null;
  let toastTimer = null;
  let statsRecordedForGame = false;
  let calcState = loadCalcState() || createCalcState(2);
  let calcTab = 'edit'; // 'edit' | 'standings'
  let calcSelectedPreset = 10;
  let calcCustomInput = '';
  let calcResetConfirmActive = false;
  let calcResetConfirmTimer = null;

  function activeMap() {
    return state ? getStateMap(state) : getMap(selectedMapId);
  }

  function activeExpansion() {
    return state ? getStateExpansion(state) : getExpansion(selectedMapId, selectedExpansionId);
  }

  function cityName(id, mapDef = null) {
    const m = mapDef || activeMap();
    return m.cityById[id]?.name || id;
  }

  // Persistent layout nodes
  const homeView = h('div', { className: 'screen screen-home' });
  const gameView = h('div', { className: 'screen screen-game' });
  const calcView = h('div', { className: 'screen screen-calc' });
  const topBarEl = h('header', { className: 'top-bar' });
  const mapStageEl = h('main', { className: 'map-stage' });
  const mapMountEl = h('div', { className: 'map-mount' });
  const mapTopRowEl = h('div', { className: 'map-top-row' });
  const mapControlsEl = h('div', { className: 'map-controls' });
  const resetZoomWrapEl = h('div', { className: 'reset-zoom-wrap' });
  const toastEl = h('div', { className: 'toast-banner', role: 'status', 'aria-live': 'polite' });
  const filterPillEl = h('div', { className: 'filter-pill-wrap' });
  const finalBannerEl = h('div', { className: 'final-round-banner' });
  const trayEl = h('section', { className: 'bottom-tray' });
  const peekBarEl = h('div', { className: 'peek-bar' });
  const overlayLayerEl = h('div', { className: 'overlay-layer' });

  mapTopRowEl.append(resetZoomWrapEl, finalBannerEl);
  mapStageEl.append(mapMountEl, mapTopRowEl, filterPillEl, toastEl, mapControlsEl);
  gameView.append(topBarEl, mapStageEl, trayEl, peekBarEl);
  root.append(homeView, gameView, calcView, overlayLayerEl);

  function clearAiTimer() {
    if (aiTimer !== null) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
  }

  function showToast(msg, kind = 'info', duration = 2600) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.className = `toast-banner is-visible toast-${kind}`;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), duration);
  }

  function humanCount() {
    return state ? state.players.filter((p) => p.type === 'human').length : 0;
  }

  function currentPlayer() {
    return state ? state.players[state.currentPlayerIndex] : null;
  }

  function isHumanInteractiveTurn() {
    if (!state || state.phase === 'game_over') return false;
    const cp = currentPlayer();
    return Boolean(cp && cp.type === 'human' && privacyCurtainFor === null);
  }

  function ensureMap() {
    const targetMap = state ? getStateMap(state) : getMap(selectedMapId);
    if (mapRenderer && renderedMapId !== targetMap.id) {
      mapRenderer.destroy();
      mapRenderer = null;
      renderedMapId = null;
    }
    if (mapRenderer) return;
    mapRenderer = createMapRenderer(mapMountEl, {
      mapDef: targetMap,
      getPrefs: () => prefsRef.current,
      onRouteTap: handleRouteTap,
    });
    renderedMapId = targetMap.id;
  }

  function syncPrefsAndRefresh() {
    savePrefs(prefsRef.current);
    renderGame();
  }

  function startNewGame(seats, mapId = selectedMapId, expansionId = selectedExpansionId) {
    clearAiTimer();
    try {
      state = createGame({
        mapId,
        expansionId,
        players: seats.map((s) => ({
          name: s.name.trim() || 'Player',
          type: s.type,
          difficulty: s.difficulty,
          colorId: s.colorId,
        })),
      });
    } catch (err) {
      showToast(err.message, 'error');
      return;
    }
    selectedMapId = state.mapId;
    selectedExpansionId = state.expansionId;
    selectedStationCityId = null;
    statsRecordedForGame = false;
    saveGameState(state);
    filterColor = null;
    activeTicketOverlay = null;
    activeModal = null;
    selectedRouteId = null;
    peekMapActive = false;
    inspectBoardMode = false;
    trayCollapsed = false;
    trayTab = 'play';
    pendingTicketSelection = new Set(state.pendingTickets.map((t) => t.id));
    lastHumanTurnPlayer = null;
    prevPlayerIndex = state.currentPlayerIndex;
    lastPublicMoveSummary = null;
    expandAllClaimOptions = false;
    privacyCurtainFor = null;
    enterGameScreen();
  }

  function resumeSavedGame() {
    const loaded = loadGameState();
    if (!loaded || loaded.phase === 'game_over') {
      if (loaded && loaded.phase === 'game_over') clearGameState();
      renderHome();
      return;
    }
    clearAiTimer();
    state = loaded;
    selectedMapId = state.mapId;
    selectedExpansionId = state.expansionId;
    selectedStationCityId = null;
    statsRecordedForGame = false;
    filterColor = null;
    activeTicketOverlay = null;
    activeModal = null;
    selectedRouteId = null;
    peekMapActive = false;
    inspectBoardMode = false;
    trayCollapsed = false;
    trayTab = 'play';
    expandAllClaimOptions = false;
    lastPublicMoveSummary = null;
    pendingTicketSelection = new Set((state.pendingTickets || []).map((t) => t.id));
    privacyCurtainFor = null;
    prevPlayerIndex = state.currentPlayerIndex;
    lastHumanTurnPlayer = currentPlayer()?.type === 'human' ? state.currentPlayerIndex : null;
    enterGameScreen();
    showToast('Welcome back — match resumed!', 'success', 1900);
  }

  function enterGameScreen() {
    screen = 'game';
    homeView.classList.remove('is-active');
    calcView.classList.remove('is-active');
    gameView.classList.add('is-active');
    ensureMap();
    mapRenderer.fitView();
    checkPrivacyAndAi();
    renderGame();
  }

  function enterCalcScreen() {
    clearAiTimer();
    screen = 'calc';
    activeModal = null;
    homeView.classList.remove('is-active');
    gameView.classList.remove('is-active');
    calcView.classList.add('is-active');
    renderOverlays();
    renderCalculator();
  }

  function returnHome() {
    clearAiTimer();
    screen = 'home';
    activeModal = null;
    selectedRouteId = null;
    peekMapActive = false;
    gameView.classList.remove('is-active');
    calcView.classList.remove('is-active');
    homeView.classList.add('is-active');
    renderOverlays();
    renderHome();
  }

  function resetRestartConfirm() {
    restartConfirmActive = false;
    if (restartConfirmTimer) {
      clearTimeout(restartConfirmTimer);
      restartConfirmTimer = null;
    }
  }

  function afterStateChange({ sound = null, toast = null, toastType = 'info', publicSummary = null } = {}) {
    if (sound) audio[sound]?.();
    if (publicSummary) lastPublicMoveSummary = publicSummary;
    saveGameState(state);

    if (prevPlayerIndex !== null && state.currentPlayerIndex !== prevPlayerIndex) {
      activeTicketOverlay = null;
    }
    prevPlayerIndex = state.currentPlayerIndex;

    if (state.phase === 'game_over' && !statsRecordedForGame && state.results) {
      statsRecordedForGame = true;
      const humans = state.players
        .map((p, i) => (p.type === 'human' ? i : -1))
        .filter((i) => i >= 0);
      recordGameResult(state.results, humans);
      audio.playWin?.();
      clearGameState();
    }

    if (toast) showToast(toast, toastType, 2700);
    if (state.phase === 'initial_tickets' || (state.phase === 'playing' && state.subPhase === 'choosing_tickets')) {
      pendingTicketSelection = new Set(state.pendingTickets.map((t) => t.id));
      peekMapActive = false;
    }

    checkPrivacyAndAi();
    renderGame();
  }

  function checkPrivacyAndAi() {
    clearAiTimer();
    if (!state || state.phase === 'game_over') {
      privacyCurtainFor = null;
      return;
    }
    const cp = currentPlayer();
    if (!cp) return;

    if (cp.type === 'human' && humanCount() >= 2) {
      const switchedPlayer =
        lastHumanTurnPlayer !== null && lastHumanTurnPlayer !== state.currentPlayerIndex;
      if (switchedPlayer && (state.phase === 'initial_tickets' || state.subPhase === 'turn_start')) {
        privacyCurtainFor = state.currentPlayerIndex;
        return;
      }
      if (privacyCurtainFor === null) lastHumanTurnPlayer = state.currentPlayerIndex;
    } else if (cp.type === 'human') {
      lastHumanTurnPlayer = state.currentPlayerIndex;
      privacyCurtainFor = null;
    } else {
      privacyCurtainFor = null;
      scheduleAiStep();
    }
  }

  function scheduleAiStep() {
    clearAiTimer();
    aiTimer = setTimeout(() => {
      if (!state || screen !== 'game' || state.phase === 'game_over') return;
      const cp = currentPlayer();
      if (!cp || cp.type !== 'ai') return;

      const exp = activeExpansion();
      const map = activeMap();

      if (state.phase === 'initial_tickets') {
        const minKeep = exp.initialMinKeep ?? 2;
        const keepIds = chooseAiTickets(state, state.currentPlayerIndex, state.pendingTickets, minKeep);
        const res = keepInitialTickets(state, state.currentPlayerIndex, keepIds);
        if (res.ok) {
          afterStateChange({
            toast: `${cp.name} chose starting tickets`,
            toastType: 'info',
            publicSummary: `${cp.name} kept ${keepIds.length} starting tickets`,
          });
        }
        return;
      }

      if (state.subPhase === 'choosing_tickets') {
        const minKeep = exp.drawMinKeep ?? 1;
        const keepIds = chooseAiTickets(state, state.currentPlayerIndex, state.pendingTickets, minKeep);
        const res = keepDrawnTickets(state, keepIds);
        if (res.ok) {
          afterStateChange({
            sound: 'playCard',
            toast: `${cp.name} kept ${keepIds.length} ticket(s)`,
            publicSummary: `${cp.name} kept ${keepIds.length} new ticket(s)`,
          });
        }
        return;
      }

      const action = chooseAiAction(state);
      if (action.type === 'resolve_tunnel') {
        const pt = state.pendingTunnel;
        const route = pt ? map.routeById[pt.routeId] : null;
        const res = resolveTunnel(state, action.accept, action.extraPaymentOption);
        if (res.ok) {
          if (res.aborted) {
            const msg = `${cp.name} aborted tunnel ${route ? `${cityName(route.from)}–${cityName(route.to)}` : ''}`;
            afterStateChange({ toast: msg, toastType: 'ai', publicSummary: msg });
          } else if (route) {
            mapRenderer?.showScorePopup(route.id, `+${res.points}`, cp.colorHex, cp.colorTextHex);
            const msg = `${cp.name} cleared tunnel ${cityName(route.from)}–${cityName(route.to)} (+${res.points})`;
            afterStateChange({
              sound: 'playClaim',
              toast: res.newlyCompleted?.length > 0 ? `${msg} · Ticket done!` : msg,
              toastType: 'ai',
              publicSummary: msg,
            });
          }
        }
      } else if (action.type === 'build_station') {
        const res = buildStation(state, action.cityId, action.paymentOption);
        if (res.ok) {
          const msg = `${cp.name} built a station in ${cityName(action.cityId)}`;
          afterStateChange({ sound: 'playClaim', toast: msg, toastType: 'ai', publicSummary: msg });
        }
      } else if (action.type === 'claim_route') {
        const route = map.routeById[action.routeId];
        const res = claimRoute(state, action.routeId, action.paymentOption);
        if (res.ok) {
          if (res.pendingTunnel) {
            const msg = `${cp.name} flipped tunnel cards at ${cityName(route.from)}–${cityName(route.to)} (+${res.extraNeeded})`;
            afterStateChange({ toast: msg, toastType: 'ai', publicSummary: msg });
            return;
          }
          if (res.isBullet) {
            mapRenderer?.showScorePopup(action.routeId, `🚅+${route.length}`, '#f0c429', '#182b49');
            const msg = `${cp.name} built Bullet Line ${cityName(route.from)}–${cityName(route.to)} (+${route.length} track)`;
            afterStateChange({
              sound: 'playClaim',
              toast: res.newlyCompleted?.length > 0 ? `${msg} · Ticket done!` : msg,
              toastType: 'ai',
              publicSummary: msg,
            });
          } else {
            mapRenderer?.showScorePopup(action.routeId, `+${res.points}`, cp.colorHex, cp.colorTextHex);
            const msg = `${cp.name} claimed ${cityName(route.from)}–${cityName(route.to)} (+${res.points})`;
            afterStateChange({
              sound: 'playClaim',
              toast: res.newlyCompleted?.length > 0 ? `${msg} · Ticket done!` : msg,
              toastType: 'ai',
              publicSummary: msg,
            });
          }
        }
      } else if (action.type === 'draw_face_up') {
        const card = state.market[action.marketIndex];
        const res = drawFaceUpCard(state, action.marketIndex);
        if (res.ok) {
          const label = card === 'wild' ? 'a Locomotive' : `${COLOR_META[card].label}`;
          const flushNote = res.marketFlushed ? ' · Market flushed!' : '';
          const msg = `${cp.name} drew ${label}${flushNote}`;
          afterStateChange({
            sound: 'playCard',
            toast: msg,
            toastType: 'ai',
            publicSummary: msg,
          });
        }
      } else if (action.type === 'draw_deck') {
        const res = drawDeckCard(state);
        if (res.ok) {
          const msg = `${cp.name} drew from the deck`;
          afterStateChange({
            sound: 'playCard',
            toast: `${cp.name} drew a card`,
            toastType: 'ai',
            publicSummary: msg,
          });
        }
      } else if (action.type === 'draw_tickets') {
        const res = drawTickets(state);
        if (res.ok) {
          afterStateChange({
            sound: 'playCard',
            toast: `${cp.name} drew tickets`,
            toastType: 'ai',
            publicSummary: `${cp.name} drew tickets`,
          });
        }
      } else if (action.type === 'pass') {
        const res = passTurn(state);
        if (res.ok) {
          afterStateChange({
            toast: `${cp.name} passed`,
            publicSummary: `${cp.name} passed`,
          });
        }
      }
    }, 520);
  }

  // ===== Human Handlers =====

  function handleRouteTap(routeId) {
    if (!state || state.phase === 'game_over') return;
    if (!isHumanInteractiveTurn()) return;
    if (state.phase === 'initial_tickets' || state.subPhase === 'choosing_tickets') {
      if (!peekMapActive) showToast('Pick your tickets first', 'info', 1600);
      return;
    }
    selectedRouteId = routeId;
    expandAllClaimOptions = false;
    activeModal = 'claim';
    renderMapOverlay();
    renderOverlays();
  }

  function handleMarketCardTap(idx) {
    if (!isHumanInteractiveTurn() || state.phase !== 'playing') return;
    if (state.subPhase === 'choosing_tickets') return;
    const cp = currentPlayer();
    const card = state.market[idx];
    if (card === 'wild' && state.subPhase === 'drawing_second') {
      showToast('Pick a regular card or Deck for your 2nd card', 'info', 2200);
      return;
    }
    const res = drawFaceUpCard(state, idx);
    if (!res.ok) {
      showToast(res.error, 'error', 2000);
      return;
    }
    filterColor = null;
    const flushNote = res.marketFlushed ? ' · 3+ Locos flushed market!' : '';
    const pubLabel = card === 'wild' ? 'a Locomotive' : COLOR_META[card].label;
    if (res.turnEnded) {
      const msg = card === 'wild'
        ? `Took Locomotive — turn done${flushNote}`
        : res.marketFlushed
          ? '3+ Locos flushed market!'
          : null;
      afterStateChange({
        sound: 'playCard',
        toast: msg,
        toastType: 'info',
        publicSummary: `${cp.name} drew ${pubLabel}`,
      });
    } else {
      afterStateChange({
        sound: 'playCard',
        toast: `Pick 1 more card${flushNote}`,
        toastType: 'info',
        publicSummary: `${cp.name} drew ${pubLabel}`,
      });
    }
  }

  function handleDeckTap() {
    if (!isHumanInteractiveTurn() || state.phase !== 'playing') return;
    if (state.subPhase === 'choosing_tickets') return;
    const cp = currentPlayer();
    const res = drawDeckCard(state);
    if (!res.ok) {
      showToast(res.error, 'error', 2000);
      return;
    }
    filterColor = null;
    const label = res.drawnCard === 'wild' ? 'Wild Locomotive!' : COLOR_META[res.drawnCard].label;
    afterStateChange({
      sound: 'playCard',
      toast: res.turnEnded ? `Drew ${label}` : `Drew ${label} · pick 1 more`,
      toastType: 'success',
      publicSummary: `${cp.name} drew from the deck`,
    });
  }

  function handleDrawTicketsTap() {
    if (!isHumanInteractiveTurn() || state.phase !== 'playing') return;
    if (state.subPhase === 'drawing_second') {
      showToast('Finish drawing your 2nd card first', 'info', 2100);
      return;
    }
    if (state.subPhase !== 'turn_start') {
      showToast('Draw tickets at the start of your turn', 'error', 1900);
      return;
    }
    const res = drawTickets(state);
    if (!res.ok) {
      showToast(res.error, 'error', 1900);
      return;
    }
    filterColor = null;
    pendingTicketSelection = new Set(state.pendingTickets.map((t) => t.id));
    peekMapActive = false;
    afterStateChange({ sound: 'playCard' });
  }

  function handleConfirmTickets() {
    if (!state) return;
    const cp = currentPlayer();
    const kept = Array.from(pendingTicketSelection);
    if (state.phase === 'initial_tickets') {
      const res = keepInitialTickets(state, state.currentPlayerIndex, kept);
      if (!res.ok) {
        showToast(res.error, 'error', 2100);
        return;
      }
      peekMapActive = false;
      activeTicketOverlay = null;
      afterStateChange({
        sound: 'playTicket',
        toast: `Ready! Kept ${kept.length} tickets`,
        toastType: 'success',
        publicSummary: `${cp.name} kept ${kept.length} starting tickets`,
      });
    } else if (state.subPhase === 'choosing_tickets') {
      const res = keepDrawnTickets(state, kept);
      if (!res.ok) {
        showToast(res.error, 'error', 2100);
        return;
      }
      peekMapActive = false;
      activeTicketOverlay = null;
      const doneCount = res.newlyCompleted?.length || 0;
      afterStateChange({
        sound: 'playTicket',
        toast: doneCount > 0 ? `Already connected ${doneCount} ticket(s)!` : `Added ${kept.length} ticket(s)`,
        toastType: 'success',
        publicSummary: `${cp.name} kept ${kept.length} new ticket(s)`,
      });
    }
  }

  function handleClaimConfirm(routeId, option) {
    const cp = currentPlayer();
    const map = activeMap();
    const route = map.routeById[routeId];
    const res = claimRoute(state, routeId, option);
    if (!res.ok) {
      showToast(res.error, 'error', 2100);
      return;
    }
    activeModal = null;
    selectedRouteId = null;
    expandAllClaimOptions = false;
    filterColor = null;
    if (res.pendingTunnel) {
      afterStateChange({
        sound: 'playCard',
        toast: `Tunnel flipped ${res.tunnelRevealed.length} card(s) — needs +${res.extraNeeded} extra!`,
        toastType: 'info',
        publicSummary: `${cp.name} is resolving a tunnel at ${cityName(route.from)}–${cityName(route.to)}`,
      });
      return;
    }
    if (res.isBullet) {
      mapRenderer?.showScorePopup(routeId, `🚅+${route.length}`, '#f0c429', '#182b49');
      const pubMsg = `${cp.name} built Bullet Line ${cityName(route.from)}–${cityName(route.to)} (+${route.length} track)`;
      let msg = `Shared Bullet Line built! (+${route.length} track)`;
      if (res.newlyCompleted?.length > 0) {
        const bonus = res.newlyCompleted.reduce((s, t) => s + t.points, 0);
        msg += ` · Ticket +${bonus}!`;
        audio.playTicket?.();
      }
      afterStateChange({ sound: 'playClaim', toast: msg, toastType: 'success', publicSummary: pubMsg });
      return;
    }
    mapRenderer?.showScorePopup(routeId, `+${res.points}`, cp.colorHex, cp.colorTextHex);
    const pubMsg = `${cp.name} claimed ${cityName(route.from)}–${cityName(route.to)} (+${res.points})`;
    let msg = res.tunnelRevealed
      ? `Tunnel cleared! ${res.tunnelRevealed.length} flipped, 0 extra (+${res.points})`
      : `Claimed ${cityName(route.from)}–${cityName(route.to)} (+${res.points})`;
    if (res.newlyCompleted?.length > 0) {
      const bonus = res.newlyCompleted.reduce((s, t) => s + t.points, 0);
      msg += ` · Ticket +${bonus}!`;
      audio.playTicket?.();
    }
    afterStateChange({ sound: 'playClaim', toast: msg, toastType: 'success', publicSummary: pubMsg });
  }

  function handleTunnelResolve(accept, extraOpt = null) {
    const cp = currentPlayer();
    const pt = state.pendingTunnel;
    const map = activeMap();
    const route = pt ? map.routeById[pt.routeId] : null;
    const res = resolveTunnel(state, accept, extraOpt);
    if (!res.ok) {
      showToast(res.error, 'error', 2100);
      return;
    }
    if (res.aborted) {
      const msg = route
        ? `Tunnel aborted at ${cityName(route.from)}–${cityName(route.to)} — kept all cards`
        : 'Tunnel aborted — kept all cards';
      afterStateChange({
        toast: msg,
        toastType: 'info',
        publicSummary: `${cp.name} aborted tunnel ${route ? `${cityName(route.from)}–${cityName(route.to)}` : ''}`,
      });
      return;
    }
    if (route) {
      mapRenderer?.showScorePopup(route.id, `+${res.points}`, cp.colorHex, cp.colorTextHex);
      let msg = `Tunnel claimed ${cityName(route.from)}–${cityName(route.to)} (+${res.points})`;
      if (res.newlyCompleted?.length > 0) {
        const bonus = res.newlyCompleted.reduce((s, t) => s + t.points, 0);
        msg += ` · Ticket +${bonus}!`;
        audio.playTicket?.();
      }
      afterStateChange({
        sound: 'playClaim',
        toast: msg,
        toastType: 'success',
        publicSummary: `${cp.name} cleared tunnel ${cityName(route.from)}–${cityName(route.to)} (+${res.points})`,
      });
    }
  }

  function handleBuildStationConfirm(cityId, paymentOption) {
    const cp = currentPlayer();
    const res = buildStation(state, cityId, paymentOption);
    if (!res.ok) {
      showToast(res.error, 'error', 2100);
      return;
    }
    activeModal = null;
    selectedStationCityId = null;
    filterColor = null;
    const msg = `Station built in ${cityName(cityId)}!`;
    afterStateChange({
      sound: 'playClaim',
      toast: msg,
      toastType: 'success',
      publicSummary: `${cp.name} built a station in ${cityName(cityId)}`,
    });
  }

  function handlePassTurn() {
    const cp = currentPlayer();
    const res = passTurn(state);
    if (!res.ok) {
      showToast(res.error, 'error', 1900);
      return;
    }
    afterStateChange({ toast: 'No legal moves — passed turn', publicSummary: `${cp.name} passed` });
  }

  // ===== Home Screen =====

  function renderHome() {
    homeView.innerHTML = '';
    const saved = loadGameState();
    const curMap = getMap(selectedMapId);
    const curExp = getExpansion(curMap.id, selectedExpansionId);
    selectedExpansionId = curExp.id;

    const hero = h('div', { className: 'home-hero' }, [
      h('img', { src: './icons/icon.svg', alt: 'Iron Rails emblem', className: 'home-logo' }),
      h('h1', { className: 'home-title', textContent: 'IRON RAILS' }),
      h('p', { className: 'home-subtitle', textContent: `${curMap.name} · ${curMap.subtitle}` }),
    ]);

    const resumeCard = saved
      ? (() => {
          const sMap = getMap(saved.mapId);
          const sExp = getExpansion(sMap.id, saved.expansionId);
          return h('button', { className: 'btn btn-brass btn-resume', onClick: resumeSavedGame }, [
            h('span', { className: 'resume-main', textContent: 'Continue Match' }),
            h('span', {
              className: 'resume-sub',
              textContent: `${sMap.shortName} · ${sExp.name} · ${saved.players.length}P · Turn ${saved.turnNumber}${saved.finalRound ? ' · Final Round' : ''}`,
            }),
          ]);
        })()
      : null;

    const mapMetaTags = {
      north_america: '36 cities · Classic',
      europe: 'Ferries · Tunnels · Stations',
      japan: 'Shared Bullet Lines',
    };

    const pickerSection = h('div', { className: 'panel home-picker-section', style: { padding: '10px 12px' } }, [
      h('span', { className: 'section-label', textContent: 'Choose Map & Pack' }),
      h('div', { className: 'map-picker-grid' }, MAPS.map((m) =>
        h('button', {
          className: `map-card-btn${m.id === curMap.id ? ' is-active' : ''}`,
          'aria-pressed': String(m.id === curMap.id),
          onClick: () => {
            selectedMapId = m.id;
            selectedExpansionId = m.defaultExpansionId;
            renderHome();
          },
        }, [
          h('span', { className: 'map-card-icon', textContent: m.icon || '🗺' }),
          h('span', { className: 'map-card-title', textContent: m.name }),
          h('span', { className: 'map-card-meta', textContent: mapMetaTags[m.id] || `${m.cities.length} cities` }),
        ])
      )),
      h('div', { className: 'pack-pill-row' }, curMap.expansions.map((exp) =>
        h('button', {
          className: `pack-pill${exp.id === curExp.id ? ' is-active' : ''}`,
          'aria-pressed': String(exp.id === curExp.id),
          onClick: () => {
            selectedExpansionId = exp.id;
            renderHome();
          },
          textContent: exp.name,
        })
      )),
      h('div', { className: 'pack-summary-box', textContent: curExp.summary }),
    ]);

    const primaryCards = h('div', { className: 'mode-grid' }, [
      h('button', { className: 'mode-card', onClick: () => startNewGame(makeDefaultSeats(3, 'solo'), curMap.id, curExp.id) }, [
        h('span', { className: 'mode-icon', textContent: '🚂' }),
        h('strong', { textContent: 'Solo vs AI' }),
        h('span', { className: 'label-muted', textContent: 'You + 2 Bots' }),
      ]),
      h('button', { className: 'mode-card', onClick: () => startNewGame(makeDefaultSeats(2, 'pass'), curMap.id, curExp.id) }, [
        h('span', { className: 'mode-icon', textContent: '👥' }),
        h('strong', { textContent: 'Pass & Play' }),
        h('span', { className: 'label-muted', textContent: '2 Players Local' }),
      ]),
    ]);

    const calcCard = h('button', { className: 'calc-launch-card', onClick: enterCalcScreen }, [
      h('span', { className: 'calc-launch-icon', textContent: '🧮' }),
      h('div', { className: 'calc-launch-copy' }, [
        h('strong', { textContent: 'Board Game Score Calculator' }),
        h('span', { className: 'label-muted', textContent: 'Tally routes, tickets & bonuses for tabletop play' }),
      ]),
      h('span', { className: 'calc-launch-arrow', textContent: '›' }),
    ]);

    const customHeader = h(
      'button',
      {
        className: 'disclosure-toggle',
        onClick: () => {
          customOpen = !customOpen;
          renderHome();
        },
        'aria-expanded': String(customOpen),
      },
      [
        h('span', { textContent: `Customize Players & Difficulty (${curMap.shortName} · ${curExp.name})` }),
        h('span', { className: 'disclosure-arrow', textContent: customOpen ? '▴' : '▾' }),
      ]
    );

    const customPanel = customOpen ? renderCustomPanel() : null;

    const footerBtns = h('div', { className: 'home-footer-btns' }, [
      h('button', {
        className: 'btn btn-ghost',
        onClick: () => {
          activeModal = 'rules';
          renderOverlays();
        },
        textContent: 'Rules',
      }),
      h('button', {
        className: 'btn btn-ghost',
        onClick: () => {
          activeModal = 'stats';
          renderOverlays();
        },
        textContent: 'Stats',
      }),
      h('button', {
        className: 'btn btn-ghost',
        onClick: () => {
          prefsRef.current.soundEnabled = !prefsRef.current.soundEnabled;
          savePrefs(prefsRef.current);
          renderHome();
        },
        textContent: prefsRef.current.soundEnabled ? '🔊 On' : '🔇 Off',
      }),
    ]);

    homeView.append(
      h('div', { className: 'home-shell' }, [
        hero,
        resumeCard,
        pickerSection,
        primaryCards,
        calcCard,
        h('div', { className: 'panel disclosure-panel' }, [customHeader, customPanel]),
        footerBtns,
      ])
    );
  }

  function renderCustomPanel() {
    const countRow = h('div', { className: 'count-row' }, [
      h('span', { className: 'label-muted', textContent: 'Players' }),
      h('div', { className: 'segmented' }, [2, 3, 4, 5].map((n) =>
        h('button', {
          className: `seg-btn${setupSeats.length === n ? ' is-active' : ''}`,
          onClick: () => {
            while (setupSeats.length < n) {
              const idx = setupSeats.length;
              setupSeats.push({
                name: DEFAULT_NAMES[idx] || `Player ${idx + 1}`,
                type: 'ai',
                difficulty: 'standard',
                colorId: PLAYER_COLORS[idx % PLAYER_COLORS.length].id,
              });
            }
            if (setupSeats.length > n) setupSeats.length = n;
            renderHome();
          },
          textContent: String(n),
        })
      )),
    ]);

    const seatList = h('div', { className: 'seat-list' }, setupSeats.map((seat, idx) => {
      const colorObj = PLAYER_COLORS.find((c) => c.id === seat.colorId) || PLAYER_COLORS[idx];
      return h('div', { className: 'seat-row' }, [
        h('button', {
          className: 'seat-color-btn',
          style: { backgroundColor: colorObj.hex },
          'aria-label': `Change color for ${seat.name}`,
          onClick: () => {
            const curIdx = PLAYER_COLORS.findIndex((c) => c.id === seat.colorId);
            seat.colorId = PLAYER_COLORS[(curIdx + 1) % PLAYER_COLORS.length].id;
            renderHome();
          },
        }),
        h('input', {
          type: 'text',
          className: 'seat-name',
          value: seat.name,
          maxLength: 16,
          'aria-label': `Player ${idx + 1} name`,
          onInput: (e) => { seat.name = e.target.value; },
        }),
        h('select', {
          className: 'seat-select',
          'aria-label': `Player ${idx + 1} type`,
          onChange: (e) => {
            const val = e.target.value;
            if (val === 'human') seat.type = 'human';
            else {
              seat.type = 'ai';
              seat.difficulty = val;
            }
          },
        }, [
          h('option', { value: 'human', selected: seat.type === 'human', textContent: 'Human' }),
          h('option', { value: 'easy', selected: seat.type === 'ai' && seat.difficulty === 'easy', textContent: 'AI · Easy' }),
          h('option', { value: 'standard', selected: seat.type === 'ai' && seat.difficulty === 'standard', textContent: 'AI · Std' }),
          h('option', { value: 'hard', selected: seat.type === 'ai' && seat.difficulty === 'hard', textContent: 'AI · Hard' }),
        ]),
      ]);
    }));

    return h('div', { className: 'custom-inner' }, [
      countRow,
      seatList,
      h('button', {
        className: 'btn btn-primary btn-block',
        onClick: () => startNewGame(setupSeats, selectedMapId, selectedExpansionId),
        textContent: `Start ${getMap(selectedMapId).shortName} Match`,
      }),
    ]);
  }

  // ===== In-Game Rendering =====

  function renderGame() {
    if (!state) return;
    renderTopBar();
    renderMapControls();
    renderTray();
    renderMapOverlay();
    renderPeekBar();
    renderOverlays();

    if (state.finalRound && state.phase === 'playing') {
      finalBannerEl.textContent = `FINAL ROUND · ${state.finalTurnsRemaining} turn${state.finalTurnsRemaining === 1 ? '' : 's'} left`;
      finalBannerEl.classList.add('is-visible');
    } else {
      finalBannerEl.classList.remove('is-visible');
    }

    filterPillEl.innerHTML = '';
    if (filterColor) {
      const meta = COLOR_META[filterColor];
      filterPillEl.append(
        h('button', {
          className: 'filter-pill',
          onClick: () => {
            filterColor = null;
            renderGame();
          },
        }, [
          h('span', { className: 'filter-dot', style: { backgroundColor: meta.hex } }),
          h('span', { textContent: `${meta.symbol} ${meta.label} only  ✕` }),
        ])
      );
    }
  }

  function renderTopBar() {
    topBarEl.innerHTML = '';
    const cp = currentPlayer();
    if (!cp) return;
    const map = activeMap();

    const activePill = h('button', {
      className: 'player-pill is-active',
      onClick: () => {
        activeModal = 'scoreboard';
        renderOverlays();
      },
      title: 'Scoreboard & Move Log',
    }, [
      h('span', { className: 'p-swatch', style: { backgroundColor: cp.colorHex } }),
      h('span', { className: 'p-name', textContent: cp.name }),
      h('span', { className: 'p-meta', textContent: `🚂${cp.trains}` }),
      h('span', { className: 'p-score', textContent: `${cp.score}` }),
    ]);

    const extraChips = [];
    if (map.stationsEnabled) {
      extraChips.push(
        h('span', {
          className: 'topbar-meta-chip',
          title: `${cp.name} has ${cp.stationsLeft} station(s) left (+4 pts each if unused)`,
          textContent: `🏛${cp.stationsLeft}`,
        })
      );
    }
    if (map.bulletEnabled) {
      extraChips.push(
        h('span', {
          className: 'topbar-meta-chip',
          title: `${state.bulletTrainsLeft} shared Bullet cars left · ${cp.name} contributed ${cp.bulletContribution || 0}`,
          textContent: `🚅${state.bulletTrainsLeft} · ★${cp.bulletContribution || 0}`,
        })
      );
    }

    const rivals = h('div', { className: 'rivals-strip' }, state.players.map((p, idx) => {
      if (idx === state.currentPlayerIndex) return null;
      return h('button', {
        className: 'rival-chip',
        onClick: () => {
          activeModal = 'scoreboard';
          renderOverlays();
        },
        title: `${p.name}: ${p.score} pts, ${p.trains} trains`,
      }, [
        h('span', { className: 'p-swatch', style: { backgroundColor: p.colorHex } }),
        h('span', { textContent: `${p.score}` }),
        h('span', { className: 'r-trains', textContent: `·${p.trains}` }),
      ]);
    }));

    const menuBtn = h('button', {
      className: 'hud-icon-btn',
      onClick: () => {
        resetRestartConfirm();
        activeModal = 'menu';
        renderOverlays();
      },
      'aria-label': 'Menu',
      textContent: '⋯',
    });

    topBarEl.append(activePill, ...extraChips, rivals, menuBtn);
  }

  function renderMapControls() {
    resetZoomWrapEl.innerHTML = '';
    resetZoomWrapEl.append(
      h('button', {
        className: 'reset-zoom-btn',
        onClick: () => mapRenderer?.fitView(),
        'aria-label': 'Reset map zoom',
        textContent: 'Reset Zoom',
      })
    );

    mapControlsEl.innerHTML = '';
    const prefs = prefsRef.current;
    mapControlsEl.append(
      h('button', {
        className: 'map-fab',
        onClick: () => mapRenderer?.zoomIn(),
        'aria-label': 'Zoom in',
        textContent: '+',
      }),
      h('button', {
        className: 'map-fab',
        onClick: () => mapRenderer?.zoomOut(),
        'aria-label': 'Zoom out',
        textContent: '−',
      }),
      h('button', {
        className: `map-fab map-fab-sm${prefs.highlightClaimable ? ' is-on' : ''}`,
        onClick: () => {
          prefs.highlightClaimable = !prefs.highlightClaimable;
          syncPrefsAndRefresh();
        },
        title: 'Highlight claimable routes',
        'aria-label': 'Toggle claimable route glow',
        textContent: '✦',
      })
    );
  }

  function renderMapOverlay() {
    if (!mapRenderer || !state) return;
    const cp = currentPlayer();
    const exp = activeExpansion();
    const legal =
      state.phase === 'playing' &&
      state.subPhase === 'turn_start' &&
      cp?.type === 'human' &&
      privacyCurtainFor === null
        ? new Set(getLegalRouteIds(state, state.currentPlayerIndex))
        : new Set();

    const completedSet = new Set(cp?.completedTicketIds || []);
    let highlightedTickets = [];
    if (
      (state.phase === 'initial_tickets' || state.subPhase === 'choosing_tickets') &&
      cp?.type === 'human' &&
      privacyCurtainFor === null
    ) {
      const playerRoutes = getPlayerEffectiveRoutes(state, state.currentPlayerIndex);
      highlightedTickets = state.pendingTickets.map((t) => ({
        ...t,
        _completed: completedSet.has(t.id) || isTicketCompleted(t, playerRoutes),
      }));
    } else if (activeTicketOverlay) {
      highlightedTickets = [{
        ...activeTicketOverlay,
        _completed: completedSet.has(activeTicketOverlay.id),
      }];
    }

    const longestIds = new Set();
    if (state.phase === 'game_over' && state.results) {
      for (const s of state.results.standings) {
        if (s.hasLongestPath) {
          for (const rid of s.longestPathRouteIds) longestIds.add(rid);
        }
      }
    }

    const lastClaimedId = state.lastAction?.type === 'claim_route' ? state.lastAction.routeId : null;
    mapRenderer.update({
      state,
      legalRouteIds: legal,
      filterColor,
      highlightedTickets,
      longestPathRouteIds: longestIds,
      selectedRouteId,
      lastClaimedRouteId: lastClaimedId,
      bigCityIds: exp.bigCityIds || [],
    });
  }

  function renderTray() {
    trayEl.innerHTML = '';
    if (!state) return;
    trayEl.classList.toggle('is-collapsed', trayCollapsed);
    trayEl.classList.toggle('is-hidden', Boolean(peekMapActive));
    if (peekMapActive) return;

    const cp = currentPlayer();
    const exp = activeExpansion();
    const isHuman = isHumanInteractiveTurn();
    const isAiThinking = !isHuman && cp?.type === 'ai' && state.phase !== 'game_over';

    let promptText = '';
    let promptClass = 'tray-status';
    if (state.phase === 'game_over') {
      const standings = state.results?.standings || [];
      const winnerIndices = state.results?.winnerIndices || [];
      const winner = standings[0];
      const winnerNames = standings
        .filter((s) => winnerIndices.includes(s.playerIndex))
        .map((s) => s.name);
      promptText = winnerNames.length > 1
        ? `Tie: ${winnerNames.join(' & ')} · ${winner?.totalScore ?? 0} pts`
        : `Winner: ${winnerNames[0] || winner?.name || ''} · ${winner?.totalScore ?? 0} pts`;
      promptClass += ' is-accent';
    } else if (isAiThinking) {
      promptText = `${cp.name} is taking a turn…`;
      promptClass += ' is-waiting';
    } else if (state.phase === 'initial_tickets') {
      promptText = `Pick your starting tickets (keep ${exp.initialMinKeep ?? 2}+)`;
    } else if (state.subPhase === 'choosing_tickets') {
      promptText = `Pick new tickets (keep ${exp.drawMinKeep ?? 1}+)`;
    } else if (state.subPhase === 'resolving_tunnel') {
      promptText = `Tunnel flipped! Pay +${state.pendingTunnel?.extraNeeded || 0} or abort`;
      promptClass += ' is-accent';
    } else if (state.subPhase === 'drawing_second') {
      promptText = 'Draw 1 more card (no face-up Loco)';
      promptClass += ' is-accent';
    } else {
      promptText = prefsRef.current.highlightClaimable
        ? 'Tap a glowing route, or draw 2 cards'
        : 'Tap a route, or draw 2 cards';
    }

    const completedCount = cp?.completedTicketIds?.length || 0;
    const totalTickets = cp?.tickets?.length || 0;
    const canPass = isHuman && state.phase === 'playing' && !hasAnyLegalMove(state);

    // Collapsible tray header with grabber + Play/Tickets switcher
    const header = h('div', { className: 'tray-header' }, [
      h('button', {
        className: 'tray-collapse-btn',
        onClick: () => {
          trayCollapsed = !trayCollapsed;
          renderTray();
        },
        'aria-label': trayCollapsed ? 'Expand tray' : 'Collapse tray',
      }, [
        h('span', { className: 'grab-handle' }),
        h('span', { className: promptClass }, [
          isAiThinking ? h('span', { className: 'ai-pulse-dot', 'aria-hidden': 'true' }) : null,
          promptText,
        ]),
      ]),
      h('div', { className: 'tray-tabs' }, [
        h('button', {
          className: `tray-tab${trayTab === 'play' && !trayCollapsed ? ' is-active' : ''}`,
          onClick: () => {
            trayTab = 'play';
            trayCollapsed = false;
            renderTray();
          },
          textContent: 'Cards',
        }),
        h('button', {
          className: `tray-tab${trayTab === 'tickets' && !trayCollapsed ? ' is-active' : ''}`,
          onClick: () => {
            trayTab = 'tickets';
            trayCollapsed = false;
            renderTray();
          },
          textContent: `Tickets ${completedCount}/${totalTickets}`,
        }),
        state.phase === 'game_over' && inspectBoardMode
          ? h('button', {
              className: 'btn btn-xs btn-brass',
              onClick: () => {
                inspectBoardMode = false;
                renderOverlays();
              },
              textContent: 'Scores',
            })
          : null,
        h('button', {
          className: 'tray-chevron',
          onClick: () => {
            trayCollapsed = !trayCollapsed;
            renderTray();
          },
          'aria-label': trayCollapsed ? 'Show tray' : 'Hide tray',
          textContent: trayCollapsed ? '▴' : '▾',
        }),
      ]),
    ]);

    trayEl.append(header);
    if (trayCollapsed) return;

    const body = h('div', { className: 'tray-body' });
    if (canPass) {
      body.append(
        h('button', {
          className: 'btn btn-brass btn-block tray-pass-btn',
          onClick: handlePassTurn,
          textContent: 'No Legal Moves — Pass Turn',
        })
      );
    }

    if (trayTab === 'tickets') {
      body.append(renderTrayTicketsTab(cp));
    } else {
      body.append(renderTrayPlayTab(cp, isHuman));
    }
    trayEl.append(body);
  }

  function renderTrayPlayTab(cp, isHuman) {
    const map = activeMap();
    const exp = activeExpansion();
    const wrap = h('div', { className: 'play-tab' });
    const canDrawAny =
      isHuman &&
      state.phase === 'playing' &&
      state.subPhase !== 'choosing_tickets' &&
      state.subPhase !== 'resolving_tunnel';

    // 5-card market + deck + tickets button (+ Station button on Europe)
    const marketRow = h('div', { className: `market-strip${map.stationsEnabled ? ' has-station' : ''}` });
    for (let i = 0; i < 5; i += 1) {
      const card = state.market[i];
      if (!card) {
        marketRow.append(h('div', { className: 'm-card is-empty', textContent: '—' }));
        continue;
      }
      const meta = COLOR_META[card];
      const blockedWild = card === 'wild' && state.subPhase === 'drawing_second';
      const showFullTurnTag = card === 'wild' && state.subPhase === 'turn_start' && canDrawAny;
      const ariaDisabled = !canDrawAny || blockedWild;
      const shortCode = meta.short || meta.label.slice(0, 3).toUpperCase();
      marketRow.append(
        h('button', {
          className: `m-card${card === 'wild' ? ' is-wild' : ''}${ariaDisabled ? ' is-disabled' : ''}`,
          style: card === 'wild' ? null : { backgroundColor: meta.hex, color: meta.textHex, borderColor: meta.dark },
          'aria-disabled': ariaDisabled ? 'true' : null,
          onClick: () => {
            if (!canDrawAny) return;
            handleMarketCardTap(i);
          },
          'aria-label': `Draw ${meta.label}${showFullTurnTag ? ' (counts as full turn)' : ''}`,
        }, [
          h('span', { className: 'm-card-sym', textContent: meta.symbol }),
          h('span', { className: 'm-card-lbl', textContent: shortCode }),
          showFullTurnTag ? h('span', { className: 'm-card-subtag', textContent: '1=TURN' }) : null,
        ])
      );
    }

    const willReshuffle = state.trainDeck.length === 0 && state.discardPile.length > 0;
    const deckDisabled = !canDrawAny || (state.trainDeck.length === 0 && state.discardPile.length === 0);
    marketRow.append(
      h('button', {
        className: `m-card m-deck${deckDisabled ? ' is-disabled' : ''}`,
        'aria-disabled': deckDisabled ? 'true' : null,
        onClick: () => {
          if (deckDisabled) return;
          handleDeckTap();
        },
        title: willReshuffle ? 'Reshuffle discard pile and draw' : 'Draw blind card from deck',
      }, [
        h('span', { className: 'm-card-lbl', textContent: willReshuffle ? 'SHFL' : 'DECK' }),
        h('span', { className: 'm-card-count', textContent: willReshuffle ? '↻' : `${state.trainDeck.length}` }),
      ])
    );

    const tktBlockedMidDraw = isHuman && state.phase === 'playing' && state.subPhase === 'drawing_second';
    const tktDisabled = !isHuman || state.phase !== 'playing' || state.subPhase !== 'turn_start' || state.ticketDeck.length === 0;
    marketRow.append(
      h('button', {
        className: `m-card m-tickets${tktDisabled ? ' is-disabled' : ''}`,
        'aria-disabled': tktDisabled ? 'true' : null,
        onClick: () => {
          if (!isHuman || state.phase !== 'playing') return;
          if (tktBlockedMidDraw) {
            handleDrawTicketsTap();
            return;
          }
          if (tktDisabled) return;
          handleDrawTicketsTap();
        },
        title: `Draw ${exp.drawCount || 3} destination tickets`,
      }, [
        h('span', { className: 'm-card-lbl', textContent: 'TKTS' }),
        h('span', { className: 'm-card-count', textContent: `${state.ticketDeck.length}` }),
      ])
    );

    if (map.stationsEnabled) {
      const legalCities =
        isHuman && state.phase === 'playing' && state.subPhase === 'turn_start'
          ? getLegalStationCityIds(state, state.currentPlayerIndex)
          : [];
      const stnCost = cp ? getStationCost(cp) : 1;
      const stnDisabled = !isHuman || state.phase !== 'playing' || state.subPhase !== 'turn_start' || legalCities.length === 0;
      marketRow.append(
        h('button', {
          className: `m-card action-btn-station${stnDisabled ? ' is-disabled' : ''}`,
          'aria-disabled': stnDisabled ? 'true' : null,
          onClick: () => {
            if (stnDisabled) {
              if (cp && (cp.stationsLeft || 0) <= 0) showToast('No stations left to build', 'info', 1800);
              else if (cp && getStationPaymentOptions(cp.hand, cp).length === 0) {
                showToast(`Need ${stnCost} matching card(s) to build a station`, 'info', 2000);
              }
              return;
            }
            selectedStationCityId = null;
            activeModal = 'station';
            renderOverlays();
          },
          title: `Build Train Station (${cp?.stationsLeft || 0} left · costs ${stnCost} matching card(s))`,
        }, [
          h('span', { className: 'm-card-lbl', textContent: '🏛STN' }),
          h('span', { className: 'm-card-count', textContent: `${cp?.stationsLeft || 0}·${stnCost}c` }),
        ])
      );
    }

    // Hand strip (tap any color to highlight matching routes)
    const handRow = h('div', { className: 'hand-strip' });
    if (cp?.type === 'human' && privacyCurtainFor === null) {
      const counts = countHand(cp.hand);
      let any = false;
      for (const c of [...TRAIN_COLORS, 'wild']) {
        const n = counts[c] || 0;
        if (n === 0) continue;
        any = true;
        const meta = COLOR_META[c];
        const active = filterColor === c;
        handRow.append(
          h('button', {
            className: `h-chip${c === 'wild' ? ' is-wild' : ''}${active ? ' is-selected' : ''}`,
            style: c === 'wild' ? null : { backgroundColor: meta.hex, color: meta.textHex, borderColor: active ? '#f8d26c' : meta.dark },
            onClick: () => {
              filterColor = filterColor === c ? null : c;
              renderGame();
            },
            title: `Highlight ${meta.label} routes`,
          }, [
            h('span', { className: 'h-sym', textContent: meta.symbol }),
            h('span', { className: 'h-cnt', textContent: `${n}` }),
          ])
        );
      }
      if (!any) {
        handRow.append(h('span', { className: 'label-muted', textContent: 'No cards yet — tap above to draw' }));
      }
    } else if (cp?.type === 'ai') {
      handRow.append(
        h('span', { className: 'label-muted', textContent: `${cp.name} holds ${cp.hand.length} cards · ${cp.tickets.length} tickets` })
      );
    }

    wrap.append(marketRow, handRow);
    return wrap;
  }

  function renderTrayTicketsTab(cp) {
    if (!cp || cp.type !== 'human' || privacyCurtainFor !== null) {
      return h('div', { className: 'label-muted tray-empty', textContent: 'Secret tickets are hidden during AI turns.' });
    }
    if (cp.tickets.length === 0) {
      return h('div', { className: 'label-muted tray-empty', textContent: 'No destination tickets yet.' });
    }
    const completedSet = new Set(cp.completedTicketIds || []);
    return h('div', { className: 'tray-ticket-scroll' }, cp.tickets.map((t) => {
      const done = completedSet.has(t.id);
      const selected = activeTicketOverlay?.id === t.id;
      return h('button', {
        className: `mini-ticket${done ? ' is-done' : ''}${selected ? ' is-selected' : ''}`,
        onClick: () => {
          activeTicketOverlay = selected ? null : t;
          if (activeTicketOverlay) mapRenderer?.focusCities([t.from, t.to]);
          renderMapOverlay();
          renderTray();
        },
      }, [
        h('span', { className: 'mt-status', textContent: done ? '✓' : '◎' }),
        t.isLong ? h('span', { className: 'ticket-long-badge', textContent: 'LONG' }) : null,
        h('span', { className: 'mt-route', textContent: `${cityName(t.from)} → ${cityName(t.to)}` }),
        h('span', { className: `mt-pts${done ? ' is-done' : ''}`, textContent: done ? `+${t.points}` : `${t.points}` }),
      ]);
    }));
  }

  function renderPeekBar() {
    peekBarEl.innerHTML = '';
    const isTicketPhase =
      state && isHumanInteractiveTurn() && (state.phase === 'initial_tickets' || state.subPhase === 'choosing_tickets');
    if (isTicketPhase && peekMapActive) {
      peekBarEl.classList.add('is-visible');
      peekBarEl.append(
        h('span', { className: 'peek-text', textContent: 'Previewing ticket cities on map' }),
        h('button', {
          className: 'btn btn-brass btn-xs',
          onClick: () => {
            peekMapActive = false;
            renderTray();
            renderOverlays();
            renderPeekBar();
          },
          textContent: 'Back to Tickets',
        })
      );
    } else {
      peekBarEl.classList.remove('is-visible');
    }
  }

  // ===== Modals & Sheets =====

  function renderOverlays() {
    overlayLayerEl.innerHTML = '';

    if (screen === 'game' && state && privacyCurtainFor !== null) {
      const p = state.players[privacyCurtainFor];
      gameView.setAttribute('aria-hidden', 'true');
      overlayLayerEl.append(
        h('div', { className: 'curtain-backdrop' }, [
          h('div', { className: 'curtain-card' }, [
            h('span', {
              className: 'curtain-badge',
              style: { backgroundColor: p.colorHex, color: p.colorTextHex || '#ffffff' },
              textContent: p.name,
            }),
            h('h2', { textContent: `Pass to ${p.name}` }),
            lastPublicMoveSummary
              ? h('p', { className: 'curtain-last-move', textContent: `Last move: ${lastPublicMoveSummary}` })
              : null,
            h('p', { className: 'label-muted', textContent: 'Hand the phone over before revealing secret cards and tickets.' }),
            h('button', {
              className: 'btn btn-brass btn-block',
              onClick: () => {
                privacyCurtainFor = null;
                lastHumanTurnPlayer = state.currentPlayerIndex;
                audio.playTurn?.();
                renderGame();
              },
              textContent: `I’m ${p.name}`,
            }),
          ]),
        ])
      );
      return;
    }

    if (
      screen === 'game' &&
      state &&
      isHumanInteractiveTurn() &&
      state.phase === 'playing' &&
      state.subPhase === 'resolving_tunnel' &&
      state.pendingTunnel
    ) {
      gameView.setAttribute('aria-hidden', 'true');
      overlayLayerEl.append(renderTunnelResolutionModal());
      return;
    }

    if (
      screen === 'game' &&
      state &&
      isHumanInteractiveTurn() &&
      (state.phase === 'initial_tickets' || state.subPhase === 'choosing_tickets') &&
      !peekMapActive &&
      !activeModal
    ) {
      gameView.setAttribute('aria-hidden', 'true');
      overlayLayerEl.append(renderTicketSelectionModal());
      return;
    }

    if (screen === 'game' && state?.phase === 'game_over' && !inspectBoardMode && !activeModal) {
      gameView.setAttribute('aria-hidden', 'true');
      overlayLayerEl.append(renderGameOverModal());
      return;
    }

    if (!activeModal) {
      gameView.removeAttribute('aria-hidden');
      return;
    }

    const close = () => {
      resetRestartConfirm();
      activeModal = null;
      selectedRouteId = null;
      selectedStationCityId = null;
      expandAllClaimOptions = false;
      renderMapOverlay();
      renderOverlays();
    };

    let content = null;
    if (activeModal === 'claim') content = renderClaimSheet(close);
    else if (activeModal === 'station') content = renderStationModal(close);
    else if (activeModal === 'scoreboard') content = renderScoreboardModal(close);
    else if (activeModal === 'menu') content = renderMenuModal(close);
    else if (activeModal === 'rules') content = renderRulesModal(close);
    else if (activeModal === 'stats') content = renderStatsModal(close);

    if (content) {
      gameView.setAttribute('aria-hidden', 'true');
      const backdrop = h(
        'div',
        {
          className: `modal-backdrop${activeModal === 'claim' ? ' is-sheet' : ''}`,
          onClick: (e) => {
            if (e.target === backdrop) close();
          },
        },
        content
      );
      overlayLayerEl.append(backdrop);
    } else {
      gameView.removeAttribute('aria-hidden');
    }
  }

  function renderTicketSelectionModal() {
    const exp = activeExpansion();
    const isInitial = state.phase === 'initial_tickets';
    const rawMinKeep = isInitial ? (exp.initialMinKeep ?? 2) : (exp.drawMinKeep ?? 1);
    const minKeep = Math.min(rawMinKeep, state.pendingTickets.length);
    const cp = currentPlayer();
    const keptCount = pendingTicketSelection.size;
    const playerRoutes = getPlayerEffectiveRoutes(state, state.currentPlayerIndex);

    const list = h('div', { className: 'ticket-list' }, state.pendingTickets.map((t, idx) => {
      const selected = pendingTicketSelection.has(t.id);
      const alreadyDone = !isInitial && isTicketCompleted(t, playerRoutes);
      return h('button', {
        className: `ticket-card${selected ? ' is-selected' : ''}${alreadyDone ? ' is-done' : ''}`,
        onClick: () => {
          if (selected) pendingTicketSelection.delete(t.id);
          else pendingTicketSelection.add(t.id);
          renderOverlays();
        },
      }, [
        h('div', { className: 't-route' }, [
          h('span', { className: 't-check', textContent: selected ? '✓' : '' }),
          h('span', { className: `t-num${alreadyDone ? ' is-done' : ''}`, textContent: String(idx + 1) }),
          t.isLong ? h('span', { className: 'ticket-long-badge', textContent: 'LONG' }) : null,
          h('span', { className: 't-cities', textContent: `${cityName(t.from)} → ${cityName(t.to)}` }),
          alreadyDone ? h('span', { className: 't-done-badge', textContent: 'Already done!' }) : null,
        ]),
        h('span', { className: `t-pts${alreadyDone ? ' is-done' : ''}`, textContent: `+${t.points}` }),
      ]);
    }));

    const removedNote =
      isInitial && exp.unkeptInitialToBottom === false
        ? h('p', { className: 'label-muted', textContent: 'Unkept starting tickets are removed from the game.' })
        : null;

    return h('div', { className: 'modal-backdrop' }, [
      h('div', { className: 'modal-card' }, [
        h('div', { className: 'modal-head' }, [
          h('div', {}, [
            h('h2', { textContent: isInitial ? 'Choose Starting Routes' : 'New Destination Tickets' }),
            h('p', { className: 'label-muted', textContent: `${cp.name} · Keep at least ${minKeep} (uncompleted lose points at end)` }),
          ]),
          h('button', {
            className: 'btn btn-xs btn-ghost',
            onClick: () => {
              peekMapActive = true;
              renderTray();
              renderOverlays();
              renderPeekBar();
            },
            textContent: 'Peek Map',
          }),
        ]),
        removedNote,
        list,
        h('button', {
          className: 'btn btn-brass btn-block',
          disabled: keptCount < minKeep,
          onClick: handleConfirmTickets,
          textContent: `Keep ${keptCount} Ticket${keptCount === 1 ? '' : 's'}`,
        }),
      ]),
    ]);
  }

  function renderTunnelResolutionModal() {
    const pt = state.pendingTunnel;
    const map = activeMap();
    const route = map.routeById[pt.routeId];
    const baseColor = pt.chosen.baseColor;

    const revealedRow = h(
      'div',
      { className: 'tunnel-reveal-row' },
      pt.revealed.map((card) => {
        const meta = COLOR_META[card];
        const isMatch = baseColor === 'wild' ? card === 'wild' : (card === baseColor || card === 'wild');
        return h(
          'div',
          {
            className: `tunnel-card-chip${card === 'wild' ? ' is-wild' : ''}${isMatch ? ' is-match' : ''}`,
            style: card === 'wild' ? null : { backgroundColor: meta.hex, color: meta.textHex, borderColor: meta.dark },
          },
          [
            h('span', { style: { fontSize: '18px' }, textContent: meta.symbol }),
            h('span', { textContent: meta.short || meta.label }),
            isMatch ? h('span', { className: 'tunnel-match-tag', textContent: 'MATCH' }) : null,
          ]
        );
      })
    );

    const extraBtns = [];
    if (pt.extraPaymentOptions.length > 0) {
      for (const opt of pt.extraPaymentOptions) {
        const baseMeta = COLOR_META[opt.baseColor];
        const labelParts = [];
        if (opt.colorCount > 0) labelParts.push(`${opt.colorCount} ${baseMeta.short || baseMeta.label}`);
        if (opt.wildCount > 0) labelParts.push(`${opt.wildCount} Loco`);
        extraBtns.push(
          h('button', {
            className: 'btn payment-btn',
            onClick: () => handleTunnelResolve(true, opt),
          }, [
            renderMiniCardStack(opt.baseColor, opt.colorCount, opt.wildCount),
            h('span', { className: 'pay-text', textContent: `Pay +${pt.extraNeeded} & Claim (${labelParts.join(' + ')})` }),
          ])
        );
      }
    } else {
      extraBtns.push(
        h('div', {
          className: 'sheet-notice',
          textContent: `You do not have ${pt.extraNeeded} extra matching card(s) to finish this tunnel.`,
        })
      );
    }

    extraBtns.push(
      h('button', {
        className: 'btn btn-danger btn-block',
        onClick: () => handleTunnelResolve(false),
        textContent: 'Abort Tunnel (Keep All Cards & End Turn)',
      })
    );

    return h('div', { className: 'modal-backdrop' }, [
      h('div', { className: 'modal-card' }, [
        h('div', { className: 'modal-head' }, [
          h('div', {}, [
            h('h2', { textContent: `Tunnel Check · ${cityName(route.from)} ↔ ${cityName(route.to)}` }),
            h('p', { className: 'label-muted', textContent: `Flipped ${pt.revealed.length} card(s) · Requires +${pt.extraNeeded} extra card(s)` }),
          ]),
        ]),
        revealedRow,
        h('div', { className: 'payment-list' }, extraBtns),
      ]),
    ]);
  }

  function renderStationModal(close) {
    const map = activeMap();
    const cp = currentPlayer();
    const cost = getStationCost(cp);
    const legalCities = getLegalStationCityIds(state, state.currentPlayerIndex);
    const payOpts = getStationPaymentOptions(cp.hand, cp);

    const incompleteEndpoints = new Set();
    const doneSet = new Set(cp.completedTicketIds || []);
    for (const t of cp.tickets) {
      if (!doneSet.has(t.id)) {
        incompleteEndpoints.add(t.from);
        incompleteEndpoints.add(t.to);
      }
    }

    const cityScore = (cid) => {
      const touchesOpp = map.routes.some(
        (r) =>
          (r.from === cid || r.to === cid) &&
          state.claimedBy[r.id] !== undefined &&
          state.claimedBy[r.id] !== state.currentPlayerIndex &&
          !state.bulletBuiltByRoute?.[r.id]
      );
      const nearTicket = incompleteEndpoints.has(cid);
      return (nearTicket && touchesOpp ? 3 : touchesOpp ? 2 : nearTicket ? 1 : 0);
    };

    const sortedCities = legalCities
      .slice()
      .sort((a, b) => cityScore(b) - cityScore(a) || cityName(a).localeCompare(cityName(b)));

    if (!selectedStationCityId || !legalCities.includes(selectedStationCityId)) {
      selectedStationCityId = sortedCities[0] || null;
    }

    const cityGrid = h(
      'div',
      { className: 'station-city-grid' },
      sortedCities.map((cid) => {
        const rec = cityScore(cid) >= 1;
        return h('button', {
          className: `station-city-btn${selectedStationCityId === cid ? ' is-selected' : ''}`,
          onClick: () => {
            selectedStationCityId = cid;
            renderOverlays();
          },
        }, [
          h('span', { textContent: cityName(cid) }),
          rec ? h('span', { className: 'station-rec-tag', textContent: cityScore(cid) === 3 ? 'Best' : 'Near ticket' }) : null,
        ]);
      })
    );

    const payBtns = selectedStationCityId
      ? payOpts.map((opt) => {
          const baseMeta = COLOR_META[opt.baseColor];
          const labelParts = [];
          if (opt.colorCount > 0) labelParts.push(`${opt.colorCount} ${baseMeta.short || baseMeta.label}`);
          if (opt.wildCount > 0) labelParts.push(`${opt.wildCount} Loco`);
          return h('button', {
            className: 'btn payment-btn',
            onClick: () => handleBuildStationConfirm(selectedStationCityId, opt),
          }, [
            renderMiniCardStack(opt.baseColor, opt.colorCount, opt.wildCount),
            h('span', {
              className: 'pay-text',
              textContent: `Build in ${cityName(selectedStationCityId)} (${labelParts.join(' + ')})`,
            }),
          ]);
        })
      : [h('div', { className: 'sheet-notice', textContent: 'No unoccupied cities available.' })];

    const stationNum = Math.min(3, (map.maxStations || 3) - (cp.stationsLeft || 0) + 1);
    return h('div', { className: 'modal-card' }, [
      h('div', { className: 'modal-head' }, [
        h('div', {}, [
          h('h2', { textContent: 'Build Train Station' }),
          h('p', {
            className: 'label-muted',
            textContent: `Station #${stationNum}: costs ${cost} matching card(s) · ${cp.stationsLeft} left (+4 pts each unused)`,
          }),
        ]),
        h('button', { className: 'btn btn-xs btn-ghost modal-close-btn', onClick: close, 'aria-label': 'Close', textContent: '✕' }),
      ]),
      h('div', { className: 'claim-rule-callout', textContent: 'Each station lets you borrow 1 connected opponent route at end-of-game strictly for completing Destination Tickets (never for Longest Path).' }),
      cityGrid,
      h('div', { className: 'payment-list' }, payBtns),
    ]);
  }

  function renderMiniCardStack(baseColor, colorCount, wildCount) {
    const pills = [];
    const baseMeta = COLOR_META[baseColor];
    for (let i = 0; i < colorCount; i += 1) {
      pills.push(
        h('span', {
          className: 'mini-card-pip',
          style: { backgroundColor: baseMeta.hex, color: baseMeta.textHex },
          textContent: baseMeta.symbol,
        })
      );
    }
    for (let i = 0; i < wildCount; i += 1) {
      pills.push(h('span', { className: 'mini-card-pip is-wild', textContent: '✦' }));
    }
    return h('div', { className: 'mini-card-stack' }, pills);
  }

  function renderClaimSheet(close) {
    const map = activeMap();
    const route = map.routeById[selectedRouteId];
    if (!route) return null;
    const cp = currentPlayer();
    const ownerIdx = state.claimedBy[route.id];
    const meta = COLOR_META[route.color];
    const pts = ROUTE_POINTS[route.length] || 0;
    const asBullet = isRouteClaimableAsBullet(state, route);
    const builtAsBullet = Boolean(state.bulletBuiltByRoute?.[route.id]);

    // Preview which uncompleted tickets claiming this route would complete (including Station borrowing)
    const completesNow = [];
    if (ownerIdx === undefined && cp && cp.type === 'human') {
      const completedSet = new Set(cp.completedTicketIds || []);
      const hypotheticalState = {
        ...state,
        claimedBy: { ...state.claimedBy, [route.id]: state.currentPlayerIndex },
        bulletBuiltByRoute: asBullet
          ? { ...state.bulletBuiltByRoute, [route.id]: true }
          : state.bulletBuiltByRoute,
      };
      const hypEval = evaluatePlayerTickets(hypotheticalState, state.currentPlayerIndex);
      for (const t of hypEval.completedTickets) {
        if (!completedSet.has(t.id)) {
          completesNow.push(t);
        }
      }
    }

    const callouts = [];
    if (route.ferryLocos) {
      callouts.push(
        h('div', {
          className: 'claim-rule-callout is-ferry',
          textContent: `Ferry · Requires ${route.length} cards total (including at least ${route.ferryLocos} Locomotive(s)).`,
        })
      );
    }
    if (route.isTunnel) {
      callouts.push(
        h('div', {
          className: 'claim-rule-callout',
          textContent: 'Tunnel · Flips 3 deck cards; matching color or Loco adds extra cards (or abort & keep all cards).',
        })
      );
    }
    if (ownerIdx === undefined && asBullet) {
      callouts.push(
        h('div', {
          className: 'claim-rule-callout is-bullet',
          textContent: `Shared Bullet Line · Uses shared Bullet pool (${state.bulletTrainsLeft} left) · 0 personal trains · 0 route pts · usable by all for tickets (excluded from Longest Path).`,
        })
      );
    } else if (ownerIdx === undefined && route.isBullet && !asBullet) {
      callouts.push(
        h('div', {
          className: 'claim-rule-callout',
          textContent: state.bulletTrainsLeft > 0
            ? `Only ${state.bulletTrainsLeft} Bullet car${state.bulletTrainsLeft === 1 ? '' : 's'} left (needs ${route.length}) · Claim as personal gray route (+${pts} pts).`
            : `Bullet pool empty · Claim as personal gray route (+${pts} pts).`,
        })
      );
    }

    let body;
    if (ownerIdx !== undefined) {
      const owner = state.players[ownerIdx];
      body = h('div', {
        className: 'sheet-notice',
        textContent: builtAsBullet
          ? `Shared Bullet Line (built by ${owner.name}) — usable by every player for tickets.`
          : `Claimed by ${owner.name}.`,
      });
    } else if (state.subPhase !== 'turn_start') {
      body = h('div', { className: 'sheet-notice', textContent: 'You’re mid-draw (1/2) — pick one more card first.' });
    } else if (!asBullet && cp.trains < route.length) {
      body = h('div', { className: 'sheet-notice', textContent: `Need ${route.length} trains — you have ${cp.trains} left.` });
    } else if (isDoubleRouteBlocked(route, map.routes, state.claimedBy, state.currentPlayerIndex, state.players.length)) {
      body = h('div', {
        className: 'sheet-notice',
        textContent: state.players.length <= 3
          ? 'Parallel track already claimed (locked in 2–3 player games).'
          : 'You already own the parallel track.',
      });
    } else {
      const options = getClaimPaymentOptions(cp.hand, route);
      if (options.length === 0) {
        const prog = getBestRouteProgress(cp.hand, route);
        const pMeta = COLOR_META[prog.color];
        const pct = Math.min(100, Math.round((prog.total / prog.needed) * 100));
        const isBlack = prog.color === 'black';
        const fillStyle = isBlack
          ? { width: `${pct}%`, backgroundColor: '#6b7a90', boxShadow: 'inset 0 0 0 1px #c8d3e2' }
          : { width: `${pct}%`, backgroundColor: pMeta.hex };
        const missingLocos = route.ferryLocos ? Math.max(0, route.ferryLocos - (prog.wildAvail || 0)) : 0;
        const needText = route.ferryLocos && missingLocos > 0
          ? `Need ${route.length} cards total (including ${route.ferryLocos} Locomotive(s); ${prog.wildAvail || 0}/${route.ferryLocos} in hand)`
          : `Need ${route.length} ${route.color === 'gray' ? 'matching' : meta.label} cards`;
        body = h('div', { className: 'progress-box' }, [
          h('div', { className: 'progress-title', textContent: needText }),
          h('div', { className: 'progress-track' }, [
            h('div', { className: `progress-fill${isBlack ? ' is-black' : ''}`, style: fillStyle }),
          ]),
          h('div', {
            className: 'label-muted',
            textContent: `Closest: ${prog.colorAvail} ${pMeta.symbol} ${pMeta.label}${prog.wildAvail > 0 ? ` + ${prog.wildAvail} ✦ Loco` : ''} (${prog.total}/${prog.needed})`,
          }),
        ]);
      } else {
        // Group: show best (fewest-wild) option per distinct color first, extra wild combos collapsible
        const primaryOpts = [];
        const extraOpts = [];
        const seenColors = new Set();
        for (const opt of options) {
          if (!seenColors.has(opt.baseColor)) {
            seenColors.add(opt.baseColor);
            primaryOpts.push(opt);
          } else {
            extraOpts.push(opt);
          }
        }
        const displayedOpts = expandAllClaimOptions ? [...primaryOpts, ...extraOpts] : primaryOpts;
        const payBtns = displayedOpts.map((opt) => {
          const baseMeta = COLOR_META[opt.baseColor];
          const labelParts = [];
          if (opt.colorCount > 0) labelParts.push(`${opt.colorCount} ${baseMeta.short || baseMeta.label}`);
          if (opt.wildCount > 0) labelParts.push(`${opt.wildCount} Loco`);
          return h('button', {
            className: 'btn payment-btn',
            onClick: () => handleClaimConfirm(route.id, opt),
          }, [
            renderMiniCardStack(opt.baseColor, opt.colorCount, opt.wildCount),
            h('span', { className: 'pay-text', textContent: `Claim (${labelParts.join(' + ')})` }),
          ]);
        });
        if (extraOpts.length > 0) {
          payBtns.push(
            h('button', {
              className: 'btn btn-ghost btn-block btn-xs',
              onClick: () => {
                expandAllClaimOptions = !expandAllClaimOptions;
                renderOverlays();
              },
              textContent: expandAllClaimOptions
                ? 'Hide extra wild combos'
                : `More wild combos (+${extraOpts.length})`,
            })
          );
        }
        body = h('div', { className: 'payment-list' }, payBtns);
      }
    }

    const ticketPreview = completesNow.length > 0
      ? h('div', { className: 'claim-ticket-preview' }, completesNow.map((t) =>
          h('span', {
            className: 'claim-ticket-pill',
            textContent: `Completes ${cityName(t.from)} → ${cityName(t.to)} (+${t.points})!`,
          })
        ))
      : null;

    const headerPts = asBullet ? `Shared Bullet · +${route.length} track` : `+${pts} pts`;

    return h('div', { className: 'sheet-card' }, [
      h('div', { className: 'modal-head' }, [
        h('div', {}, [
          h('h2', { textContent: `${cityName(route.from)} ↔ ${cityName(route.to)}` }),
          h('p', { className: 'label-muted' }, [
            h('span', {
              className: 'route-badge',
              style: { backgroundColor: meta.hex, color: meta.textHex },
              textContent: `${meta.symbol} ${meta.label}`,
            }),
            ` · ${route.length} ${asBullet ? 'bullet' : 'trains'} · ${headerPts}`,
          ]),
        ]),
        h('button', { className: 'btn btn-xs btn-ghost modal-close-btn', onClick: close, 'aria-label': 'Close', textContent: '✕' }),
      ]),
      ...callouts,
      ticketPreview,
      body,
    ]);
  }

  function renderScoreboardModal(close) {
    const map = activeMap();
    const exp = activeExpansion();
    const rows = state.players.map((p, idx) => {
      const extras = [];
      if (map.stationsEnabled) extras.push(`🏛 ${p.stationsLeft}`);
      if (map.bulletEnabled) extras.push(`🚅 ${p.bulletContribution || 0}`);
      return h('div', { className: `score-row${idx === state.currentPlayerIndex ? ' is-turn' : ''}` }, [
        h('span', { className: 'p-swatch', style: { backgroundColor: p.colorHex } }),
        h('div', { className: 'sr-main' }, [
          h('strong', { textContent: `${p.name}${p.type === 'ai' ? ' · AI' : ''}` }),
          h('span', {
            className: 'label-muted',
            textContent: `🚂 ${p.trains} left · ${p.hand.length} cards · ${p.tickets.length} tickets${extras.length ? ` · ${extras.join(' · ')}` : ''}`,
          }),
        ]),
        h('span', { className: 'sr-pts', textContent: `${p.score} pts` }),
      ]);
    });

    const logItems = state.log.slice(0, 16).map((entry) =>
      h('li', { className: 'log-item' }, [
        h('span', { className: 'log-turn', textContent: `T${entry.turn}` }),
        h('span', { textContent: entry.message }),
      ])
    );

    return h('div', { className: 'modal-card' }, [
      h('div', { className: 'modal-head' }, [
        h('div', {}, [
          h('h2', { textContent: 'Scoreboard' }),
          h('p', { className: 'label-muted', textContent: `${map.name} · ${exp.name}${map.bulletEnabled ? ` · ${state.bulletTrainsLeft} Bullet cars left` : ''}` }),
        ]),
        h('button', { className: 'btn btn-xs btn-ghost', onClick: close, textContent: '✕' }),
      ]),
      h('div', { className: 'score-list' }, rows),
      h('div', { className: 'section-label', textContent: 'Activity' }),
      h('ul', { className: 'log-list' }, logItems),
    ]);
  }

  function renderMenuModal(close) {
    const prefs = prefsRef.current;
    const map = activeMap();
    const exp = activeExpansion();
    return h('div', { className: 'modal-card' }, [
      h('div', { className: 'modal-head' }, [
        h('div', {}, [
          h('h2', { textContent: 'Options' }),
          h('p', { className: 'label-muted', textContent: `${map.name} · ${exp.name}` }),
        ]),
        h('button', { className: 'btn btn-xs btn-ghost', onClick: close, textContent: '✕' }),
      ]),
      h('div', { className: 'menu-toggles' }, [
        h('button', {
          className: 'toggle-row',
          onClick: () => {
            prefs.soundEnabled = !prefs.soundEnabled;
            syncPrefsAndRefresh();
          },
        }, [h('span', { textContent: 'Sound Effects' }), h('strong', { textContent: prefs.soundEnabled ? 'On' : 'Off' })]),
        h('button', {
          className: 'toggle-row',
          onClick: () => {
            prefs.colorblindSymbols = !prefs.colorblindSymbols;
            syncPrefsAndRefresh();
          },
        }, [h('span', { textContent: 'Route Symbols' }), h('strong', { textContent: prefs.colorblindSymbols ? 'On' : 'Off' })]),
        h('button', {
          className: 'toggle-row',
          onClick: () => {
            prefs.highlightClaimable = !prefs.highlightClaimable;
            syncPrefsAndRefresh();
          },
        }, [h('span', { textContent: 'Glow Claimable Routes' }), h('strong', { textContent: prefs.highlightClaimable ? 'On' : 'Off' })]),
      ]),
      h('div', { className: 'menu-btns' }, [
        h('button', { className: 'btn btn-ghost btn-block', onClick: () => { activeModal = 'rules'; renderOverlays(); }, textContent: 'How to Play' }),
        h('button', { className: 'btn btn-ghost btn-block', onClick: returnHome, textContent: 'Save & Home' }),
        h('button', {
          className: `btn ${restartConfirmActive ? 'btn-danger is-confirming' : 'btn-danger'} btn-block`,
          onClick: () => {
            if (!restartConfirmActive) {
              restartConfirmActive = true;
              if (restartConfirmTimer) clearTimeout(restartConfirmTimer);
              restartConfirmTimer = setTimeout(() => {
                restartConfirmActive = false;
                if (activeModal === 'menu') renderOverlays();
              }, 3000);
              renderOverlays();
              return;
            }
            resetRestartConfirm();
            clearGameState();
            startNewGame(
              state.players.map((p) => ({ name: p.name, type: p.type, difficulty: p.difficulty, colorId: p.colorId })),
              state.mapId,
              state.expansionId
            );
          },
          textContent: restartConfirmActive ? 'Tap again to restart' : 'Restart Match',
        }),
      ]),
    ]);
  }

  function renderGameOverModal() {
    const map = activeMap();
    const exp = activeExpansion();
    const bonusCfg = exp.bonuses || {};
    const { standings, winnerIndices = [] } = state.results;
    const winnerNames = standings.filter((s) => winnerIndices.includes(s.playerIndex)).map((s) => s.name);
    const bannerTitle = winnerNames.length > 1 ? `Tie: ${winnerNames.join(' & ')}!` : `${winnerNames[0] || standings[0].name} wins!`;

    const isSameTie = (a, b) =>
      a && b &&
      a.totalScore === b.totalScore &&
      a.completedTickets.length === b.completedTickets.length &&
      (!map.stationsEnabled || a.stationsLeft === b.stationsLeft) &&
      (!bonusCfg.longestPath || a.hasLongestPath === b.hasLongestPath) &&
      (!map.bulletEnabled || a.bulletContribution === b.bulletContribution);

    let prevRow = null;
    let displayRank = 0;
    const table = h('div', { className: 'results-list' }, standings.map((s, idx) => {
      if (!isSameTie(prevRow, s)) displayRank = idx + 1;
      prevRow = s;
      const isWinner = winnerIndices.includes(s.playerIndex);
      const chips = [
        h('span', { textContent: `Routes +${s.routePoints}` }),
        h('span', { className: 'txt-good', textContent: `Done +${s.completedPoints} (${s.completedTickets.length}/${s.completedTickets.length + s.failedTickets.length})` }),
        s.failedPoints > 0
          ? h('span', { className: 'txt-bad', textContent: `Missed −${s.failedPoints} (${s.failedTickets.length})` })
          : h('span', { textContent: 'Missed 0' }),
      ];
      if (bonusCfg.longestPath) {
        chips.push(
          h('span', {
            className: s.hasLongestPath ? 'txt-gold' : '',
            textContent: `Longest ${s.longestPathLength} (${s.hasLongestPath ? `+${bonusCfg.longestPath}` : '0'})`,
          })
        );
      }
      if (bonusCfg.mostTickets) {
        chips.push(
          h('span', {
            className: s.hasMostTickets ? 'txt-gold' : '',
            textContent: `Most Tkts (${s.hasMostTickets ? `+${bonusCfg.mostTickets}` : '0'})`,
          })
        );
      }
      if (map.stationsEnabled) {
        const borrowedNote = s.borrowedRouteIds?.length ? ` · borrowed ${s.borrowedRouteIds.length}` : '';
        chips.push(
          h('span', {
            className: s.unusedStationBonus > 0 ? 'txt-gold' : '',
            textContent: `Stations +${s.unusedStationBonus} (${s.stationsLeft} unused${borrowedNote})`,
          })
        );
      }
      if (map.bulletEnabled) {
        const sign = s.bulletBonus > 0 ? `+${s.bulletBonus}` : s.bulletBonus < 0 ? `−${Math.abs(s.bulletBonus)}` : '0';
        const rankLabel = s.bulletRank ? `#${s.bulletRank} · ` : '';
        chips.push(
          h('span', {
            className: s.bulletBonus > 0 ? 'txt-gold' : s.bulletBonus < 0 ? 'txt-bad' : '',
            textContent: `Bullet ${sign} (${rankLabel}contrib ${s.bulletContribution})`,
          })
        );
      }
      return h('div', { className: `result-card${isWinner ? ' is-winner' : ''}` }, [
        h('div', { className: 'rc-top' }, [
          h('span', { className: 'rc-rank', textContent: `#${displayRank}` }),
          h('span', { className: 'p-swatch', style: { backgroundColor: s.colorHex } }),
          h('strong', { className: 'rc-name', textContent: s.name }),
          h('span', { className: 'rc-total', textContent: `${s.totalScore} pts` }),
        ]),
        h('div', { className: 'rc-breakdown' }, chips),
      ]);
    }));

    return h('div', { className: 'modal-backdrop' }, [
      h('div', { className: 'modal-card modal-results' }, [
        h('div', { className: 'winner-banner' }, [
          h('div', { className: 'wb-label', textContent: `${map.name.toUpperCase()} · ${exp.name.toUpperCase()}` }),
          h('h2', { textContent: bannerTitle }),
        ]),
        table,
        h('div', { className: 'modal-actions-row' }, [
          h('button', {
            className: 'btn btn-ghost',
            onClick: () => {
              inspectBoardMode = true;
              renderOverlays();
              renderTray();
            },
            textContent: 'Map',
          }),
          h('button', { className: 'btn btn-ghost', onClick: returnHome, textContent: 'Home' }),
          h('button', {
            className: 'btn btn-brass',
            onClick: () =>
              startNewGame(
                state.players.map((p) => ({
                  name: p.name,
                  type: p.type,
                  difficulty: p.difficulty,
                  colorId: p.colorId,
                })),
                state.mapId,
                state.expansionId
              ),
            textContent: 'Play Again',
          }),
        ]),
      ]),
    ]);
  }

  function renderRulesModal(close) {
    const map = screen === 'game' && state ? getStateMap(state) : getMap(selectedMapId);
    const exp = screen === 'game' && state ? getStateExpansion(state) : getExpansion(selectedMapId, selectedExpansionId);
    const bonusCfg = exp.bonuses || {};

    const startLine =
      exp.ticketDeckMode === 'long_plus_regular'
        ? `Start: ${map.startingTrains} trains, 4 cards, ${exp.initialLongDraw} Long + ${exp.initialRegularDraw} Regular tickets (keep ≥ ${exp.initialMinKeep}; unkept removed).`
        : `Start: ${map.startingTrains} trains, 4 cards, ${exp.initialDraw} tickets (keep ≥ ${exp.initialMinKeep}).`;

    const bonusList = [];
    if (bonusCfg.longestPath) bonusList.push(`Longest Continuous Path: +${bonusCfg.longestPath}`);
    if (bonusCfg.mostTickets) bonusList.push(`Most Completed Tickets: +${bonusCfg.mostTickets}`);
    if (map.stationsEnabled) bonusList.push(`Unused Stations: +${map.stationUnusedPoints ?? 4} each`);
    if (bonusCfg.bulletRanking) bonusList.push(`Bullet Track Ranking: up to +25 (${BULLET_ZERO_PENALTY} for 0)`);

    const items = [
      h('li', { textContent: startLine }),
      h('li', { textContent: `Each turn, do ONE: draw 2 cards, claim 1 route, draw ${exp.drawCount} tickets (keep ≥ ${exp.drawMinKeep})${map.stationsEnabled ? ', or build 1 station' : ''}.` }),
      h('li', { textContent: 'Face-up Wild Locomotives count as your full turn. 3+ face-up Locomotives auto-flush the market.' }),
      h('li', { textContent: `Route points: 1→1 · 2→2 · 3→4 · 4→7 · 5→10 · 6→15${map.showLength8Legend ? ' · 8→21' : ''}.` }),
      h('li', { textContent: 'Double routes allow only 1 track in 2–3 player matches; in 4–5 player matches two different players may claim both tracks (never the same player).' }),
    ];

    if (map.stationsEnabled) {
      items.push(h('li', { textContent: 'Ferries require Locomotive(s) for each wave/star slot. Tunnels flip 3 deck cards — matching color or Loco adds extra cost (or abort and keep all cards).' }));
      items.push(h('li', { textContent: 'Stations (max 3): cost 1, 2, then 3 matching cards in unoccupied cities. Each lets you borrow 1 connected opponent route for tickets only (never Longest Path).' }));
    }

    if (map.bulletEnabled) {
      items.push(h('li', { textContent: `Shared Bullet Pool (${map.bulletPool} cars): Bullet lines use shared cars, score 0 route points, count toward your Bullet track, and can be used by all players for tickets (excluded from Longest Path). Once pool < route length, remaining Bullet lines play as normal personal gray routes.` }));
      items.push(h('li', { textContent: 'Final round triggers only when BOTH at least one player has ≤ 2 personal trains AND ≤ 2 Bullet cars remain (or no Bullet route fits).' }));
    } else {
      items.push(h('li', { textContent: 'Final round triggers when any player ends a turn with ≤ 2 trains left.' }));
    }

    if (bonusList.length > 0) {
      items.push(h('li', { textContent: `End-game bonuses: ${bonusList.join(' · ')}.` }));
    } else {
      items.push(h('li', { textContent: 'End-game bonuses: None for this pack.' }));
    }
    items.push(h('li', { textContent: `Tiebreakers: Score → Completed tickets${map.stationsEnabled ? ' → Unused stations' : ''}${bonusCfg.longestPath ? ' → Longest Path holder' : ''}${map.bulletEnabled ? ' → Bullet contribution' : ''}.` }));

    let bulletTable = null;
    if (map.bulletEnabled) {
      const fmt = (n) => (n > 0 ? `+${n}` : String(n));
      bulletTable = h('table', { className: 'rules-table' }, [
        h('thead', {}, h('tr', {}, [
          h('th', { textContent: 'Players' }),
          h('th', { textContent: '1st' }),
          h('th', { textContent: '2nd' }),
          h('th', { textContent: '3rd' }),
          h('th', { textContent: '4th' }),
          h('th', { textContent: '5th' }),
          h('th', { textContent: '0' }),
        ])),
        h('tbody', {}, [2, 3, 4, 5].map((cnt) => {
          const row = BULLET_BONUS_TABLES[cnt];
          return h('tr', {}, [
            h('td', { textContent: `${cnt}P` }),
            ...[0, 1, 2, 3, 4].map((i) => h('td', { textContent: i < row.length ? fmt(row[i]) : '—' })),
            h('td', { textContent: fmt(BULLET_ZERO_PENALTY) }),
          ]);
        })),
      ]);
    }

    return h('div', { className: 'modal-card' }, [
      h('div', { className: 'modal-head' }, [
        h('div', {}, [
          h('h2', { textContent: 'Quick Guide' }),
          h('p', { className: 'label-muted', textContent: `${map.name} · ${exp.name}` }),
        ]),
        h('button', { className: 'btn btn-xs btn-ghost', onClick: close, textContent: '✕' }),
      ]),
      h('div', { className: 'rules-body' }, [
        h('p', { textContent: exp.summary }),
        h('ul', {}, items),
        bulletTable,
      ]),
    ]);
  }

  function renderStatsModal(close) {
    const s = loadStats();
    const rate = s.gamesPlayed > 0 ? Math.round((s.wins / s.gamesPlayed) * 100) : 0;
    const avgTickets = s.gamesPlayed > 0 ? (s.ticketsCompleted / s.gamesPlayed).toFixed(1) : '0.0';
    return h('div', { className: 'modal-card' }, [
      h('div', { className: 'modal-head' }, [
        h('h2', { textContent: 'Your Stats' }),
        h('button', { className: 'btn btn-xs btn-ghost modal-close-btn', onClick: close, 'aria-label': 'Close', textContent: '✕' }),
      ]),
      h('div', { className: 'stats-grid' }, [
        h('div', { className: 'stat-box' }, [h('span', { className: 'stat-val', textContent: String(s.gamesPlayed) }), h('span', { className: 'stat-lbl', textContent: 'Games' })]),
        h('div', { className: 'stat-box' }, [h('span', { className: 'stat-val', textContent: String(s.wins) }), h('span', { className: 'stat-lbl', textContent: 'Wins' })]),
        h('div', { className: 'stat-box' }, [h('span', { className: 'stat-val', textContent: `${rate}%` }), h('span', { className: 'stat-lbl', textContent: 'Win Rate' })]),
        h('div', { className: 'stat-box' }, [h('span', { className: 'stat-val', textContent: String(s.bestScore) }), h('span', { className: 'stat-lbl', textContent: 'Best' })]),
        h('div', { className: 'stat-box' }, [h('span', { className: 'stat-val', textContent: String(s.ticketsCompleted) }), h('span', { className: 'stat-lbl', textContent: 'Tickets' })]),
        h('div', { className: 'stat-box' }, [h('span', { className: 'stat-val', textContent: avgTickets }), h('span', { className: 'stat-lbl', textContent: 'Tkts/Game' })]),
      ]),
    ]);
  }

  // ===== Tabletop Board Game Score Calculator =====

  function persistCalc() {
    saveCalcState(calcState);
  }

  function clearCalcResetConfirm() {
    calcResetConfirmActive = false;
    if (calcResetConfirmTimer !== null) {
      clearTimeout(calcResetConfirmTimer);
      calcResetConfirmTimer = null;
    }
  }

  function handleCalcResetTap() {
    if (!calcResetConfirmActive) {
      calcResetConfirmActive = true;
      renderCalculator();
      if (calcResetConfirmTimer) clearTimeout(calcResetConfirmTimer);
      calcResetConfirmTimer = setTimeout(() => {
        calcResetConfirmActive = false;
        if (screen === 'calc') renderCalculator();
      }, 3000);
      return;
    }
    clearCalcResetConfirm();
    resetCalcScores(calcState);
    audio.playTurn?.();
    persistCalc();
    renderCalculator();
  }

  function handleCalcAddTicket(completed) {
    const raw = calcCustomInput.trim();
    const pts = raw !== '' ? Math.round(Number(raw)) : calcSelectedPreset;
    if (!addCalcTicket(calcState, calcState.activePlayerIndex, pts, completed)) return;
    calcCustomInput = '';
    audio.playTicket?.();
    persistCalc();
    renderCalculator();
  }

  function renderCalculator() {
    calcView.innerHTML = '';
    const idx = Math.max(0, Math.min(calcState.players.length - 1, calcState.activePlayerIndex));
    calcState.activePlayerIndex = idx;
    const player = calcState.players[idx];
    const breakdown = computePlayerBreakdown(player);

    const topBar = h('header', { className: 'calc-top' }, [
      h('button', {
        className: 'btn btn-ghost btn-xs calc-back-btn',
        onClick: () => {
          clearCalcResetConfirm();
          returnHome();
        },
        'aria-label': 'Back to Home',
        textContent: '← Home',
      }),
      h('h1', { className: 'calc-title', textContent: 'Score Calculator' }),
      h('button', {
        className: `btn btn-xs ${calcResetConfirmActive ? 'btn-danger' : 'btn-ghost'} calc-reset-btn`,
        onClick: handleCalcResetTap,
        textContent: calcResetConfirmActive ? 'Tap to Clear' : 'Reset',
      }),
    ]);

    const tabBar = h('div', { className: 'calc-tabs-wrap' }, [
      h('div', { className: 'segmented calc-segmented' }, [
        h('button', {
          className: `seg-btn${calcTab === 'edit' ? ' is-active' : ''}`,
          onClick: () => {
            calcTab = 'edit';
            renderCalculator();
          },
          textContent: 'Edit Player',
        }),
        h('button', {
          className: `seg-btn${calcTab === 'standings' ? ' is-active' : ''}`,
          onClick: () => {
            calcTab = 'standings';
            renderCalculator();
          },
          textContent: 'Standings',
        }),
      ]),
    ]);

    const playerStrip = h('div', { className: 'calc-players' }, [
      ...calcState.players.map((p, pIdx) => {
        const b = computePlayerBreakdown(p);
        const isActive = calcTab === 'edit' && pIdx === idx;
        return h('button', {
          className: `calc-p-pill${isActive ? ' is-active' : ''}`,
          onClick: () => {
            calcState.activePlayerIndex = pIdx;
            calcTab = 'edit';
            persistCalc();
            renderCalculator();
          },
        }, [
          h('span', { className: 'p-swatch', style: { backgroundColor: p.colorHex } }),
          h('span', { className: 'calc-p-name', textContent: (p.name || `P${pIdx + 1}`).trim() || `P${pIdx + 1}` }),
          h('span', { className: 'calc-p-score', textContent: String(b.totalScore) }),
        ]);
      }),
      calcState.players.length < MAX_CALC_PLAYERS
        ? h('button', {
            className: 'calc-p-pill calc-p-add',
            onClick: () => {
              if (addCalcPlayer(calcState)) {
                calcTab = 'edit';
                audio.playCard?.();
                persistCalc();
                renderCalculator();
              }
            },
            'aria-label': 'Add player',
            textContent: '+ Player',
          })
        : null,
    ]);

    const body = h('main', { className: 'calc-body' });

    const standings = computeCalcStandings(calcState);
    const isEmpty = standings.every(
      (s) => s.trainsUsed === 0 && s.completedTickets.length === 0 && s.failedTickets.length === 0 && s.stationBonus === 0 && s.longestBonus === 0
    );
    const calcWinnerIndices = getCalcWinnerIndices(standings);
    const winners = standings.filter((s) => calcWinnerIndices.includes(s.playerIndex));
    const winnerLabel = isEmpty
      ? 'Start adding routes & tickets'
      : winners.length > 1
        ? `Tie: ${winners.map((w) => w.name).join(' & ')}`
        : `${winners[0].name} leads!`;

    const isSameCalcTie = (a, b) =>
      a && b &&
      a.totalScore === b.totalScore &&
      a.completedTickets.length === b.completedTickets.length &&
      a.stations === b.stations &&
      a.longestPath === b.longestPath;

    let prevCalcRow = null;
    let calcDisplayRank = 0;

    const standingsPane = h(
      'div',
      { className: `calc-pane calc-pane-standings${calcTab === 'standings' ? ' is-active' : ''}` },
      [
        h('div', { className: 'winner-banner' }, [
          h('div', { className: 'wb-label', textContent: 'TABLETOP STANDINGS' }),
          h('h2', { textContent: winnerLabel }),
        ]),
        h('div', { className: 'results-list' }, standings.map((s, idx) => {
          if (!isSameCalcTie(prevCalcRow, s)) calcDisplayRank = idx + 1;
          prevCalcRow = s;
          const isWinner = !isEmpty && calcWinnerIndices.includes(s.playerIndex);
          return h('button', {
            className: `result-card calc-standing-card${isWinner ? ' is-winner' : ''}`,
            onClick: () => {
              calcState.activePlayerIndex = s.playerIndex;
              calcTab = 'edit';
              persistCalc();
              renderCalculator();
            },
          }, [
            h('div', { className: 'rc-top' }, [
              h('span', { className: 'rc-rank', textContent: `#${calcDisplayRank}` }),
              h('span', { className: 'p-swatch', style: { backgroundColor: s.colorHex } }),
              h('strong', { className: 'rc-name', textContent: s.name }),
              h('span', { className: 'rc-total', textContent: `${s.totalScore} pts` }),
            ]),
            h('div', { className: 'rc-breakdown' }, [
              h('span', { textContent: `Routes +${s.routePoints} (${s.trainsUsed}🚂)` }),
              h('span', { className: 'txt-good', textContent: `Done +${s.completedPoints}` }),
              s.failedPoints > 0
                ? h('span', { className: 'txt-bad', textContent: `Missed −${s.failedPoints}` })
                : h('span', { textContent: 'Missed 0' }),
              s.longestBonus > 0 ? h('span', { className: 'txt-gold', textContent: 'Longest +10' }) : null,
              s.stationBonus > 0 ? h('span', { className: 'txt-gold', textContent: `Stations +${s.stationBonus}` }) : null,
            ]),
          ]);
        })),
        h('p', { className: 'label-muted calc-hint', textContent: 'Tap any player card to edit their score.' }),
      ]
    );

    {
      const overTrains = breakdown.trainsUsed > TARGET_TRAINS;
      const ticketSign = breakdown.ticketNet >= 0 ? `+${breakdown.ticketNet}` : `−${Math.abs(breakdown.ticketNet)}`;

      const heroCard = h('section', { className: 'panel calc-hero-card' }, [
        h('div', { className: 'calc-hero-top' }, [
          h('button', {
            className: 'seat-color-btn',
            style: { backgroundColor: player.colorHex },
            'aria-label': 'Change player color',
            onClick: () => {
              cycleCalcPlayerColor(calcState, idx);
              persistCalc();
              renderCalculator();
            },
          }),
          h('input', {
            type: 'text',
            className: 'seat-name calc-name-input',
            value: player.name,
            maxLength: 18,
            'aria-label': 'Player name',
            onInput: (e) => {
              renameCalcPlayer(calcState, idx, e.target.value);
              persistCalc();
              const activePillName = calcView.querySelector('.calc-p-pill.is-active .calc-p-name');
              if (activePillName) activePillName.textContent = e.target.value.trim() || `P${idx + 1}`;
            },
          }),
          calcState.players.length > 1
            ? h('button', {
                className: 'btn btn-ghost btn-xs calc-remove-btn',
                onClick: () => {
                  removeCalcPlayer(calcState, idx);
                  persistCalc();
                  renderCalculator();
                },
                'aria-label': 'Remove player',
                textContent: '✕',
              })
            : null,
        ]),
        h('div', { className: 'calc-total-row' }, [
          h('div', { className: 'calc-total-num', textContent: String(breakdown.totalScore) }),
          h('div', { className: 'calc-total-meta' }, [
            h('span', { className: 'calc-total-lbl', textContent: 'TOTAL POINTS' }),
            h('span', {
              className: 'label-muted',
              textContent: `Routes +${breakdown.routePoints} · Tickets ${ticketSign} · Bonus +${breakdown.bonusTotal}`,
            }),
            h('span', {
              className: `calc-trains${overTrains ? ' is-over' : ''}`,
              textContent: `Trains counted: ${breakdown.trainsUsed} / ${TARGET_TRAINS}${overTrains ? ' (check!)' : ''}`,
            }),
          ]),
        ]),
      ]);

      const routePad = h('div', { className: 'route-pad' }, CALC_ROUTE_LENGTHS.map((len) => {
        const count = Number(player.routes[len]) || 0;
        const pts = CALC_ROUTE_POINTS[len];
        return h('div', { className: `route-tile${count > 0 ? ' has-count' : ''}` }, [
          h('button', {
            className: 'route-tile-main',
            onClick: () => {
              adjustCalcRoute(calcState, idx, len, 1);
              audio.playCard?.();
              persistCalc();
              renderCalculator();
            },
            'aria-label': `Add length ${len} route (+${pts} points)`,
          }, [
            h('span', { className: 'rt-len', textContent: `Len ${len}` }),
            h('span', { className: 'rt-pts', textContent: `+${pts}` }),
            h('span', { className: 'rt-count', textContent: `×${count}` }),
          ]),
          count > 0
            ? h('button', {
                className: 'route-tile-minus',
                onClick: (e) => {
                  e.stopPropagation();
                  adjustCalcRoute(calcState, idx, len, -1);
                  persistCalc();
                  renderCalculator();
                },
                'aria-label': `Remove one length ${len} route`,
                textContent: '−',
              })
            : null,
        ]);
      }));

      const len8Count = Number(player.routes[8]) || 0;
      const optionalRouteRow = h('div', { className: 'calc-opt-route' }, [
        h('span', { className: 'label-muted', textContent: 'Expansion · Len 8 (+21 pts)' }),
        h('div', { className: 'calc-stepper' }, [
          h('button', {
            className: 'stepper-btn',
            disabled: len8Count <= 0,
            onClick: () => {
              adjustCalcRoute(calcState, idx, 8, -1);
              persistCalc();
              renderCalculator();
            },
            'aria-label': 'Decrease length 8 routes',
            textContent: '−',
          }),
          h('span', { className: 'stepper-val', textContent: String(len8Count) }),
          h('button', {
            className: 'stepper-btn',
            onClick: () => {
              adjustCalcRoute(calcState, idx, 8, 1);
              audio.playCard?.();
              persistCalc();
              renderCalculator();
            },
            'aria-label': 'Increase length 8 routes',
            textContent: '+',
          }),
        ]),
      ]);

      const routesSection = h('section', { className: 'panel calc-section' }, [
        h('div', { className: 'calc-section-head' }, [
          h('span', { className: 'section-label', textContent: 'Routes Claimed' }),
          h('span', { className: 'calc-section-sum', textContent: `+${breakdown.routePoints} pts` }),
        ]),
        routePad,
        optionalRouteRow,
      ]);

      const customTicketInput = h('input', {
        type: 'number',
        inputmode: 'numeric',
        min: 1,
        max: 40,
        placeholder: `Pts (${calcSelectedPreset})`,
        className: 'calc-ticket-input',
        value: calcCustomInput,
        'aria-label': 'Custom ticket point value',
        onInput: (e) => {
          calcCustomInput = e.target.value;
        },
      });

      const presetRow = h('div', { className: 'ticket-presets' }, TICKET_PRESET_POINTS.map((pt) =>
        h('button', {
          className: `preset-chip${calcCustomInput === '' && calcSelectedPreset === pt ? ' is-selected' : ''}`,
          onClick: () => {
            calcSelectedPreset = pt;
            calcCustomInput = '';
            renderCalculator();
          },
          textContent: String(pt),
        })
      ));

      const activeValueLabel = calcCustomInput.trim() !== '' ? calcCustomInput.trim() : String(calcSelectedPreset);
      const ticketActions = h('div', { className: 'calc-ticket-actions' }, [
        customTicketInput,
        h('button', {
          className: 'btn calc-btn-done',
          onClick: () => handleCalcAddTicket(true),
          textContent: `+ Done (${activeValueLabel})`,
        }),
        h('button', {
          className: 'btn calc-btn-miss',
          onClick: () => handleCalcAddTicket(false),
          textContent: `− Miss (${activeValueLabel})`,
        }),
      ]);

      const ticketList =
        player.tickets.length > 0
          ? h('div', { className: 'calc-ticket-pills' }, player.tickets.map((t, tIdx) =>
              h('button', {
                className: `ticket-pill ${t.completed ? 'is-done' : 'is-missed'}`,
                onClick: () => {
                  removeCalcTicket(calcState, idx, tIdx);
                  persistCalc();
                  renderCalculator();
                },
                'aria-label': `Remove ${t.completed ? 'completed' : 'missed'} ${t.points}-point ticket`,
                textContent: `${t.completed ? '✓ +' : '✕ −'}${t.points}  ×`,
              })
            ))
          : h('p', { className: 'label-muted calc-empty', textContent: 'Pick a point value above, then tap Done or Miss.' });

      const ticketsSection = h('section', { className: 'panel calc-section' }, [
        h('div', { className: 'calc-section-head' }, [
          h('span', { className: 'section-label', textContent: 'Destination Tickets' }),
          h('span', { className: `calc-section-sum${breakdown.ticketNet < 0 ? ' txt-bad' : breakdown.ticketNet > 0 ? ' txt-good' : ''}`, textContent: `${ticketSign} pts` }),
        ]),
        presetRow,
        ticketActions,
        ticketList,
      ]);

      const bonusSection = h('section', { className: 'panel calc-section' }, [
        h('div', { className: 'calc-section-head' }, [
          h('span', { className: 'section-label', textContent: 'Bonuses' }),
          h('span', { className: 'calc-section-sum', textContent: `+${breakdown.bonusTotal} pts` }),
        ]),
        h('div', { className: 'bonus-row' }, [
          h('button', {
            className: `btn bonus-toggle${player.longestPath ? ' is-on' : ''}`,
            onClick: () => {
              toggleCalcLongestPath(calcState, idx);
              audio.playTicket?.();
              persistCalc();
              renderCalculator();
            },
            'aria-pressed': String(Boolean(player.longestPath)),
          }, [
            h('span', { textContent: player.longestPath ? '✓ Longest Path' : 'Longest Path' }),
            h('span', { className: 'bonus-pts', textContent: '+10' }),
          ]),
          h('div', { className: 'station-box' }, [
            h('div', { className: 'station-meta' }, [
              h('strong', { textContent: 'Stations' }),
              h('span', { className: 'label-muted', textContent: '+4 ea (Europe)' }),
            ]),
            h('div', { className: 'calc-stepper' }, [
              h('button', {
                className: 'stepper-btn',
                disabled: player.stations <= 0,
                onClick: () => {
                  adjustCalcStations(calcState, idx, -1);
                  persistCalc();
                  renderCalculator();
                },
                'aria-label': 'Decrease unused stations',
                textContent: '−',
              }),
              h('span', { className: 'stepper-val', textContent: String(player.stations) }),
              h('button', {
                className: 'stepper-btn',
                disabled: player.stations >= MAX_STATIONS,
                onClick: () => {
                  adjustCalcStations(calcState, idx, 1);
                  audio.playCard?.();
                  persistCalc();
                  renderCalculator();
                },
                'aria-label': 'Increase unused stations',
                textContent: '+',
              }),
            ]),
          ]),
        ]),
      ]);

      const editPane = h(
        'div',
        { className: `calc-pane calc-pane-edit${calcTab === 'edit' ? ' is-active' : ''}` },
        [heroCard, routesSection, ticketsSection, bonusSection]
      );
      body.append(h('div', { className: 'calc-workspace' }, [editPane, standingsPane]));
    }

    calcView.append(topBar, tabBar, playerStrip, body);
  }

  homeView.classList.add('is-active');
  renderHome();
}
