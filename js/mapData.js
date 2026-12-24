/**
 * Iron Rails — Backward-Compatible Map Data Re-Exports (pure ESM, no DOM)
 * Primary map & expansion definitions live under ./maps/.
 */

export {
  MAP_VIEWBOX,
  LANDMASS_PATHS,
  CITIES,
  CITY_BY_ID,
  ROUTES,
  ROUTE_BY_ID,
  DESTINATION_TICKETS,
} from './maps/northAmerica.js';

export {
  MAPS,
  MAP_BY_ID,
  DEFAULT_MAP_ID,
  getMap,
  getExpansion,
} from './maps/index.js';
