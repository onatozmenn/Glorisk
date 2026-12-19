import { describe, expect, it, vi } from 'vitest';

import {
  isMarkerSelectKey,
  microstateClassName,
  nextFocusedMarkerId,
  syncMicrostateMarker,
} from './markerA11y.js';

class FakeElement {
  constructor(document) {
    this.ownerDocument = document;
    this.attributes = new Map();
    this.listeners = new Map();
    this.blurCalls = 0;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  addEventListener(type, handler) {
    const handlers = this.listeners.get(type) ?? [];
    handlers.push(handler);
    this.listeners.set(type, handlers);
  }

  removeEventListener(type, handler) {
    const handlers = this.listeners.get(type) ?? [];
    this.listeners.set(type, handlers.filter((entry) => entry !== handler));
  }

  dispatch(type, event = {}) {
    for (const handler of [...(this.listeners.get(type) ?? [])]) handler(event);
  }

  focus() {
    this.ownerDocument.activeElement = this;
    this.dispatch('focus');
  }

  blur() {
    this.blurCalls += 1;
    if (this.ownerDocument.activeElement === this) this.ownerDocument.activeElement = null;
    this.dispatch('blur');
  }
}

function createCallbacks() {
  const calls = { select: [], hover: [], leave: [], focus: [] };
  return {
    calls,
    onSelect: vi.fn((id) => calls.select.push(id)),
    onHover: vi.fn((id) => calls.hover.push(id)),
    onLeave: vi.fn((id) => calls.leave.push(id)),
    onFocusChange: vi.fn((id, focused) => calls.focus.push([id, focused])),
  };
}

function keydown(key) {
  return {
    key,
    defaultPrevented: false,
    propagationStopped: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    stopPropagation() {
      this.propagationStopped = true;
    },
  };
}

describe('microstate marker accessibility wiring', () => {
  it('builds stable marker classes and recognizes activation keys', () => {
    expect(microstateClassName('SXM')).toBe('microstate-marker microstate-SXM');
    expect(isMarkerSelectKey('Enter')).toBe(true);
    expect(isMarkerSelectKey(' ')).toBe(true);
    expect(isMarkerSelectKey('Spacebar')).toBe(true);
    expect(isMarkerSelectKey('Escape')).toBe(false);
    expect(isMarkerSelectKey('Tab')).toBe(false);
  });

  it('keeps the latest focused marker and ignores stale blur events', () => {
    expect(nextFocusedMarkerId(null, 'AND', true)).toBe('AND');
    expect(nextFocusedMarkerId('AND', 'SXM', true)).toBe('SXM');
    // Blur from the previously focused marker must not clear the new one.
    expect(nextFocusedMarkerId('SXM', 'AND', false)).toBe('SXM');
    expect(nextFocusedMarkerId('SXM', 'SXM', false)).toBeNull();
    expect(nextFocusedMarkerId(null, 'SXM', false)).toBeNull();
  });

  it('applies ARIA attributes and opens/closes the tooltip on focus/blur', () => {
    const { calls, ...handlers } = createCallbacks();
    const document = { activeElement: null };
    const element = new FakeElement(document);
    const layer = { openTooltip: vi.fn(), closeTooltip: vi.fn() };
    const cleanup = syncMicrostateMarker(element, layer, {
      id: 'SXM',
      ariaLabel: 'Sint Maarten, 61/100. Press Enter or Space to select.',
      selected: true,
      tabbable: true,
      ...handlers,
    });

    expect(element.getAttribute('tabindex')).toBe('0');
    expect(element.getAttribute('aria-hidden')).toBeNull();
    expect(element.getAttribute('role')).toBe('button');
    expect(element.getAttribute('aria-label')).toContain('Sint Maarten');
    expect(element.getAttribute('aria-current')).toBe('true');

    element.focus();
    expect(calls.hover).toEqual(['SXM']);
    expect(calls.focus).toEqual([['SXM', true]]);
    expect(layer.openTooltip).toHaveBeenCalledTimes(1);

    element.blur();
    expect(calls.leave).toEqual(['SXM']);
    expect(calls.focus).toEqual([['SXM', true], ['SXM', false]]);
    expect(layer.closeTooltip).toHaveBeenCalledTimes(1);

    cleanup();
    element.focus();
    element.blur();
    expect(layer.openTooltip).toHaveBeenCalledTimes(1);
    expect(layer.closeTooltip).toHaveBeenCalledTimes(1);
  });

  it('selects with Enter or Space and ignores other keys', () => {
    const { calls, ...handlers } = createCallbacks();
    const document = { activeElement: null };
    const element = new FakeElement(document);
    const cleanup = syncMicrostateMarker(
      element,
      { openTooltip() {}, closeTooltip() {} },
      {
        id: 'ABW',
        ariaLabel: 'Aruba',
        selected: false,
        tabbable: true,
        ...handlers,
      },
    );

    const enter = keydown('Enter');
    element.dispatch('keydown', enter);
    expect(enter.defaultPrevented).toBe(true);
    expect(enter.propagationStopped).toBe(true);

    const space = keydown(' ');
    element.dispatch('keydown', space);
    expect(space.defaultPrevented).toBe(true);

    const legacySpace = keydown('Spacebar');
    element.dispatch('keydown', legacySpace);
    expect(legacySpace.defaultPrevented).toBe(true);

    const escape = keydown('Escape');
    element.dispatch('keydown', escape);
    expect(escape.defaultPrevented).toBe(false);
    expect(escape.propagationStopped).toBe(false);

    expect(calls.select).toEqual(['ABW', 'ABW', 'ABW']);
    cleanup();
  });

  it('syncs tabindex, aria-hidden and aria-current when visibility changes', () => {
    const { ...handlers } = createCallbacks();
    const document = { activeElement: null };
    const element = new FakeElement(document);
    const layer = { openTooltip() {}, closeTooltip() {} };
    const base = { id: 'AND', ariaLabel: 'Andorra', ...handlers };

    let cleanup = syncMicrostateMarker(element, layer, {
      ...base,
      selected: true,
      tabbable: true,
    });
    expect(element.getAttribute('tabindex')).toBe('0');
    expect(element.getAttribute('aria-hidden')).toBeNull();
    expect(element.getAttribute('aria-current')).toBe('true');
    cleanup();

    // Selected but unfocused marker panned out of the viewport/behind sheet.
    cleanup = syncMicrostateMarker(element, layer, {
      ...base,
      selected: true,
      tabbable: false,
    });
    expect(element.getAttribute('tabindex')).toBe('-1');
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.getAttribute('aria-current')).toBe('true');
    expect(element.getAttribute('role')).toBe('button');
    expect(element.getAttribute('aria-label')).toBe('Andorra');
    cleanup();

    // Back in view and no longer selected.
    syncMicrostateMarker(element, layer, {
      ...base,
      selected: false,
      tabbable: true,
    });
    expect(element.getAttribute('tabindex')).toBe('0');
    expect(element.getAttribute('aria-hidden')).toBeNull();
    expect(element.getAttribute('aria-current')).toBeNull();
  });

  it('blurs an active marker that leaves the tab order and clears focus/tooltip', () => {
    const { calls, ...handlers } = createCallbacks();
    const document = { activeElement: null };
    const element = new FakeElement(document);
    const layer = { openTooltip: vi.fn(), closeTooltip: vi.fn() };
    const config = {
      id: 'AND',
      ariaLabel: 'Andorra',
      selected: false,
      tabbable: true,
      ...handlers,
    };

    const cleanup = syncMicrostateMarker(element, layer, config);
    element.focus();
    // React runs effect cleanup before the next effect; the DOM node stays active.
    cleanup();
    expect(document.activeElement).toBe(element);

    syncMicrostateMarker(element, layer, { ...config, tabbable: false });
    expect(element.blurCalls).toBe(1);
    expect(document.activeElement).toBeNull();
    expect(element.getAttribute('tabindex')).toBe('-1');
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(calls.focus.at(-1)).toEqual(['AND', false]);
    expect(calls.leave).toEqual(['AND']);
    expect(layer.closeTooltip).toHaveBeenCalledTimes(1);
  });

  it('tolerates a missing SVG path during first render', () => {
    const cleanup = syncMicrostateMarker(undefined, undefined, {
      id: 'SXM',
      ariaLabel: 'Sint Maarten',
      selected: false,
      tabbable: true,
      onSelect() {},
      onHover() {},
      onLeave() {},
      onFocusChange() {},
    });
    expect(() => cleanup()).not.toThrow();
  });
});
