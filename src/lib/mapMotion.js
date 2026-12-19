/**
 * Reduced-motion helpers for Leaflet map flights. Leaflet treats a falsy
 * `duration` (including 0) as "use the default animation duration", so a
 * reduced-motion flight must pass `animate: false` to jump immediately.
 */

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion({
  matchMedia = globalThis.window?.matchMedia?.bind(globalThis.window),
} = {}) {
  if (typeof matchMedia !== 'function') return false;
  return Boolean(matchMedia(REDUCED_MOTION_QUERY)?.matches);
}

export function motionOptions({ reducedMotion = false, duration }) {
  if (reducedMotion) return { animate: false };
  return { duration };
}
