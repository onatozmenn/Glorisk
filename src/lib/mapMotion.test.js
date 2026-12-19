import { describe, expect, it, vi } from 'vitest';

import {
  REDUCED_MOTION_QUERY,
  motionOptions,
  prefersReducedMotion,
} from './mapMotion.js';

describe('map motion options', () => {
  it('uses animate:false instead of falsy duration 0 for reduced motion', () => {
    const polygonFlight = motionOptions({ reducedMotion: true, duration: 1.1 });
    expect(polygonFlight).toEqual({ animate: false });
    expect(polygonFlight).not.toHaveProperty('duration');
    // Leaflet's flyTo/flyToBounds check options.animate === false and jump via setView.
    expect(polygonFlight.animate).toBe(false);

    expect(motionOptions({ reducedMotion: true, duration: 0.8 })).toEqual({
      animate: false,
    });
  });

  it('keeps the explicit durations when animation is allowed', () => {
    expect(motionOptions({ reducedMotion: false, duration: 1.1 })).toEqual({
      duration: 1.1,
    });
    expect(motionOptions({ duration: 0.8 })).toEqual({
      duration: 0.8,
    });
  });

  it('queries the exact reduced-motion media query', () => {
    const matchMedia = vi.fn(() => ({ matches: true }));
    expect(prefersReducedMotion({ matchMedia })).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith(REDUCED_MOTION_QUERY);
    expect(REDUCED_MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)');

    expect(prefersReducedMotion({ matchMedia: () => ({ matches: false }) })).toBe(false);
  });

  it('defaults to false when matchMedia is unavailable', () => {
    expect(prefersReducedMotion({ matchMedia: undefined })).toBe(false);
    expect(prefersReducedMotion({ matchMedia: null })).toBe(false);
  });
});
