/**
 * Country label placement for localized maps (currently Turkish, where the
 * English Esri reference labels are replaced by labels from our own localized
 * country names). Pure functions so placement and collision rules are unit
 * tested without Leaflet.
 */

import { projectToPixel, unprojectFromPixel } from './mapData.js';

export const LABEL_HEIGHT = 14;
export const OCEAN_LABEL_HEIGHT = 16;
export const LABEL_PAD_X = 3;
export const LABEL_PAD_Y = 2;
export const MICRO_LABEL_MIN_ZOOM = 5;

/**
 * Small Turkish hydrographic label set for the localized map. Centres sit in
 * open water; minZoom keeps small seas for closer views while oceans anchor
 * the world view. Coordinates are geographic centres, not political data.
 */
export const HYDRO_LABELS = [
  { id: 'pacific', label: 'Büyük Okyanus', latitude: 0, longitude: -155, kind: 'ocean', minZoom: 2, priority: 0 },
  { id: 'atlantic', label: 'Atlas Okyanusu', latitude: 26, longitude: -40, kind: 'ocean', minZoom: 2, priority: 0 },
  { id: 'indian', label: 'Hint Okyanusu', latitude: -18, longitude: 80, kind: 'ocean', minZoom: 2, priority: 0 },
  { id: 'arctic', label: 'Kuzey Buz Denizi', latitude: 80, longitude: 0, kind: 'ocean', minZoom: 2, priority: 0 },
  { id: 'black-sea', label: 'Karadeniz', latitude: 43.2, longitude: 34.4, kind: 'sea', minZoom: 2, priority: 1, compactCore: true, compactMinZoom: 2 },
  { id: 'mediterranean', label: 'Akdeniz', latitude: 34.3, longitude: 20, kind: 'sea', minZoom: 2, priority: 1, compactCore: true, compactMinZoom: 2 },
  { id: 'caspian', label: 'Hazar Denizi', latitude: 41.5, longitude: 50.7, kind: 'sea', minZoom: 2, priority: 1 },
  { id: 'red-sea', label: 'Kızıldeniz', latitude: 20, longitude: 38, kind: 'sea', minZoom: 2, priority: 1 },
  { id: 'arabian-sea', label: 'Umman Denizi', latitude: 17.5, longitude: 63, kind: 'sea', minZoom: 2, priority: 1 },
  { id: 'bay-of-bengal', label: 'Bengal Körfezi', latitude: 15, longitude: 88, kind: 'sea', minZoom: 2, priority: 1 },
  { id: 'south-china-sea', label: 'Güney Çin Denizi', latitude: 15, longitude: 114, kind: 'sea', minZoom: 2, priority: 1 },
  { id: 'sea-of-japan', label: 'Japon Denizi', latitude: 40, longitude: 135, kind: 'sea', minZoom: 2, priority: 1 },
  { id: 'gulf-of-mexico', label: 'Meksika Körfezi', latitude: 25, longitude: -90, kind: 'sea', minZoom: 2, priority: 1 },
  { id: 'caribbean', label: 'Karayip Denizi', latitude: 15, longitude: -75, kind: 'sea', minZoom: 2, priority: 1 },
  { id: 'persian-gulf', label: 'Basra Körfezi', latitude: 26.5, longitude: 52, kind: 'sea', minZoom: 3, priority: 2 },
  { id: 'east-china-sea', label: 'Doğu Çin Denizi', latitude: 28, longitude: 125, kind: 'sea', minZoom: 3, priority: 2 },
  { id: 'bay-of-biscay', label: 'Biskay Körfezi', latitude: 45, longitude: -5, kind: 'sea', minZoom: 3, priority: 2 },
  { id: 'north-sea', label: 'Kuzey Denizi', latitude: 56, longitude: 3, kind: 'sea', minZoom: 3, priority: 2 },
  { id: 'baltic', label: 'Baltık Denizi', latitude: 57.5, longitude: 19.5, kind: 'sea', minZoom: 3, priority: 2 },
  { id: 'gulf-of-guinea', label: 'Gine Körfezi', latitude: 1.5, longitude: 2, kind: 'sea', minZoom: 3, priority: 2 },
  { id: 'aegean', label: 'Ege Denizi', shortLabel: 'Ege', latitude: 37.6, longitude: 25.2, kind: 'sea', minZoom: 3, priority: 2, compactCore: true, compactMinZoom: 2 },
  { id: 'sea-of-marmara', label: 'Marmara Denizi', latitude: 40.7, longitude: 28.2, kind: 'sea', minZoom: 4, priority: 2 },
  { id: 'adriatic', label: 'Adriyatik Denizi', latitude: 43, longitude: 15, kind: 'sea', minZoom: 4, priority: 2 },
];

/** Rough width of a 9px uppercase label with tracking, plus breathing room. */
export function estimateLabelWidth(label) {
  return Math.max(16, String(label ?? '').length * 6 + 4);
}

function estimateHydroWidth(label, kind, dense = false) {
  const text = String(label ?? '');
  if (dense) return Math.max(14, text.length * 5.4 + 4);
  return kind === 'ocean' ? Math.max(22, text.length * 8.2 + 6) : Math.max(16, text.length * 5.8 + 4);
}

function boxesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function insideBounds(box, bounds) {
  return box.left >= bounds.minX + 2 && box.right <= bounds.maxX - 2 &&
    box.top >= bounds.minY + 2 && box.bottom <= bounds.maxY - 2;
}

/**
 * Clamps label layout to the part of the map a bottom overlay (the mobile
 * detail sheet) leaves visible. Bounds are in projected pixels at the current
 * zoom; `bottomInset` is measured in CSS pixels from the bottom edge.
 */
export function visibleLabelBounds(bounds, bottomInset = 0) {
  if (!bounds || !(bottomInset > 0)) return bounds;
  return {
    ...bounds,
    maxY: Math.max(bounds.minY, bounds.maxY - bottomInset),
  };
}

function ringAreaCentroid(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return null;
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const a = projectToPixel(ring[i][1], ring[i][0], 0);
    const b = projectToPixel(ring[i + 1][1], ring[i + 1][0], 0);
    const cross = a.x * b.y - b.x * a.y;
    twiceArea += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(twiceArea) < 1e-9) return null;
  return {
    area: Math.abs(twiceArea / 2),
    x: cx / (3 * twiceArea),
    y: cy / (3 * twiceArea),
  };
}

/**
 * One label anchor per country polygon: the centroid of its largest ring.
 * Picking the largest polygon keeps labels on the mainland for countries with
 * overseas territories or many islands (France, USA, Indonesia, Japan…).
 */
export function labelAnchorsFromGeometry(geometry) {
  const anchors = new Map();
  for (const feature of geometry?.features ?? []) {
    const id = feature?.id;
    if (!id) continue;
    const { type, coordinates } = feature.geometry ?? {};
    const polygons = type === 'Polygon' ? [coordinates] : type === 'MultiPolygon' ? coordinates : [];
    let best = null;
    for (const polygon of polygons) {
      const candidate = ringAreaCentroid(polygon?.[0]);
      if (candidate && (!best || candidate.area > best.area)) best = candidate;
    }
    if (!best) continue;
    const { latitude, longitude } = unprojectFromPixel(best.x, best.y, 0);
    anchors.set(id, { latitude, longitude, area: best.area });
  }
  return anchors;
}

/**
 * Greedy collision-aware label layout in screen pixels at a given zoom.
 * Selected country first, then larger polygons, then ISO3; microstates (area 0)
 * wait until zoom >= 5 unless selected. Accepted labels never overlap.
 */
/** Screen box for one country label at a given zoom, in projected pixels. */
export function countryLabelBox(entry, zoom) {
  const { x, y } = projectToPixel(entry.latitude, entry.longitude, zoom);
  const width = estimateLabelWidth(entry.label);
  const height = LABEL_HEIGHT;
  return {
    ...entry,
    x,
    y,
    width,
    height,
    left: x - width / 2 - LABEL_PAD_X,
    right: x + width / 2 + LABEL_PAD_X,
    top: y - height / 2 - LABEL_PAD_Y,
    bottom: y + height / 2 + LABEL_PAD_Y,
  };
}

export function layoutCountryLabels(
  entries,
  zoom,
  { selectedId = null, minMicroZoom = MICRO_LABEL_MIN_ZOOM, bounds = null, occupied = [] } = {},
) {
  const candidates = entries
    .filter((entry) => entry && entry.label && Number.isFinite(entry.latitude) && Number.isFinite(entry.longitude))
    .filter((entry) => entry.id === selectedId || (entry.area ?? 0) > 0 || zoom >= minMicroZoom)
    .map((entry) => ({
      ...countryLabelBox(entry, zoom),
      selected: entry.id === selectedId,
      micro: !((entry.area ?? 0) > 0),
    }))
    // A label whose box would be clipped by the map viewport is skipped so
    // long names never appear half-cut at the container edge.
    .filter((entry) => entry.selected || !bounds || insideBounds(entry, bounds))
    .sort((a, b) => {
      if (a.selected !== b.selected) return a.selected ? -1 : 1;
      const areaDiff = (b.area ?? 0) - (a.area ?? 0);
      if (Math.abs(areaDiff) > 1e-9) return areaDiff;
      return a.id.localeCompare(b.id);
    });

  const accepted = [];
  for (const candidate of candidates) {
    if (accepted.some((other) => boxesOverlap(candidate, other))) continue;
    // Reserved water labels can displace lower-priority countries, but never
    // the selected country.
    if (!candidate.selected && occupied.some((box) => boxesOverlap(candidate, box))) continue;
    accepted.push(candidate);
  }
  return accepted;
}

/**
 * Collision-aware hydrographic labels. Water labels only fill space left free
 * by other labels and never move a country label.
 *
 * `compact` enables the narrow-viewport priority pass: core Turkish seas
 * (Karadeniz, Akdeniz, Ege) use short labels and denser boxes at zoom 2 so
 * they survive a phone-width world view; callers can pass them first with
 * `occupied` set only to the selected country box, then feed the accepted
 * boxes as `occupied` into `layoutCountryLabels`.
 */
export function layoutHydroLabels(entries, zoom, { bounds = null, occupied = [], compact = false } = {}) {
  const dense = compact && zoom <= 2;
  const candidates = entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => {
      if (!entry || !entry.label) return false;
      const minZoom = dense && Number.isFinite(entry.compactMinZoom)
        ? Math.min(entry.minZoom ?? 2, entry.compactMinZoom)
        : (entry.minZoom ?? 2);
      return zoom >= minZoom;
    })
    .map(({ entry, index }) => {
      const label = dense && entry.shortLabel ? entry.shortLabel : entry.label;
      const { x, y } = projectToPixel(entry.latitude, entry.longitude, zoom);
      const width = estimateHydroWidth(label, entry.kind, dense);
      const height = dense ? 8 : (entry.kind === 'ocean' ? OCEAN_LABEL_HEIGHT : LABEL_HEIGHT);
      const padX = dense ? 2 : LABEL_PAD_X;
      const padY = dense ? 1 : LABEL_PAD_Y;
      return {
        id: entry.id,
        label,
        kind: entry.kind ?? 'sea',
        latitude: entry.latitude,
        longitude: entry.longitude,
        priority: entry.priority ?? 2,
        index,
        x,
        y,
        width,
        height,
        left: x - width / 2 - padX,
        right: x + width / 2 + padX,
        top: y - height / 2 - padY,
        bottom: y + height / 2 + padY,
      };
    })
    .filter((candidate) => !bounds || insideBounds(candidate, bounds))
    .sort((a, b) => a.priority - b.priority || a.index - b.index);

  const accepted = [];
  for (const candidate of candidates) {
    if (occupied.some((box) => boxesOverlap(candidate, box))) continue;
    if (accepted.some((other) => boxesOverlap(candidate, other))) continue;
    accepted.push(candidate);
  }
  return accepted;
}
