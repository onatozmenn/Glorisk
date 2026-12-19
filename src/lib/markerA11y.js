/**
 * Keyboard and ARIA wiring for microstate SVG markers. Kept outside the
 * Leaflet React wrapper so focus tracking, tab-order attributes and
 * activation keys can be regression-tested without a browser.
 */

export function microstateClassName(id) {
  return `microstate-marker microstate-${id}`;
}

/** Only the newly focused marker owns focus; stale blurs cannot clear it. */
export function nextFocusedMarkerId(currentId, id, focused) {
  if (focused) return id;
  return currentId === id ? null : currentId;
}

export function isMarkerSelectKey(key) {
  return key === 'Enter' || key === ' ' || key === 'Spacebar';
}

/**
 * Applies the marker's tab-order and ARIA attributes, wires its tooltip and
 * selection listeners, and returns a cleanup callback. Listeners are attached
 * before an active marker is blurred out of the tab order, so leaving the
 * viewport still emits blur/tooltip cleanup and clears the focused id.
 */
export function syncSelectableFeature(
  element,
  layer,
  { id, ariaLabel, selected, tabbable, onSelect, onHover, onLeave, onFocusChange },
) {
  if (!element) return () => {};

  element.setAttribute('tabindex', tabbable ? '0' : '-1');
  if (tabbable) element.removeAttribute('aria-hidden');
  else element.setAttribute('aria-hidden', 'true');
  element.setAttribute('role', 'button');
  element.setAttribute('aria-label', ariaLabel);
  if (selected) element.setAttribute('aria-current', 'true');
  else element.removeAttribute('aria-current');

  const handleFocus = () => {
    onHover(id);
    onFocusChange(id, true);
    layer?.openTooltip?.();
  };
  const handleBlur = () => {
    onLeave(id);
    onFocusChange(id, false);
    layer?.closeTooltip?.();
  };
  const handleKeyDown = (event) => {
    if (!isMarkerSelectKey(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(id);
  };

  element.addEventListener('focus', handleFocus);
  element.addEventListener('blur', handleBlur);
  element.addEventListener('keydown', handleKeyDown);

  const active = element.ownerDocument
    ? element.ownerDocument.activeElement === element
    : false;
  if (!tabbable && active) element.blur();

  return () => {
    element.removeEventListener('focus', handleFocus);
    element.removeEventListener('blur', handleBlur);
    element.removeEventListener('keydown', handleKeyDown);
  };
}

export function syncMicrostateMarker(element, layer, options) {
  return syncSelectableFeature(element, layer, options);
}
