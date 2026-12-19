import { syncSelectableFeature } from './markerA11y.js';

/** SVG path class names for selectable country polygons. */
export function countryPolygonClassName(id) {
  return `country-polygon country-${id}`;
}

/** Apply keyboard, ARIA and tooltip wiring to one country polygon path. */
export function syncCountryPolygon(element, layer, options) {
  return syncSelectableFeature(element, layer, options);
}
