/**
 * Iron Rails — Interactive Multi-Map SVG Renderer & Gesture Controller
 * - Boutique cartographic atlas theme (North America, Europe, Japan Express)
 * - High-contrast geometric symbols on every colored route segment (including gray rail ties)
 * - Selected route highlight glow while confirmation modal is open
 * - Floating animated score popup (+7) when a route is claimed
 * - 1-finger pan (>8px drag threshold), 2-finger pinch zoom, wheel zoom, double-tap fit/zoom
 */

import { getMap } from './mapData.js';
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

function routeCurvePoints(cityById, route) {
  const a = cityById[route.from];
  const b = cityById[route.to];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const lane = route.doubleGroup ? (route.curveOffset || 0) : 0;
  const arch = route.arch !== undefined ? route.arch : (route.doubleGroup ? 0 : (route.curveOffset || 0));
  const endOffset = lane * 0.78;
  const ctrlOffset = lane * 1.15 + arch * 2.0;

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

export function createMapRenderer(container, { mapDef, onRouteTap, getPrefs }) {
  const map = mapDef || getMap('north_america');
  const MAP_VIEWBOX = map.viewBox || { width: 1000, height: 620 };
  const LANDMASS_PATHS = map.landmassPaths;
  const CITIES = map.cities;
  const CITY_BY_ID = map.cityById;
  const ROUTES = map.routes;

  const svg = el(
    'svg',
    {
      viewBox: `0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`,
      class: 'map-svg',
      role: 'img',
      'aria-label': `Stylized ${map.name} Railway Map`,
    },
    container
  );

  // Defs
  const defs = el('defs', {}, svg);

  const oceanGrad = el('radialGradient', { id: 'oceanGrad', cx: '50%', cy: '48%', r: '72%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#cadadd' }, oceanGrad);
  el('stop', { offset: '100%', 'stop-color': '#9eb9c2' }, oceanGrad);

  const landGrad = el('linearGradient', { id: 'landGrad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#f5eedc' }, landGrad);
  el('stop', { offset: '55%', 'stop-color': '#ebe1c8' }, landGrad);
  el('stop', { offset: '100%', 'stop-color': '#ddd0b2' }, landGrad);

  const neighborGrad = el('linearGradient', { id: 'neighborGrad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#e5dcc4' }, neighborGrad);
  el('stop', { offset: '100%', 'stop-color': '#d8cdb2' }, neighborGrad);

  const frameGrad = el('linearGradient', { id: 'frameGrad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#732e21' }, frameGrad);
  el('stop', { offset: '50%', 'stop-color': '#5c2319' }, frameGrad);
  el('stop', { offset: '100%', 'stop-color': '#4b1c14' }, frameGrad);

  const pinGrad = el('radialGradient', { id: 'pinGrad', cx: '35%', cy: '32%', r: '68%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#ef6858' }, pinGrad);
  el('stop', { offset: '55%', 'stop-color': '#c43023' }, pinGrad);
  el('stop', { offset: '100%', 'stop-color': '#8a1c13' }, pinGrad);

  const topoBlur = el('filter', { id: 'topoBlur', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
  el('feGaussianBlur', { stdDeviation: '9' }, topoBlur);

  const glowFilter = el('filter', { id: 'goldGlow', x: '-40%', y: '-40%', width: '180%', height: '180%' }, defs);
  el('feGaussianBlur', { stdDeviation: '3.2', result: 'blur' }, glowFilter);
  const merge = el('feMerge', {}, glowFilter);
  el('feMergeNode', { in: 'blur' }, merge);
  el('feMergeNode', { in: 'SourceGraphic' }, merge);

  const boardClip = el('clipPath', { id: 'boardClip' }, defs);
  el('rect', { x: 14, y: 14, width: 972, height: 592, rx: 4 }, boardClip);

  const continentClip = el('clipPath', { id: 'continentClip' }, defs);
  el('path', { d: LANDMASS_PATHS.continent }, continentClip);

  const camera = el('g', { class: 'map-camera' }, svg);

  // Layer 1: Walnut tabletop backdrop & clipped vintage sea chart
  const bgLayer = el('g', { class: 'layer-bg' }, camera);
  el(
    'rect',
    { x: -320, y: -320, width: MAP_VIEWBOX.width + 640, height: MAP_VIEWBOX.height + 640, fill: '#1a1410' },
    bgLayer
  );

  const boardInterior = el('g', { 'clip-path': 'url(#boardClip)' }, camera);
  el('rect', { x: 14, y: 14, width: 972, height: 592, fill: 'url(#oceanGrad)' }, boardInterior);

  const gridGroup = el('g', { stroke: 'rgba(78, 64, 46, 0.10)', 'stroke-width': 0.9 }, boardInterior);
  for (let x = 20; x <= MAP_VIEWBOX.width; x += 80) {
    el('line', { x1: x, y1: 14, x2: x, y2: 606 }, gridGroup);
  }
  for (let y = 20; y <= MAP_VIEWBOX.height; y += 80) {
    el('line', { x1: 14, y1: y, x2: 986, y2: y }, gridGroup);
  }

  // Layer 2: Atlas landmasses, islands, terrain washes, borders, lakes, compass, legend
  const landLayer = el('g', { class: 'layer-land' }, boardInterior);

  if (LANDMASS_PATHS.canadaNorth) {
    el(
      'path',
      { d: LANDMASS_PATHS.canadaNorth, fill: 'url(#neighborGrad)', stroke: '#9b8a6c', 'stroke-width': 1.2, 'stroke-linejoin': 'round' },
      landLayer
    );
  }
  if (LANDMASS_PATHS.mexicoSouth) {
    el(
      'path',
      { d: LANDMASS_PATHS.mexicoSouth, fill: 'url(#neighborGrad)', stroke: '#9b8a6c', 'stroke-width': 1.2, 'stroke-linejoin': 'round' },
      landLayer
    );
  }

  // Coastal watercolor halo around main continent & islands
  el(
    'path',
    {
      d: LANDMASS_PATHS.continent,
      fill: 'none',
      stroke: 'rgba(96, 134, 146, 0.34)',
      'stroke-width': 8,
      'stroke-linejoin': 'round',
    },
    landLayer
  );
  if (Array.isArray(LANDMASS_PATHS.islands)) {
    for (const isl of LANDMASS_PATHS.islands) {
      el('path', { d: isl, fill: 'none', stroke: 'rgba(96, 134, 146, 0.30)', 'stroke-width': 6, 'stroke-linejoin': 'round' }, landLayer);
    }
  }

  el(
    'path',
    { d: LANDMASS_PATHS.continent, fill: 'url(#landGrad)', stroke: '#867456', 'stroke-width': 1.8, 'stroke-linejoin': 'round' },
    landLayer
  );
  if (LANDMASS_PATHS.longIsland) {
    el(
      'path',
      { d: LANDMASS_PATHS.longIsland, fill: 'url(#landGrad)', stroke: '#867456', 'stroke-width': 1.1 },
      landLayer
    );
  }
  if (Array.isArray(LANDMASS_PATHS.islands)) {
    for (const isl of LANDMASS_PATHS.islands) {
      el('path', { d: isl, fill: 'url(#landGrad)', stroke: '#867456', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }, landLayer);
    }
  }

  // Soft watercolor terrain washes clipped to continent
  if (Array.isArray(LANDMASS_PATHS.terrainWashes) && LANDMASS_PATHS.terrainWashes.length > 0) {
    const washGroup = el('g', { 'clip-path': 'url(#continentClip)', filter: 'url(#topoBlur)' }, landLayer);
    for (const wash of LANDMASS_PATHS.terrainWashes) {
      el('path', { d: wash.d, fill: wash.fill, opacity: wash.opacity }, washGroup);
    }
  }

  // Hairline sepia regional/state dividers
  if (Array.isArray(LANDMASS_PATHS.subtleRegions) && LANDMASS_PATHS.subtleRegions.length > 0) {
    const regionGroup = el('g', { stroke: 'rgba(108, 88, 60, 0.28)', 'stroke-width': 0.9, fill: 'none' }, landLayer);
    for (const rp of LANDMASS_PATHS.subtleRegions) {
      el('path', { d: rp }, regionGroup);
    }
  }

  // Dashed international borders
  if (Array.isArray(LANDMASS_PATHS.internationalBorders) && LANDMASS_PATHS.internationalBorders.length > 0) {
    const borderGroup = el(
      'g',
      { stroke: 'rgba(116, 74, 48, 0.45)', 'stroke-width': 1.2, 'stroke-dasharray': '5,3', fill: 'none' },
      landLayer
    );
    for (const bp of LANDMASS_PATHS.internationalBorders) {
      el('path', { d: bp }, borderGroup);
    }
  }

  // Cartographic mountain ridge ticks
  if (Array.isArray(LANDMASS_PATHS.mountains) && LANDMASS_PATHS.mountains.length > 0) {
    const mtnGroup = el(
      'g',
      { stroke: 'rgba(108, 86, 56, 0.36)', 'stroke-width': 1.2, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      landLayer
    );
    for (const mp of LANDMASS_PATHS.mountains) {
      el('path', { d: mp }, mtnGroup);
    }
  }

  // Inland lakes / seas
  if (Array.isArray(LANDMASS_PATHS.greatLakes)) {
    for (const lake of LANDMASS_PATHS.greatLakes) {
      el('path', { d: lake, fill: '#9bb8c2', stroke: '#6b8c98', 'stroke-width': 1.1 }, landLayer);
    }
  }

  // Refined sepia-and-brass compass rose
  const compassPos = map.compassPos || { x: 72, y: 540 };
  const compass = el('g', { transform: `translate(${compassPos.x}, ${compassPos.y})`, opacity: 0.72 }, landLayer);
  el('circle', { cx: 0, cy: 0, r: 24, fill: 'rgba(245, 238, 220, 0.45)', stroke: '#7a5d34', 'stroke-width': 1.2 }, compass);
  el('circle', { cx: 0, cy: 0, r: 19, fill: 'none', stroke: '#9b7843', 'stroke-width': 0.7, 'stroke-dasharray': '2.5,2.5' }, compass);
  el('path', { d: 'M 0 -22 L 4 -4.5 L 22 0 L 4 4.5 L 0 22 L -4 4.5 L -22 0 L -4 -4.5 Z', fill: '#7a5d34' }, compass);
  el('path', { d: 'M 0 -22 L 0 0 L 4 -4.5 Z M 0 22 L 0 0 L -4 4.5 Z M 22 0 L 0 0 L 4 4.5 Z M -22 0 L 0 0 L -4 -4.5 Z', fill: '#d7b05f' }, compass);
  el('circle', { cx: 0, cy: 0, r: 2.2, fill: '#f5eedc', stroke: '#5c4324', 'stroke-width': 0.8 }, compass);
  const nText = el(
    'text',
    {
      x: 0,
      y: -28,
      'text-anchor': 'middle',
      fill: '#4d3720',
      'font-size': 9.5,
      'font-weight': 700,
      'font-family': "Georgia, 'Times New Roman', serif",
    },
    compass
  );
  nText.textContent = 'N';

  // Original compact Route Points Legend plaque
  const legendPos = map.legendPos || { x: 618, y: 544 };
  const legendH = map.showLength8Legend ? 62 : 50;
  const legend = el('g', { transform: `translate(${legendPos.x}, ${legendPos.y})` }, landLayer);
  el('rect', { x: 1.5, y: 2, width: 128, height: legendH, rx: 5, fill: 'rgba(38, 28, 18, 0.22)' }, legend);
  el('rect', { x: 0, y: 0, width: 128, height: legendH, rx: 5, fill: '#f4ecda', stroke: '#9b7843', 'stroke-width': 1.4 }, legend);
  el('rect', { x: 3, y: 3, width: 122, height: legendH - 6, rx: 3, fill: 'none', stroke: 'rgba(155, 120, 67, 0.48)', 'stroke-width': 0.8 }, legend);
  const legTitle = el(
    'text',
    {
      x: 64,
      y: 14,
      'text-anchor': 'middle',
      fill: '#5c3c22',
      'font-size': 7.4,
      'font-weight': 700,
      'letter-spacing': '0.9',
      'font-family': "Georgia, 'Times New Roman', serif",
    },
    legend
  );
  legTitle.textContent = 'ROUTE POINTS';
  el('line', { x1: 12, y1: 18.5, x2: 116, y2: 18.5, stroke: 'rgba(122, 93, 52, 0.35)', 'stroke-width': 0.7 }, legend);
  const legendItems = [
    { x: 24, y: 30, text: '1 → 1' },
    { x: 64, y: 30, text: '2 → 2' },
    { x: 104, y: 30, text: '3 → 4' },
    { x: 24, y: 42, text: '4 → 7' },
    { x: 64, y: 42, text: '5 → 10' },
    { x: 104, y: 42, text: '6 → 15' },
  ];
  if (map.showLength8Legend) {
    legendItems.push({ x: 64, y: 54, text: '8 → 21' });
  }
  for (const item of legendItems) {
    const t = el(
      'text',
      {
        x: item.x,
        y: item.y,
        'text-anchor': 'middle',
        fill: '#332517',
        'font-size': 8.2,
        'font-weight': 700,
        'font-family': "Georgia, 'Times New Roman', serif",
      },
      legend
    );
    t.textContent = item.text;
  }

  // Layer 3: Routes
  const routesLayer = el('g', { class: 'layer-routes' }, boardInterior);
  // Layer 4: Ticket highlight arcs
  const ticketLayer = el('g', { class: 'layer-tickets', 'pointer-events': 'none' }, boardInterior);
  // Layer 5: Cities
  const citiesLayer = el('g', { class: 'layer-cities', 'pointer-events': 'none' }, boardInterior);
  // Layer 5b: Built Train Stations
  const stationsLayer = el('g', { class: 'layer-stations', 'pointer-events': 'none' }, boardInterior);
  // Layer 6: Labels
  const labelsLayer = el('g', { class: 'layer-labels', 'pointer-events': 'none' }, boardInterior);
  // Layer 7: Score popups
  const popupLayer = el('g', { class: 'layer-popups', 'pointer-events': 'none' }, boardInterior);

  // Original Mahogany & Antique Brass Tabletop Board Frame
  const frameLayer = el('g', { class: 'layer-frame', 'pointer-events': 'none' }, camera);
  el('rect', { x: 0, y: 0, width: 1000, height: 14, fill: 'url(#frameGrad)' }, frameLayer);
  el('rect', { x: 0, y: 606, width: 1000, height: 14, fill: 'url(#frameGrad)' }, frameLayer);
  el('rect', { x: 0, y: 0, width: 14, height: 620, fill: 'url(#frameGrad)' }, frameLayer);
  el('rect', { x: 986, y: 0, width: 14, height: 620, fill: 'url(#frameGrad)' }, frameLayer);
  el('rect', { x: 0.75, y: 0.75, width: 998.5, height: 618.5, fill: 'none', stroke: '#2c100a', 'stroke-width': 1.5 }, frameLayer);
  el('rect', { x: 11.5, y: 11.5, width: 977, height: 597, rx: 4, fill: 'none', stroke: '#d7b05f', 'stroke-width': 1.4 }, frameLayer);
  el('rect', { x: 14, y: 14, width: 972, height: 592, rx: 3.5, fill: 'none', stroke: '#5a3a1d', 'stroke-width': 1.1 }, frameLayer);
  const rivetGroup = el('g', { fill: '#d7b05f', opacity: 0.72 }, frameLayer);
  for (let rx = 50; rx <= 950; rx += 40) {
    el('circle', { cx: rx, cy: 6.5, r: 1.4 }, rivetGroup);
    el('circle', { cx: rx, cy: 613.5, r: 1.4 }, rivetGroup);
  }
  for (let ry = 50; ry <= 570; ry += 40) {
    el('circle', { cx: 6.5, cy: ry, r: 1.4 }, rivetGroup);
    el('circle', { cx: 993.5, cy: ry, r: 1.4 }, rivetGroup);
  }
  for (const [cx, cy] of [[14, 14], [986, 14], [14, 606], [986, 606]]) {
    el('circle', { cx, cy, r: 6.2, fill: '#521f16', stroke: '#d7b05f', 'stroke-width': 1.6 }, frameLayer);
    el('circle', { cx, cy, r: 2.3, fill: '#e6c576' }, frameLayer);
  }

  const routeNodes = new Map();
  const routeMidpoints = new Map();

  for (const route of ROUTES) {
    const geom = routeCurvePoints(CITY_BY_ID, route);
    const arcLen = quadLength(geom.p0, geom.p1, geom.p2);
    const d = `M ${geom.p0.x.toFixed(1)} ${geom.p0.y.toFixed(1)} Q ${geom.p1.x.toFixed(1)} ${geom.p1.y.toFixed(1)} ${geom.p2.x.toFixed(1)} ${geom.p2.y.toFixed(1)}`;
    routeMidpoints.set(route.id, quadPoint(geom.p0, geom.p1, geom.p2, 0.5));

    const g = el('g', { class: 'route-group', 'data-route-id': route.id }, routesLayer);

    // Special rail bed casing for Tunnels, Ferries, and Bullet Trains
    if (route.isTunnel) {
      el(
        'path',
        {
          d,
          fill: 'none',
          stroke: '#3a3028',
          'stroke-width': 13.0,
          'stroke-dasharray': '4.5,2.5',
          'stroke-linecap': 'butt',
          opacity: 0.72,
          class: 'tunnel-casing',
        },
        g
      );
    }

    const railBase = el(
      'path',
      {
        d,
        fill: 'none',
        stroke: route.isBullet
          ? 'rgba(212, 162, 56, 0.58)'
          : route.ferryLocos
            ? 'rgba(35, 96, 134, 0.44)'
            : 'rgba(42, 32, 22, 0.26)',
        'stroke-width': route.isBullet ? 11.4 : 9.8,
        'stroke-dasharray': route.ferryLocos ? '6,3' : 'none',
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
        stroke: '#d98a00',
        'stroke-width': 13.5,
        'stroke-linecap': 'round',
        opacity: 0,
        class: 'route-pulse-halo',
      },
      g
    );
    const carsGroup = el('g', { class: 'route-cars' }, g);

    const segLen = Math.min(18.5, Math.max(9.2, (arcLen - 22) / route.length - 2.2));
    const usable = Math.max(arcLen - 24, route.length * 8);
    const segments = [];

    for (let i = 0; i < route.length; i += 1) {
      const t = (12 + (usable * (i + 0.5)) / route.length) / arcLen;
      const clampedT = Math.min(0.92, Math.max(0.08, t));
      const pt = quadPoint(geom.p0, geom.p1, geom.p2, clampedT);
      const ang = quadAngleDeg(geom.p0, geom.p1, geom.p2, clampedT);
      const isFerrySlot = Boolean(route.ferryLocos && i < route.ferryLocos);
      const carG = el(
        'g',
        { transform: `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${ang.toFixed(1)})` },
        carsGroup
      );
      const rect = el(
        'rect',
        {
          x: (-segLen / 2).toFixed(1),
          y: -4.6,
          width: segLen.toFixed(1),
          height: 9.2,
          rx: 2.0,
          fill: isFerrySlot ? '#2b5f85' : route.isBullet ? '#f7f1dd' : COLOR_META[route.color].hex,
          stroke: route.isBullet ? '#8d6418' : route.isTunnel ? '#1c130e' : '#26201a',
          'stroke-width': route.isTunnel ? 1.8 : 1.25,
        },
        carG
      );
      el(
        'rect',
        {
          x: (-segLen / 2 + 1.1).toFixed(1),
          y: -3.5,
          width: Math.max(1, segLen - 2.2).toFixed(1),
          height: 7.0,
          rx: 1.2,
          fill: 'none',
          stroke: 'rgba(255, 250, 238, 0.38)',
          'stroke-width': 0.8,
          'pointer-events': 'none',
        },
        carG
      );
      const sym = el(
        'text',
        {
          x: 0,
          y: 2.6,
          'text-anchor': 'middle',
          'font-size': isFerrySlot ? 7.6 : 7.1,
          'font-weight': 'bold',
          fill: isFerrySlot ? '#f7d875' : route.isBullet ? '#7a5210' : COLOR_META[route.color].textHex,
          class: 'car-symbol',
        },
        carG
      );
      sym.textContent = isFerrySlot ? '✦' : route.isBullet ? '›' : COLOR_META[route.color].symbol;
      segments.push({ rect, sym, isFerrySlot });
    }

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

  // City crimson enamel station pins & high-legibility serif labels
  const cityNodes = new Map();
  for (const city of CITIES) {
    const cg = el('g', { transform: `translate(${city.x}, ${city.y})`, class: 'city-node' }, citiesLayer);
    const hubRing = el(
      'circle',
      { r: 10.6, fill: 'none', stroke: '#b8841c', 'stroke-width': 1.8, 'stroke-dasharray': '3,2', opacity: 0 },
      cg
    );
    const halo = el(
      'circle',
      { r: 13.5, fill: 'none', stroke: '#f0b22a', 'stroke-width': 3.2, opacity: 0, class: 'city-halo' },
      cg
    );
    el('circle', { cx: 0.8, cy: 1.4, r: 7.0, fill: 'rgba(28, 20, 14, 0.32)' }, cg);
    el('circle', { r: 6.8, fill: 'url(#pinGrad)', stroke: '#faf4e2', 'stroke-width': 1.8 }, cg);
    el('circle', { cx: -1.8, cy: -1.8, r: 1.6, fill: 'rgba(255, 255, 255, 0.65)' }, cg);

    const lg = el(
      'g',
      { transform: `translate(${city.x + (city.labelDx || 0)}, ${city.y + (city.labelDy || -15)})` },
      labelsLayer
    );
    const txtBg = el(
      'text',
      {
        'text-anchor': 'middle',
        'font-family': "Georgia, 'Times New Roman', serif",
        'font-size': 10.2,
        'font-weight': 700,
        'letter-spacing': '0.25',
        stroke: 'rgba(247, 241, 226, 0.92)',
        'stroke-width': 3.4,
        'stroke-linejoin': 'round',
        fill: '#f7f1e2',
      },
      lg
    );
    txtBg.textContent = city.name;
    const txt = el(
      'text',
      {
        'text-anchor': 'middle',
        'font-family': "Georgia, 'Times New Roman', serif",
        'font-size': 10.2,
        'font-weight': 700,
        'letter-spacing': '0.25',
        fill: '#261d14',
      },
      lg
    );
    txt.textContent = city.name;
    cityNodes.set(city.id, { halo, hubRing, txt });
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
    bigCityIds = [],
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
        const builtAsBullet = Boolean(state?.bulletBuiltByRoute?.[routeId]);
        const owner = state.players[ownerIdx];
        g.classList.add('is-claimed');
        g.classList.remove('is-claimable', 'is-filtered-dim');
        g.classList.toggle('is-selected', isSelected);
        railBase.setAttribute('stroke', isSelected ? '#ffffff' : builtAsBullet ? '#182b49' : '#1e1712');
        railBase.setAttribute('stroke-width', isLongest || isSelected ? 13 : builtAsBullet ? 11.4 : 10.6);
        pulseHalo.setAttribute('opacity', isSelected ? 0.95 : isLongest ? 0.85 : isRecent ? 0.65 : 0);
        pulseHalo.setAttribute('stroke', isLongest ? '#f0b22a' : '#ffffff');

        for (const seg of segments) {
          if (builtAsBullet) {
            seg.rect.setAttribute('fill', '#f0c429');
            seg.rect.setAttribute('stroke', '#182b49');
            seg.rect.setAttribute('stroke-width', 1.55);
            seg.sym.textContent = '›';
            seg.sym.setAttribute('fill', '#182b49');
          } else {
            seg.rect.setAttribute('fill', owner.colorHex);
            seg.rect.setAttribute('stroke', '#fffaf0');
            seg.rect.setAttribute('stroke-width', 1.55);
            seg.sym.textContent = '';
          }
        }
      } else {
        g.classList.remove('is-claimed');
        const activeBullet = Boolean(route.isBullet && (state?.bulletTrainsLeft || 0) >= route.length);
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

        railBase.setAttribute(
          'stroke',
          isSelected
            ? '#ffffff'
            : activeBullet
              ? 'rgba(212, 162, 56, 0.58)'
              : route.ferryLocos
                ? 'rgba(35, 96, 134, 0.44)'
                : 'rgba(42, 32, 22, 0.26)'
        );
        railBase.setAttribute('stroke-width', isSelected ? 13 : activeBullet ? 11.4 : 9.8);
        pulseHalo.setAttribute('opacity', isSelected ? 0.96 : shouldPulse ? 0.68 : 0);
        pulseHalo.setAttribute('stroke', isSelected ? '#0099cc' : '#d98a00');

        const meta = COLOR_META[route.color];
        for (const seg of segments) {
          if (seg.isFerrySlot) {
            seg.rect.setAttribute('fill', '#2b5f85');
            seg.rect.setAttribute('stroke', isSelected ? '#ffffff' : '#16354d');
            seg.rect.setAttribute('stroke-width', isSelected ? 1.6 : 1.35);
            seg.sym.textContent = '✦';
            seg.sym.setAttribute('fill', '#f7d875');
          } else if (activeBullet) {
            seg.rect.setAttribute('fill', '#f7f1dd');
            seg.rect.setAttribute('stroke', isSelected ? '#ffffff' : '#8d6418');
            seg.rect.setAttribute('stroke-width', isSelected ? 1.6 : 1.3);
            seg.sym.textContent = '›';
            seg.sym.setAttribute('fill', '#7a5210');
          } else {
            seg.rect.setAttribute('fill', meta.hex);
            seg.rect.setAttribute('stroke', isSelected ? '#ffffff' : route.isTunnel ? '#1c130e' : '#26201a');
            seg.rect.setAttribute('stroke-width', isSelected ? 1.6 : route.isTunnel ? 1.8 : 1.25);
            seg.sym.textContent = showSymbols ? meta.symbol : route.color === 'gray' ? '═' : '';
            seg.sym.setAttribute('fill', meta.textHex);
          }
        }
      }
    }

    const bigSet = new Set(bigCityIds || []);
    while (stationsLayer.firstChild) stationsLayer.removeChild(stationsLayer.firstChild);
    for (const [cityId, ownerIdx] of Object.entries(state?.stationsByCity || {})) {
      const city = CITY_BY_ID[cityId];
      const owner = state?.players?.[ownerIdx];
      if (!city || !owner) continue;
      const sg = el(
        'g',
        { transform: `translate(${(city.x + 11).toFixed(1)}, ${(city.y - 12).toFixed(1)})` },
        stationsLayer
      );
      el(
        'polygon',
        {
          points: '0,-6.5 6.8,-1.2 5.2,-1.2 5.2,5.2 -5.2,5.2 -5.2,-1.2 -6.8,-1.2',
          fill: 'rgba(20, 14, 10, 0.45)',
          transform: 'translate(0.9, 1.2)',
        },
        sg
      );
      el(
        'polygon',
        {
          points: '0,-6.5 6.8,-1.2 5.2,-1.2 5.2,5.2 -5.2,5.2 -5.2,-1.2 -6.8,-1.2',
          fill: owner.colorHex,
          stroke: '#fffaf0',
          'stroke-width': 1.5,
          'stroke-linejoin': 'round',
        },
        sg
      );
      el('rect', { x: -1.8, y: 1.0, width: 3.6, height: 4.0, rx: 0.7, fill: '#fffaf0', opacity: 0.92 }, sg);
    }

    while (ticketLayer.firstChild) ticketLayer.removeChild(ticketLayer.firstChild);
    for (const [cityId, cNode] of cityNodes.entries()) {
      cNode.halo.setAttribute('opacity', 0);
      cNode.hubRing.setAttribute('opacity', bigSet.has(cityId) ? 0.92 : 0);
    }

    const showMultiBadges = highlightedTickets.length > 1;
    highlightedTickets.forEach((ticket, tIdx) => {
      const a = CITY_BY_ID[ticket.from];
      const b = CITY_BY_ID[ticket.to];
      if (!a || !b) return;

      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - Math.min(70, Math.hypot(b.x - a.x, b.y - a.y) * 0.16);
      const completed = Boolean(ticket._completed);
      const stroke = completed ? '#1da864' : '#f0b22a';
      const arcD = `M ${a.x} ${a.y} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x} ${b.y}`;

      el(
        'path',
        {
          d: arcD,
          fill: 'none',
          stroke: 'rgba(26, 18, 12, 0.78)',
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
        el('circle', { r: 9.5, fill: '#241a12', stroke, 'stroke-width': 2 }, badgeG);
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
