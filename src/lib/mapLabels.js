/**
 * Country label placement for localized maps (currently Turkish, where the
 * English Esri reference labels are replaced by labels from our own localized
 * country names). Pure functions so placement and collision rules are unit
 * tested without Leaflet.
 */

import { projectToPixel, unprojectFromPixel } from './mapData.js';

export const LABEL_HEIGHT = 14;
export const LABEL_PAD_X = 3;
export const LABEL_PAD_Y = 2;
export const MICRO_LABEL_MIN_ZOOM = 5;

/** Rough width of a 9px uppercase label with tracking, plus breathing room. */
export function estimateLabelWidth(label) {
  return Math.max(16, String(label ?? '').length * 6 + 4);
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
export function layoutCountryLabels(entries, zoom, { selectedId = null, minMicroZoom = MICRO_LABEL_MIN_ZOOM, bounds = null } = {}) {
  const candidates = entries
    .filter((entry) => entry && entry.label && Number.isFinite(entry.latitude) && Number.isFinite(entry.longitude))
    .filter((entry) => entry.id === selectedId || (entry.area ?? 0) > 0 || zoom >= minMicroZoom)
    .map((entry) => {
      const { x, y } = projectToPixel(entry.latitude, entry.longitude, zoom);
      const width = estimateLabelWidth(entry.label);
      const height = LABEL_HEIGHT;
      return {
        ...entry,
        x,
        y,
        width,
        height,
        selected: entry.id === selectedId,
        micro: !((entry.area ?? 0) > 0),
        left: x - width / 2 - LABEL_PAD_X,
        right: x + width / 2 + LABEL_PAD_X,
        top: y - height / 2 - LABEL_PAD_Y,
        bottom: y + height / 2 + LABEL_PAD_Y,
      };
    })
    // A label whose box would be clipped by the map viewport is skipped so
    // long names never appear half-cut at the container edge.
    .filter(
      (entry) =>
        entry.selected ||
        !bounds ||
        (entry.left >= bounds.minX + 2 && entry.right <= bounds.maxX - 2 &&
          entry.top >= bounds.minY + 2 && entry.bottom <= bounds.maxY - 2),
    )
    .sort((a, b) => {
      if (a.selected !== b.selected) return a.selected ? -1 : 1;
      const areaDiff = (b.area ?? 0) - (a.area ?? 0);
      if (Math.abs(areaDiff) > 1e-9) return areaDiff;
      return a.id.localeCompare(b.id);
    });

  const accepted = [];
  for (const candidate of candidates) {
    const overlaps = accepted.some(
      (other) =>
        candidate.left < other.right &&
        candidate.right > other.left &&
        candidate.top < other.bottom &&
        candidate.bottom > other.top,
    );
    if (!overlaps) accepted.push(candidate);
  }
  return accepted;
}
