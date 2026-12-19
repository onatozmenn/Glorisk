import { describe, expect, it } from 'vitest';

import { PLANS, checkoutUrl, contactAddress } from './plans.js';

describe('plans', () => {
  it('publishes a free tier and a priced report', () => {
    const report = PLANS.find((plan) => plan.id === 'report');
    expect(report.price).toBe(29);
    expect(PLANS.find((plan) => plan.id === 'map').price).toBe(0);
  });
});

describe('checkoutUrl', () => {
  it('is null for the free plan and for unknown plans', () => {
    expect(checkoutUrl('map', {})).toBeNull();
    expect(checkoutUrl('nope', {})).toBeNull();
  });

  it('is null when the deployment has no checkout configured', () => {
    expect(checkoutUrl('report', {})).toBeNull();
    expect(checkoutUrl('report', { VITE_CHECKOUT_REPORT: '  ' })).toBeNull();
  });

  it('reads the configured payment link for a paid plan', () => {
    expect(checkoutUrl('report', { VITE_CHECKOUT_REPORT: 'https://buy.stripe.com/abc' })).toBe('https://buy.stripe.com/abc');
    expect(checkoutUrl('institutional', { VITE_CHECKOUT_INSTITUTIONAL: 'https://example.com/pay' })).toBe('https://example.com/pay');
  });
});

describe('contactAddress', () => {
  it('is null unless configured', () => {
    expect(contactAddress({})).toBeNull();
    expect(contactAddress({ VITE_CONTACT_EMAIL: '  ' })).toBeNull();
  });

  it('returns the configured address', () => {
    expect(contactAddress({ VITE_CONTACT_EMAIL: 'sales@glorisk.example' })).toBe('sales@glorisk.example');
  });
});
