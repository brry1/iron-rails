/**
 * Iron Rails — Interactive SVG North America Map Renderer & Gesture Controller
 * - Boutique cartographic North America atlas theme
 * - High-contrast geometric symbols on every colored route segment (including gray rail ties)
 * - Selected route highlight glow while confirmation modal is open
 * - Floating animated score popup (+7) when a route is claimed
 * - 1-finger pan (>8px drag threshold), 2-finger pinch zoom, wheel zoom, double-tap fit/zoom
 */

import { MAP_VIEWBOX, LANDMASS_PATHS, CITIES, CITY_BY_ID, ROUTES } from './mapData.js';
import { COLOR_META } from './gameEngine.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MIN_ZOOM = 0.85;
const MAX_ZOOM = 3.2;
const DRAG_THRESHOLD_PX = 8;

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function routeCurvePoints(route) {
  const a = CITY_BY_ID[route.from];
  const b = CITY_BY_ID[route.to];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const offset = route.curveOffset || 0;
  const endOffset = offset * 0.78;
  const ctrlOffset = offset * 1.9;

  const p0 = { x: a.x + nx * endOffset, y: a.y + ny * endOffset };
  const p2 = { x: b.x + nx * endOffset, y: b.y + ny * endOffset };
  const p1 = { x: (a.x + b.x) / 2 + nx * ctrlOffset, y: (a.y + b.y) / 2 + ny * ctrlOffset };
  return { p0, p1, p2, dist };
}

function quadPoint(p0, p1, p2, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

function quadAngleDeg(p0, p1, p2, t) {
  const dx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dy = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

function quadLength(p0, p1, p2) {
  let len = 0;
  let prev = p0;
  const steps = 16;
  for (let i = 1; i <= steps; i += 1) {
    const cur = quadPoint(p0, p1, p2, i / steps);
    len += Math.hypot(cur.x - prev.x, cur.y - prev.y);
    prev = cur;
  }
  return len;
}

export function createMapRenderer(container, { onRouteTap, getPrefs }) {
  const svg = el(
    'svg',
    {
      viewBox: `0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`,
      class: 'map-svg',
      role: 'img',
      'aria-label': 'Stylized North America Railway Map',
    },
    container
  );

  // Defs
  const defs = el('defs', {}, svg);
  const oceanGrad = el('radialGradient', { id: 'oceanGrad', cx: '50%', cy: '44%', r: '72%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#1f3954' }, oceanGrad);
  el('stop', { offset: '100%', 'stop-color': '#101f31' }, oceanGrad);

  const landGrad = el('linearGradient', { id: 'landGrad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#efe4ca' }, landGrad);
  el('stop', { offset: '55%', 'stop-color': '#e2d2ae' }, landGrad);
  el('stop', { offset: '100%', 'stop-color': '#d3bf92' }, landGrad);

  const glowFilter = el('filter', { id: 'goldGlow', x: '-40%', y: '-40%', width: '180%', height: '180%' }, defs);
  el('feGaussianBlur', { stdDeviation: '3.2', result: 'blur' }, glowFilter);
  const merge = el('feMerge', {}, glowFilter);
  el('feMergeNode', { in: 'blur' }, merge);
  el('feMergeNode', { in: 'SourceGraphic' }, merge);

  const camera = el('g', { class: 'map-camera' }, svg);

  // Layer 1: Ocean & graticule
  const bgLayer = el('g', { class: 'layer-bg' }, camera);
  el(
    'rect',
    { x: -320, y: -320, width: MAP_VIEWBOX.width + 640, height: MAP_VIEWBOX.height + 640, fill: 'url(#oceanGrad)' },
    bgLayer
  );
  const gridGroup = el('g', { stroke: 'rgba(180,210,240,0.07)', 'stroke-width': 1 }, bgLayer);
  for (let x = 0; x <= MAP_VIEWBOX.width; x += 80) {
    el('line', { x1: x, y1: -100, x2: x, y2: MAP_VIEWBOX.height + 100 }, gridGroup);
  }
  for (let y = 0; y <= MAP_VIEWBOX.height; y += 80) {
    el('line', { x1: -100, y1: y, x2: MAP_VIEWBOX.width + 100, y2: y }, gridGroup);
  }

  // Layer 2: North America Continent, regions, Great Lakes, mountain ticks, compass
  const landLayer = el('g', { class: 'layer-land' }, camera);
  el('path', { d: LANDMASS_PATHS.continent, fill: 'rgba(4,10,20,0.42)', transform: 'translate(3, 6)' }, landLayer);
  el(
    'path',
    { d: LANDMASS_PATHS.continent, fill: 'url(#landGrad)', stroke: '#9b855b', 'stroke-width': 2.2, 'stroke-linejoin': 'round' },
    landLayer
  );
  el('path', { d: LANDMASS_PATHS.longIsland, fill: 'url(#landGrad)', stroke: '#9b855b', 'stroke-width': 1.2 }, landLayer);

  // Subtle regional atlas dividers
  const regionGroup = el('g', { stroke: 'rgba(135, 114, 78, 0.24)', 'stroke-width': 1, 'stroke-dasharray': '4,4' }, landLayer);
  for (const rp of LANDMASS_PATHS.subtleRegions) {
    el('path', { d: rp, fill: 'none' }, regionGroup);
  }

  // Cartographic mountain ridge ticks
  const mtnGroup = el('g', { stroke: 'rgba(116, 93, 59, 0.34)', 'stroke-width': 1.3, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, landLayer);
  for (const mp of LANDMASS_PATHS.mountains) {
    el('path', { d: mp }, mtnGroup);
  }

  // Great Lakes
  for (const lake of LANDMASS_PATHS.greatLakes) {
    el('path', { d: lake, fill: '#3f6e94', stroke: '#87a8c2', 'stroke-width': 1.1 }, landLayer);
  }

  // Compass rose in bottom-left Pacific
  const compass = el('g', { transform: 'translate(92, 536)', opacity: 0.48 }, landLayer);
  el('circle', { cx: 0, cy: 0, r: 26, fill: 'none', stroke: '#e5b554', 'stroke-width': 1.2 }, compass);
  el('circle', { cx: 0, cy: 0, r: 20, fill: 'none', stroke: '#e5b554', 'stroke-width': 0.7, 'stroke-dasharray': '3,3' }, compass);
  el('path', { d: 'M 0 -26 L 4.5 -5.5 L 24 0 L 4.5 5.5 L 0 26 L -4.5 5.5 L -24 0 L -4.5 -5.5 Z', fill: '#e5b554' }, compass);
  const nText = el('text', { x: 0, y: -31, 'text-anchor': 'middle', fill: '#f3d997', 'font-size': 10, 'font-weight': 'bold' }, compass);
  nText.textContent = 'N';

  // Layer 3: Routes
  const routesLayer = el('g', { class: 'layer-routes' }, camera);
  // Layer 4: Ticket highlight arcs
  const ticketLayer = el('g', { class: 'layer-tickets', 'pointer-events': 'none' }, camera);
  // Layer 5: Cities
  const citiesLayer = el('g', { class: 'layer-cities', 'pointer-events': 'none' }, camera);
  // Layer 6: Labels
  const labelsLayer = el('g', { class: 'layer-labels', 'pointer-events': 'none' }, camera);
  // Layer 7: Score popups
  const popupLayer = el('g', { class: 'layer-popups', 'pointer-events': 'none' }, camera);

  const routeNodes = new Map();
  const routeMidpoints = new Map();

  for (const route of ROUTES) {
    const geom = routeCurvePoints(route);
    const arcLen = quadLength(geom.p0, geom.p1, geom.p2);
    const d = `M ${geom.p0.x.toFixed(1)} ${geom.p0.y.toFixed(1)} Q ${geom.p1.x.toFixed(1)} ${geom.p1.y.toFixed(1)} ${geom.p2.x.toFixed(1)} ${geom.p2.y.toFixed(1)}`;
    routeMidpoints.set(route.id, quadPoint(geom.p0, geom.p1, geom.p2, 0.5));

    const g = el('g', { class: 'route-group', 'data-route-id': route.id }, routesLayer);
    const railBase = el(
      'path',
      {
        d,
        fill: 'none',
        stroke: 'rgba(55, 42, 24, 0.34)',
        'stroke-width': 8.6,
        'stroke-linecap': 'round',
        class: 'route-base',
      },
      g
    );
    const pulseHalo = el(
      'path',
      {
        d,
        fill: 'none',
        stroke: '#f8d26c',
        'stroke-width': 13.5,
        'stroke-linecap': 'round',
        opacity: 0,
        class: 'route-pulse-halo',
      },
      g
    );
    const carsGroup = el('g', { class: 'route-cars' }, g);

    const segLen = Math.min(18.5, Math.max(9.8, (arcLen - 22) / route.length - 2.2));
    const usable = Math.max(arcLen - 24, route.length * 8);
    const segments = [];

    for (let i = 0; i < route.length; i += 1) {
      const t = (12 + (usable * (i + 0.5)) / route.length) / arcLen;
      const clampedT = Math.min(0.92, Math.max(0.08, t));
      const pt = quadPoint(geom.p0, geom.p1, geom.p2, clampedT);
      const ang = quadAngleDeg(geom.p0, geom.p1, geom.p2, clampedT);
      const carG = el(
        'g',
        { transform: `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${ang.toFixed(1)})` },
        carsGroup
      );
      const rect = el(
        'rect',
        {
          x: (-segLen / 2).toFixed(1),
          y: -4.4,
          width: segLen.toFixed(1),
          height: 8.8,
          rx: 2.3,
          fill: COLOR_META[route.color].hex,
          stroke: '#19202b',
          'stroke-width': 1.1,
        },
        carG
      );
      const sym = el(
        'text',
        {
          x: 0,
          y: 2.6,
          'text-anchor': 'middle',
          'font-size': 7.1,
          'font-weight': 'bold',
          fill: COLOR_META[route.color].textHex,
          class: 'car-symbol',
        },
        carG
      );
      sym.textContent = COLOR_META[route.color].symbol;
      segments.push({ rect, sym });
    }

    // Wide invisible touch target (>=24 SVG units) for effortless phone tapping
    const hit = el(
      'path',
      {
        d,
        fill: 'none',
        stroke: 'transparent',
        'stroke-width': 24,
        'stroke-linecap': 'round',
        class: 'route-hit',
        style: 'cursor: pointer;',
      },
      g
    );

    routeNodes.set(route.id, { g, railBase, pulseHalo, segments, hit, route });
  }

  // City dots & high-legibility labels
  const cityNodes = new Map();
  for (const city of CITIES) {
    const cg = el('g', { transform: `translate(${city.x}, ${city.y})`, class: 'city-node' }, citiesLayer);
    const halo = el(
      'circle',
      { r: 14, fill: 'none', stroke: '#f8d26c', 'stroke-width': 3.2, opacity: 0, class: 'city-halo' },
      cg
    );
    el('circle', { r: 7.4, fill: '#17202e', stroke: '#f7efd8', 'stroke-width': 2 }, cg);
    el('circle', { r: 3.1, fill: '#e5b554' }, cg);

    const lg = el(
      'g',
      { transform: `translate(${city.x + (city.labelDx || 0)}, ${city.y + (city.labelDy || -15)})` },
      labelsLayer
    );
    const txtBg = el(
      'text',
      {
        'text-anchor': 'middle',
        'font-size': 10.6,
        'font-weight': 700,
        stroke: 'rgba(18, 24, 34, 0.92)',
        'stroke-width': 3.8,
        'stroke-linejoin': 'round',
        fill: '#121822',
      },
      lg
    );
    txtBg.textContent = city.name;
    const txt = el(
      'text',
      {
        'text-anchor': 'middle',
        'font-size': 10.6,
        'font-weight': 700,
        fill: '#fffaf0',
      },
      lg
    );
    txt.textContent = city.name;
    cityNodes.set(city.id, { halo, txt });
  }

  // Camera state
  let view = { x: 0, y: 0, zoom: 1 };

  function clampView() {
    const cw = container.clientWidth || MAP_VIEWBOX.width;
    const ch = container.clientHeight || MAP_VIEWBOX.height;
    view.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, view.zoom));
    const maxPanX = MAP_VIEWBOX.width * 0.48 * view.zoom + Math.max(0, (cw - MAP_VIEWBOX.width) * 0.1);
    const maxPanY = MAP_VIEWBOX.height * 0.48 * view.zoom + Math.max(0, (ch - MAP_VIEWBOX.height) * 0.1);
    view.x = Math.max(-maxPanX, Math.min(maxPanX, view.x));
    view.y = Math.max(-maxPanY, Math.min(maxPanY, view.y));
  }

  function updateHitTargets() {
    const rect = svg.getBoundingClientRect();
    const cw = rect.width || container.clientWidth || MAP_VIEWBOX.width;
    const ch = rect.height || container.clientHeight || MAP_VIEWBOX.height;
    const fitScale = Math.min(cw / MAP_VIEWBOX.width, ch / MAP_VIEWBOX.height) || 1;
    const svgUnitsPerPx = 1 / (fitScale * view.zoom);
    // Target ~14.5 CSS px touch radius on phones (~40 SVG units at 360px unzoomed)
    const singleHitWidth = Math.max(24, Math.min(44, Math.round(15 * svgUnitsPerPx)));
    const doubleHitWidth = Math.max(20, Math.min(26, singleHitWidth));
    for (const { hit, route } of routeNodes.values()) {
      hit.setAttribute('stroke-width', route.doubleGroup ? doubleHitWidth : singleHitWidth);
    }
  }

  function applyTransform() {
    clampView();
    const cx = MAP_VIEWBOX.width / 2;
    const cy = MAP_VIEWBOX.height / 2;
    camera.setAttribute(
      'transform',
      `translate(${(cx + view.x).toFixed(2)}, ${(cy + view.y).toFixed(2)}) scale(${view.zoom.toFixed(3)}) translate(${-cx}, ${-cy})`
    );
    updateHitTargets();
  }

  function fitView() {
    view = { x: 0, y: 0, zoom: 1 };
    applyTransform();
  }

  function zoomBy(factor, clientX = null, clientY = null) {
    const prevZoom = view.zoom;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prevZoom * factor));
    if (Math.abs(nextZoom - prevZoom) < 0.001) return;

    if (clientX !== null && clientY !== null) {
      const rect = svg.getBoundingClientRect();
      const sx = ((clientX - rect.left) / (rect.width || 1)) * MAP_VIEWBOX.width - MAP_VIEWBOX.width / 2;
      const sy = ((clientY - rect.top) / (rect.height || 1)) * MAP_VIEWBOX.height - MAP_VIEWBOX.height / 2;
      const ratio = nextZoom / prevZoom;
      view.x = sx - (sx - view.x) * ratio;
      view.y = sy - (sy - view.y) * ratio;
    }
    view.zoom = nextZoom;
    applyTransform();
  }

  function focusCities(cities) {
    if (!cities || cities.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const id of cities) {
      const c = CITY_BY_ID[id];
      if (!c) continue;
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.y > maxY) maxY = c.y;
    }
    if (!Number.isFinite(minX)) return;
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const spanX = Math.max(200, maxX - minX + 180);
    const spanY = Math.max(150, maxY - minY + 140);
    const rect = svg.getBoundingClientRect();
    const cw = rect.width || container.clientWidth || MAP_VIEWBOX.width;
    const ch = rect.height || container.clientHeight || MAP_VIEWBOX.height;
    const fitScale = Math.min(cw / MAP_VIEWBOX.width, ch / MAP_VIEWBOX.height) || 1;
    const visW = cw / fitScale;
    const visH = ch / fitScale;
    const z = Math.max(1, Math.min(2.15, Math.min(visW / spanX, visH / spanY)));
    view.zoom = z;
    view.x = (MAP_VIEWBOX.width / 2 - midX) * z;
    view.y = (MAP_VIEWBOX.height / 2 - midY) * z;
    applyTransform();
  }

  /** Animated floating score popup (+7) right above a newly claimed route. */
  function showScorePopup(routeId, text, colorHex = '#e5b554', textHex = '#181c24') {
    const pt = routeMidpoints.get(routeId);
    if (!pt) return;
    const g = el('g', { transform: `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`, class: 'score-popup' }, popupLayer);
    el('rect', { x: -20, y: -12, width: 40, height: 22, rx: 11, fill: colorHex, stroke: '#fff', 'stroke-width': 1.8 }, g);
    const txt = el('text', { x: 0, y: 3, 'text-anchor': 'middle', fill: textHex, 'font-size': 12, 'font-weight': 800 }, g);
    txt.textContent = text;
    setTimeout(() => g.remove(), 1450);
  }

  // Gesture handling
  const pointers = new Map();
  let dragStart = null;
  let dragged = false;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let lastTapTime = 0;
  let activeTapRouteId = null;

  function clientDeltaToSvg(dxPx, dyPx) {
    const rect = svg.getBoundingClientRect();
    const scaleX = MAP_VIEWBOX.width / (rect.width || 1);
    const scaleY = MAP_VIEWBOX.height / (rect.height || 1);
    const s = Math.max(scaleX, scaleY);
    return { dx: dxPx * s, dy: dyPx * s };
  }

  svg.addEventListener('pointerdown', (e) => {
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {
      // Ignore stale or synthetic pointer events
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const targetHit = e.target.closest?.('.route-group');
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
      dragged = false;
      activeTapRouteId = targetHit ? targetHit.getAttribute('data-route-id') : null;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      pinchStartZoom = view.zoom;
      dragged = true;
      activeTapRouteId = null;
    }
  });

  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1 && dragStart) {
      const dxPx = e.clientX - dragStart.x;
      const dyPx = e.clientY - dragStart.y;
      if (!dragged && Math.hypot(dxPx, dyPx) > DRAG_THRESHOLD_PX) dragged = true;
      if (dragged) {
        const { dx, dy } = clientDeltaToSvg(dxPx, dyPx);
        view.x = dragStart.vx + dx;
        view.y = dragStart.vy + dy;
        applyTransform();
      }
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      view.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchStartZoom * (dist / pinchStartDist)));
      applyTransform();
    }
  });

  function handlePointerEnd(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);

    if (pointers.size === 0) {
      if (!dragged) {
        if (activeTapRouteId) {
          onRouteTap?.(activeTapRouteId);
        } else {
          const now = Date.now();
          if (now - lastTapTime < 280) {
            if (view.zoom > 1.25) fitView();
            else zoomBy(1.75, e.clientX, e.clientY);
          }
          lastTapTime = now;
        }
      }
      dragStart = null;
      activeTapRouteId = null;
    } else if (pointers.size === 1) {
      const remaining = Array.from(pointers.values())[0];
      dragStart = { x: remaining.x, y: remaining.y, vx: view.x, vy: view.y };
      dragged = true;
    }
  }

  svg.addEventListener('pointerup', handlePointerEnd);
  svg.addEventListener('pointercancel', handlePointerEnd);

  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.15 : 0.87, e.clientX, e.clientY);
    },
    { passive: false }
  );

  function update({
    state,
    legalRouteIds = new Set(),
    filterColor = null,
    highlightedTickets = [],
    longestPathRouteIds = new Set(),
    selectedRouteId = null,
    lastClaimedRouteId = null,
  }) {
    const prefs = getPrefs();
    const showSymbols = prefs.colorblindSymbols;
    const showClaimable = prefs.highlightClaimable;

    for (const [routeId, node] of routeNodes.entries()) {
      const { route, segments, pulseHalo, railBase, g } = node;
      const ownerIdx = state?.claimedBy?.[routeId];
      const isClaimed = ownerIdx !== undefined && ownerIdx !== null;
      const isLongest = longestPathRouteIds.has(routeId);
      const isSelected = selectedRouteId === routeId;
      const isRecent = lastClaimedRouteId === routeId;

      if (isClaimed) {
        const owner = state.players[ownerIdx];
        g.classList.add('is-claimed');
        g.classList.remove('is-claimable', 'is-filtered-dim');
        g.classList.toggle('is-selected', isSelected);
        railBase.setAttribute('stroke', isSelected ? '#ffffff' : owner.colorLight || '#ffffff');
        railBase.setAttribute('stroke-width', isLongest || isSelected ? 12.5 : 9.8);
        pulseHalo.setAttribute('opacity', isSelected ? 0.95 : isLongest ? 0.85 : isRecent ? 0.65 : 0);
        pulseHalo.setAttribute('stroke', isLongest ? '#f8d26c' : '#ffffff');

        for (const seg of segments) {
          seg.rect.setAttribute('fill', owner.colorHex);
          seg.rect.setAttribute('stroke', '#ffffff');
          seg.rect.setAttribute('stroke-width', 1.25);
          seg.sym.textContent = '';
        }
      } else {
        g.classList.remove('is-claimed');
        const isLegal = legalRouteIds.has(routeId);
        const matchesFilter =
          !filterColor ||
          filterColor === 'wild' ||
          route.color === filterColor ||
          route.color === 'gray';

        const shouldPulse =
          state?.phase === 'playing' &&
          state?.subPhase === 'turn_start' &&
          isLegal &&
          ((showClaimable && !filterColor) || (filterColor && matchesFilter));

        g.classList.toggle('is-selected', isSelected);
        g.classList.toggle('is-claimable', shouldPulse && !isSelected);
        g.classList.toggle('is-filtered-dim', Boolean(filterColor && !matchesFilter && !isSelected));

        railBase.setAttribute('stroke', isSelected ? '#ffffff' : 'rgba(55, 42, 24, 0.34)');
        railBase.setAttribute('stroke-width', isSelected ? 12.5 : 8.6);
        pulseHalo.setAttribute('opacity', isSelected ? 0.96 : shouldPulse ? 0.68 : 0);
        pulseHalo.setAttribute('stroke', isSelected ? '#66e3ff' : '#f8d26c');

        const meta = COLOR_META[route.color];
        for (const seg of segments) {
          seg.rect.setAttribute('fill', meta.hex);
          seg.rect.setAttribute('stroke', isSelected ? '#ffffff' : '#19202b');
          seg.rect.setAttribute('stroke-width', isSelected ? 1.5 : 1.1);
          seg.sym.textContent = showSymbols ? meta.symbol : route.color === 'gray' ? '═' : '';
        }
      }
    }

    while (ticketLayer.firstChild) ticketLayer.removeChild(ticketLayer.firstChild);
    for (const cNode of cityNodes.values()) {
      cNode.halo.setAttribute('opacity', 0);
    }

    const showMultiBadges = highlightedTickets.length > 1;
    highlightedTickets.forEach((ticket, tIdx) => {
      const a = CITY_BY_ID[ticket.from];
      const b = CITY_BY_ID[ticket.to];
      if (!a || !b) return;

      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - Math.min(70, Math.hypot(b.x - a.x, b.y - a.y) * 0.16);
      const completed = Boolean(ticket._completed);
      const stroke = completed ? '#38d38a' : '#f8d26c';
      const arcD = `M ${a.x} ${a.y} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x} ${b.y}`;

      el(
        'path',
        {
          d: arcD,
          fill: 'none',
          stroke: 'rgba(18, 24, 34, 0.72)',
          'stroke-width': 6.4,
          'stroke-dasharray': '8,6',
          'stroke-linecap': 'round',
          opacity: 0.9,
          class: 'ticket-arc-bg',
        },
        ticketLayer
      );

      el(
        'path',
        {
          d: arcD,
          fill: 'none',
          stroke,
          'stroke-width': 3.4,
          'stroke-dasharray': '8,6',
          'stroke-linecap': 'round',
          opacity: 0.96,
          filter: 'url(#goldGlow)',
          class: 'ticket-arc',
        },
        ticketLayer
      );

      if (showMultiBadges) {
        const midPt = quadPoint(a, { x: mx, y: my }, b, 0.5);
        const badgeG = el(
          'g',
          { transform: `translate(${midPt.x.toFixed(1)}, ${midPt.y.toFixed(1)})` },
          ticketLayer
        );
        el('circle', { r: 9.5, fill: '#121822', stroke, 'stroke-width': 2 }, badgeG);
        const badgeTxt = el(
          'text',
          {
            x: 0,
            y: 3.4,
            'text-anchor': 'middle',
            fill: stroke,
            'font-size': 10,
            'font-weight': 800,
          },
          badgeG
        );
        badgeTxt.textContent = String(tIdx + 1);
      }

      for (const id of [ticket.from, ticket.to]) {
        const node = cityNodes.get(id);
        if (node) {
          node.halo.setAttribute('stroke', stroke);
          node.halo.setAttribute('opacity', 0.96);
        }
      }
    });
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => updateHitTargets());
    resizeObserver.observe(container);
  } else {
    window.addEventListener('resize', updateHitTargets);
  }

  fitView();

  return {
    update,
    fitView,
    zoomIn: () => zoomBy(1.32),
    zoomOut: () => zoomBy(0.76),
    focusCities,
    showScorePopup,
    destroy: () => {
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener('resize', updateHitTargets);
      svg.remove();
    },
  };
}
