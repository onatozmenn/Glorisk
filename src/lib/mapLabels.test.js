import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { labelAnchorsFromGeometry, layoutCountryLabels } from './mapLabels.js';
import { projectToPixel } from './mapData.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const geometry = JSON.parse(fs.readFileSync(path.join(root, 'public/data/world.geo.json'), 'utf8'));
const countries = JSON.parse(fs.readFileSync(path.join(root, 'public/data/countries.json'), 'utf8')).countries;
const anchors = labelAnchorsFromGeometry(geometry);

function overlaps(a, b) {
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
}

describe('mapLabels', () => {
  it('places every polygon label in its country, not on an overseas territory', () => {
    expect(anchors.size).toBe(new Set(geometry.features.map((feature) => feature.id)).size);
    const turkiye = anchors.get('TUR');
    expect(turkiye.latitude).toBeGreaterThan(38);
    expect(turkiye.latitude).toBeLessThan(41);
    expect(turkiye.longitude).toBeGreaterThan(32);
    expect(turkiye.longitude).toBeLessThan(42);
    const france = anchors.get('FRA');
    expect(france.latitude).toBeGreaterThan(44);
    expect(france.latitude).toBeLessThan(49);
    expect(france.longitude).toBeGreaterThan(-3);
    expect(france.longitude).toBeLessThan(6);
    const usa = anchors.get('USA');
    expect(usa.latitude).toBeGreaterThan(35);
    expect(usa.latitude).toBeLessThan(44);
    expect(usa.longitude).toBeGreaterThan(-108);
    expect(usa.longitude).toBeLessThan(-90);
  });

  it('never lets accepted labels overlap and shows more labels as the map zooms in', () => {
    const entries = [...anchors.entries()].map(([id, anchor]) => ({
      id,
      label: id.repeat(2),
      latitude: anchor.latitude,
      longitude: anchor.longitude,
      area: anchor.area,
    }));
    const counts = [];
    for (const zoom of [2, 3, 4, 5, 6]) {
      const placed = layoutCountryLabels(entries, zoom);
      counts.push(placed.length);
      for (let i = 0; i < placed.length; i += 1) {
        for (let j = i + 1; j < placed.length; j += 1) {
          expect(overlaps(placed[i], placed[j]), `overlap at zoom ${zoom}: ${placed[i].id}/${placed[j].id}`).toBe(false);
        }
      }
      expect(placed.some((entry) => entry.id === 'TUR')).toBe(true);
    }
    expect(counts[0]).toBeGreaterThan(5);
    expect(counts[2]).toBeGreaterThan(counts[0]);
    expect(counts[4]).toBeGreaterThan(counts[2]);
  });

  it('always includes the selected country and keeps microstates back until zoom 5', () => {
    const entries = [
      { id: 'RUS', label: 'Rusya', latitude: 60, longitude: 90, area: 100 },
      { id: 'CUW', label: 'Curaçao', latitude: 12.1, longitude: -68.93, area: 0 },
      { id: 'SXM', label: 'Sint Maarten', latitude: 18.04, longitude: -63.05, area: 0 },
      { id: 'TUR', label: 'Türkiye', latitude: 39, longitude: 35, area: 50 },
    ];
    const world = layoutCountryLabels(entries, 2);
    expect(world.map((entry) => entry.id)).not.toContain('CUW');
    expect(world.some((entry) => entry.id === 'RUS')).toBe(true);
    const selected = layoutCountryLabels(entries, 2, { selectedId: 'CUW' });
    expect(selected[0]).toMatchObject({ id: 'CUW', selected: true });
    expect(selected.map((entry) => entry.id)).toContain('CUW');
    const regional = layoutCountryLabels(entries, 5);
    expect(regional.map((entry) => entry.id)).toEqual(expect.arrayContaining(['CUW', 'SXM', 'TUR']));
  });

  it('drops labels that would be clipped at the viewport edge unless selected', () => {
    const entries = [
      { id: 'USA', label: 'Amerika Birleşik Devletleri', latitude: 39, longitude: -98, area: 100 },
      { id: 'TUR', label: 'Türkiye', latitude: 39, longitude: 35, area: 50 },
    ];
    // Narrow viewport around Turkey in projected pixels at zoom 2 (world 1024).
    const center = projectToPixel(39, 35, 2);
    const bounds = { minX: center.x - 80, minY: center.y - 60, maxX: center.x + 80, maxY: center.y + 60 };
    const placed = layoutCountryLabels(entries, 2, { bounds });
    expect(placed.map((entry) => entry.id)).toEqual(['TUR']);
    expect(layoutCountryLabels(entries, 2, { bounds, selectedId: 'USA' })[0]).toMatchObject({ id: 'USA', selected: true });
  });

  it('falls back cleanly when anchors are missing or malformed', () => {
    expect(labelAnchorsFromGeometry(null).size).toBe(0);
    expect(layoutCountryLabels([{ id: 'X', label: 'X', latitude: null, longitude: 1, area: 1 }], 2)).toEqual([]);
    // Real dataset sanity: 180 polygons anchor, 38 microstates use their coordinates.
    const located = countries.filter((country) => anchors.has(country.id) || Number.isFinite(country.latitude));
    expect(located).toHaveLength(210);
  });
});
