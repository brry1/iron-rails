/**
 * Iron Rails — Map & Expansion Pack Registry (pure ESM, no DOM)
 */

import { NORTH_AMERICA_MAP } from './northAmerica.js';
import { EUROPE_MAP } from './europe.js';
import { JAPAN_MAP } from './japan.js';

export const MAPS = [NORTH_AMERICA_MAP, EUROPE_MAP, JAPAN_MAP];

export const MAP_BY_ID = Object.fromEntries(MAPS.map((m) => [m.id, m]));

export const DEFAULT_MAP_ID = 'north_america';

export function getMap(mapId) {
  return MAP_BY_ID[mapId] || MAP_BY_ID[DEFAULT_MAP_ID];
}

export function getExpansion(mapId, expansionId) {
  const map = getMap(mapId);
  return (
    map.expansions.find((e) => e.id === expansionId) ||
    map.expansions.find((e) => e.id === map.defaultExpansionId) ||
    map.expansions[0]
  );
}

export { NORTH_AMERICA_MAP, EUROPE_MAP, JAPAN_MAP };
