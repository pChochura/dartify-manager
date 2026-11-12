import type { BillingCyclePeriod } from './types';

/**
 * Calculates current period start and end for an account anchored on their subscription day.
 * Correctly accounts for variable month lengths (28, 29, 30, 31 days) and year transitions.
 *
 * @param cycleAnchorDay Day of the month the user subscribed (1 - 31).
 * @param now Current timestamp (defaults to current system time).
 */
export function getBillingCyclePeriod(
  cycleAnchorDay: number,
  now: Date = new Date()
): BillingCyclePeriod {
  const safeAnchor = Math.max(1, Math.min(31, Math.floor(cycleAnchorDay) || 1));
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth(); // 0 to 11

  // Days in current month
  const daysInCurrentMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0)).getUTCDate();
  const clampedDayThisMonth = Math.min(safeAnchor, daysInCurrentMonth);
  const thisMonthAnchor = new Date(Date.UTC(currentYear, currentMonth, clampedDayThisMonth, 0, 0, 0, 0));

  let periodStart: Date;
  let periodEnd: Date;

  if (now.getTime() >= thisMonthAnchor.getTime()) {
    // Current period started this month; ends next month
    periodStart = thisMonthAnchor;
    const nextMonthYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const daysInNextMonth = new Date(Date.UTC(nextMonthYear, nextMonth + 1, 0)).getUTCDate();
    const clampedDayNextMonth = Math.min(safeAnchor, daysInNextMonth);
    periodEnd = new Date(Date.UTC(nextMonthYear, nextMonth, clampedDayNextMonth, 0, 0, 0, 0));
  } else {
    // Current period started last month; ends this month on thisMonthAnchor
    const prevMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const daysInPrevMonth = new Date(Date.UTC(prevMonthYear, prevMonth + 1, 0)).getUTCDate();
    const clampedDayPrevMonth = Math.min(safeAnchor, daysInPrevMonth);
    periodStart = new Date(Date.UTC(prevMonthYear, prevMonth, clampedDayPrevMonth, 0, 0, 0, 0));
    periodEnd = thisMonthAnchor;
  }

  return {
    cycleAnchorDay: safeAnchor,
    periodStart,
    periodEnd,
  };
}
