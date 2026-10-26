import { describe, expect, it } from 'vitest';
import {
  isTournamentScheduled,
  isTournamentTodayOrPast,
  isCheckInDeadlinePassed,
  calculateOffsetDeadline,
  getCheckInWindowStatus,
  toDateTimeLocalString,
  fromDateTimeLocalString,
} from './schedule';

describe('schedule domain rules', () => {
  it('detects if tournament is scheduled', () => {
    expect(isTournamentScheduled(null)).toBe(false);
    expect(isTournamentScheduled(undefined)).toBe(false);
    expect(isTournamentScheduled('')).toBe(false);
    expect(isTournamentScheduled('invalid-date')).toBe(false);
    expect(isTournamentScheduled('2026-10-24T18:00:00.000Z')).toBe(true);
  });

  it('determines if check-in deadline has passed', () => {
    const deadline = '2026-10-24T17:45:00.000Z';
    const before = new Date('2026-10-24T17:30:00.000Z');
    const at = new Date('2026-10-24T17:45:00.000Z');
    const after = new Date('2026-10-24T17:50:00.000Z');

    expect(isCheckInDeadlinePassed(deadline, before)).toBe(false);
    expect(isCheckInDeadlinePassed(deadline, at)).toBe(true);
    expect(isCheckInDeadlinePassed(deadline, after)).toBe(true);
    expect(isCheckInDeadlinePassed(null, after)).toBe(false);
  });

  it('calculates offset deadline correctly', () => {
    const start = '2026-10-24T18:00:00.000Z';
    const deadline15 = calculateOffsetDeadline(start, 15);
    expect(deadline15).toBe('2026-10-24T17:45:00.000Z');

    const deadline0 = calculateOffsetDeadline(start, 0);
    expect(deadline0).toBe('2026-10-24T18:00:00.000Z');

    expect(calculateOffsetDeadline('invalid', 15)).toBeNull();
  });

  it('returns check-in window statuses correctly', () => {
    expect(getCheckInWindowStatus({})).toBe('unscheduled');

    const deadline = '2026-10-24T17:45:00.000Z';
    const farBefore = new Date('2026-10-24T17:00:00.000Z');
    const closingSoon = new Date('2026-10-24T17:35:00.000Z');
    const past = new Date('2026-10-24T17:50:00.000Z');

    expect(
      getCheckInWindowStatus(
        { starts_at: '2026-10-24T18:00:00.000Z', check_in_deadline: deadline },
        farBefore
      )
    ).toBe('open');

    expect(
      getCheckInWindowStatus(
        { starts_at: '2026-10-24T18:00:00.000Z', check_in_deadline: deadline },
        closingSoon
      )
    ).toBe('closing_soon');

    expect(
      getCheckInWindowStatus(
        { starts_at: '2026-10-24T18:00:00.000Z', check_in_deadline: deadline, allow_late_registration: false },
        past
      )
    ).toBe('closed');

    expect(
      getCheckInWindowStatus(
        { starts_at: '2026-10-24T18:00:00.000Z', check_in_deadline: deadline, allow_late_registration: true },
        past
      )
    ).toBe('late_allowed');
  });

  it('formats to and from datetime-local strings preserving local time', () => {
    const d = new Date(2026, 9, 24, 18, 30); // Month is 0-indexed: 9 = October
    const str = toDateTimeLocalString(d);
    expect(str).toBe('2026-10-24T18:30');

    const parsed = fromDateTimeLocalString('2026-10-24T18:30');
    expect(parsed).toBeTruthy();
    expect(new Date(parsed!).getFullYear()).toBe(2026);
  });

  it('determines if tournament is today or past', () => {
    // Unscheduled or invalid dates should return true (immediate tournament)
    expect(isTournamentTodayOrPast(null)).toBe(true);
    expect(isTournamentTodayOrPast(undefined)).toBe(true);
    expect(isTournamentTodayOrPast('')).toBe(true);
    expect(isTournamentTodayOrPast('invalid-date')).toBe(true);

    const now = new Date(2026, 9, 26, 14, 0, 0); // Oct 26, 2026 at 14:00

    // Today at 20:00 -> should be true
    const todayEvening = new Date(2026, 9, 26, 20, 0, 0).toISOString();
    expect(isTournamentTodayOrPast(todayEvening, now)).toBe(true);

    // Yesterday -> should be true
    const yesterday = new Date(2026, 9, 25, 18, 0, 0).toISOString();
    expect(isTournamentTodayOrPast(yesterday, now)).toBe(true);

    // Tomorrow -> should be false
    const tomorrow = new Date(2026, 9, 27, 10, 0, 0).toISOString();
    expect(isTournamentTodayOrPast(tomorrow, now)).toBe(false);

    // Next week -> should be false
    const nextWeek = new Date(2026, 10, 2, 18, 0, 0).toISOString();
    expect(isTournamentTodayOrPast(nextWeek, now)).toBe(false);
  });
});
