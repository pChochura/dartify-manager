import { describe, it, expect } from 'vitest';
import { getBillingCyclePeriod } from './cycle';

describe('getBillingCyclePeriod', () => {
  it('handles anchor day 1 correctly on the 15th of the month', () => {
    const now = new Date(Date.UTC(2026, 4, 15, 12, 0, 0)); // May 15, 2026
    const { periodStart, periodEnd, cycleAnchorDay } = getBillingCyclePeriod(1, now);

    expect(cycleAnchorDay).toBe(1);
    expect(periodStart.toISOString()).toBe('2026-05-01T00:00:00.000Z');
    expect(periodEnd.toISOString()).toBe('2026-06-01T00:00:00.000Z');
  });

  it('handles anchor day 15 before the anchor time', () => {
    const now = new Date(Date.UTC(2026, 4, 10, 8, 30, 0)); // May 10, 2026
    const { periodStart, periodEnd } = getBillingCyclePeriod(15, now);

    expect(periodStart.toISOString()).toBe('2026-04-15T00:00:00.000Z');
    expect(periodEnd.toISOString()).toBe('2026-05-15T00:00:00.000Z');
  });

  it('handles anchor day 15 on or after the anchor time', () => {
    const now = new Date(Date.UTC(2026, 4, 15, 0, 0, 0)); // May 15, 2026 00:00
    const { periodStart, periodEnd } = getBillingCyclePeriod(15, now);

    expect(periodStart.toISOString()).toBe('2026-05-15T00:00:00.000Z');
    expect(periodEnd.toISOString()).toBe('2026-06-15T00:00:00.000Z');
  });

  it('handles year boundary rollover (January before anchor day)', () => {
    const now = new Date(Date.UTC(2026, 0, 5, 10, 0, 0)); // Jan 5, 2026
    const { periodStart, periodEnd } = getBillingCyclePeriod(20, now);

    expect(periodStart.toISOString()).toBe('2025-12-20T00:00:00.000Z');
    expect(periodEnd.toISOString()).toBe('2026-01-20T00:00:00.000Z');
  });

  it('handles year boundary rollover (December after anchor day)', () => {
    const now = new Date(Date.UTC(2026, 11, 25, 10, 0, 0)); // Dec 25, 2026
    const { periodStart, periodEnd } = getBillingCyclePeriod(20, now);

    expect(periodStart.toISOString()).toBe('2026-12-20T00:00:00.000Z');
    expect(periodEnd.toISOString()).toBe('2027-01-20T00:00:00.000Z');
  });

  it('clamps day 31 in shorter months like February and April', () => {
    // In February 2026 (non-leap year, 28 days)
    const nowInFeb = new Date(Date.UTC(2026, 1, 15, 12, 0, 0)); // Feb 15, 2026
    const febCycle = getBillingCyclePeriod(31, nowInFeb);

    // Prior month was Jan 31
    expect(febCycle.periodStart.toISOString()).toBe('2026-01-31T00:00:00.000Z');
    // February ends on clamped day 28
    expect(febCycle.periodEnd.toISOString()).toBe('2026-02-28T00:00:00.000Z');
  });
});
