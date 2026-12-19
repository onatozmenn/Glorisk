import { describe, expect, it, vi } from 'vitest';

import { countryPolygonClassName, syncCountryPolygon } from './countryA11y.js';

class FakeElement {
  constructor() {
    this.attributes = new Map();
    this.listeners = new Map();
    this.ownerDocument = { activeElement: null };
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
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((entry) => entry !== handler));
  }

  dispatch(type, event = {}) {
    for (const handler of [...(this.listeners.get(type) ?? [])]) handler(event);
  }
}

describe('country polygon accessibility wiring', () => {
  it('builds the polygon class from the country id', () => {
    expect(countryPolygonClassName('FRA')).toBe('country-polygon country-FRA');
  });

  it('wires ARIA attributes, tooltip focus sync and Enter/Space selection', () => {
    const element = new FakeElement();
    const layer = { openTooltip: vi.fn(), closeTooltip: vi.fn() };
    const calls = { select: [], hover: [], leave: [], focus: [] };
    const cleanup = syncCountryPolygon(element, layer, {
      id: 'FRA',
      ariaLabel: 'France, 32/100. Press Enter or Space to select.',
      selected: true,
      tabbable: true,
      onSelect: (id) => calls.select.push(id),
      onHover: (id) => calls.hover.push(id),
      onLeave: (id) => calls.leave.push(id),
      onFocusChange: (id, focused) => calls.focus.push([id, focused]),
    });

    expect(element.getAttribute('role')).toBe('button');
    expect(element.getAttribute('tabindex')).toBe('0');
    expect(element.getAttribute('aria-label')).toContain('France');
    expect(element.getAttribute('aria-current')).toBe('true');
    expect(element.getAttribute('aria-hidden')).toBeNull();

    element.dispatch('focus');
    expect(calls.hover).toEqual(['FRA']);
    expect(calls.focus).toEqual([['FRA', true]]);
    expect(layer.openTooltip).toHaveBeenCalledTimes(1);

    for (const key of ['Enter', ' ']) {
      const event = {
        key,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      };
      element.dispatch('keydown', event);
      expect(event.preventDefault).toHaveBeenCalledTimes(1);
      expect(event.stopPropagation).toHaveBeenCalledTimes(1);
    }
    expect(calls.select).toEqual(['FRA', 'FRA']);

    const ignored = { key: 'Tab', preventDefault: vi.fn(), stopPropagation: vi.fn() };
    element.dispatch('keydown', ignored);
    expect(ignored.preventDefault).not.toHaveBeenCalled();
    expect(calls.select).toHaveLength(2);

    element.dispatch('blur');
    expect(calls.leave).toEqual(['FRA']);
    expect(calls.focus.at(-1)).toEqual(['FRA', false]);
    expect(layer.closeTooltip).toHaveBeenCalledTimes(1);

    cleanup();
    element.dispatch('focus');
    expect(layer.openTooltip).toHaveBeenCalledTimes(1);
  });
});
