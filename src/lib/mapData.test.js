import { describe, expect, it } from 'vitest';

import { escapeHtml, hasCoordinates, mapTooltipHtml, markerGeometryFor, missingPolygonMarkers } from './mapData.js';

describe('mapData', () => {
  it('rejects missing, out-of-range and 0,0 placeholder coordinates', () => {
    expect(hasCoordinates({ latitude: 52.5, longitude: 13.4 })).toBe(true);
    expect(hasCoordinates({ latitude: null, longitude: 13 })).toBe(false);
    expect(hasCoordinates({ latitude: 0, longitude: 0 })).toBe(false);
    expect(hasCoordinates({ latitude: 95, longitude: 10 })).toBe(false);
    expect(hasCoordinates(null)).toBe(false);
  });

  it('keeps only locatable countries without a polygon', () => {
    const countries = [
      { id: 'DEU', score: 30, latitude: 51.1, longitude: 10.4 },
      { id: 'SGP', score: 24.1, latitude: 1.29, longitude: 103.85 },
      { id: 'PSE', score: 63.8, latitude: null, longitude: null },
      { id: 'XKX', score: 59.9, latitude: 42.5, longitude: 20.9 },
      { id: 'NODATA', score: null, latitude: 12.1, longitude: -61.6 },
    ];
    const markers = missingPolygonMarkers(countries, new Set(['DEU', 'XKX']));
    expect(markers.map((country) => country.id)).toEqual(['SGP', 'NODATA']);
  });

  it('builds marker point geometry only for locatable countries', () => {
    const collection = markerGeometryFor([
      { id: 'SGP', name: 'Singapore', latitude: 1.29, longitude: 103.85 },
      { id: 'CUW', name: 'Curacao', latitude: null, longitude: null },
    ]);
    expect(collection.features).toHaveLength(1);
    expect(collection.features[0]).toMatchObject({
      id: 'SGP',
      geometry: { type: 'Point', coordinates: [103.85, 1.29] },
    });
  });

  it('renders a richer escaped tooltip with score, rank and band', () => {
    const html = mapTooltipHtml(
      { name: 'Bosnia & Herzegovina', score: 44.8, rank: 57, band: { id: 'high' } },
      null,
      {
        countryName: (country) => country.name,
        bandLabel: (band) => (band.id === 'high' ? 'High' : band.id),
        noData: 'No data',
      },
    );
    expect(html).toBe('<strong>Bosnia &amp; Herzegovina</strong><span>45/100 · #57 · High</span>');
  });

  it('falls back to feature names and the no-data label', () => {
    const html = mapTooltipHtml(
      { id: 'TWN', score: null },
      { properties: { name: 'Taiwan' } },
      { countryName: () => 'Taiwan', bandLabel: () => '', noData: 'No data' },
    );
    expect(html).toBe('<strong>Taiwan</strong><span>No data</span>');
    expect(escapeHtml('<script>')).toBe('&lt;script&gt;');
  });
});
