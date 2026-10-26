export type CheckInWindowStatus =
  | 'unscheduled'
  | 'open'
  | 'closing_soon'
  | 'closed'
  | 'late_allowed';

export interface SchedulableTournament {
  starts_at?: string | null;
  check_in_deadline?: string | null;
  allow_late_registration?: boolean | null;
  status?: string | null;
}

export function isTournamentScheduled(startsAt?: string | null): boolean {
  if (!startsAt || typeof startsAt !== 'string' || startsAt.trim() === '') return false;
  const d = new Date(startsAt);
  return !isNaN(d.getTime());
}

/**
 * Checks whether the tournament is scheduled for today or has already passed (or is unscheduled).
 * Returns true if tournament has no starts_at date, or starts_at calendar date <= today (in local time).
 */
export function isTournamentTodayOrPast(
  startsAt?: string | null,
  now: Date = new Date()
): boolean {
  if (!startsAt || typeof startsAt !== 'string' || startsAt.trim() === '') return true;
  const d = new Date(startsAt);
  if (isNaN(d.getTime())) return true;

  const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const currentDayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return currentDayStart >= startOfDay;
}

export function isCheckInDeadlinePassed(
  checkInDeadline?: string | null,
  now: Date = new Date()
): boolean {
  if (!checkInDeadline || typeof checkInDeadline !== 'string' || checkInDeadline.trim() === '') {
    return false;
  }
  const d = new Date(checkInDeadline);
  if (isNaN(d.getTime())) return false;
  return now.getTime() >= d.getTime();
}

/**
 * Calculates a check-in deadline by subtracting offsetMinutes from a given start date.
 * Returns ISO string.
 */
export function calculateOffsetDeadline(
  startDate: Date | string,
  offsetMinutes: number
): string | null {
  const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
  if (isNaN(start.getTime())) return null;

  const deadline = new Date(start.getTime() - offsetMinutes * 60 * 1000);
  return deadline.toISOString();
}

/**
 * Derives current check-in window state for a tournament.
 */
export function getCheckInWindowStatus(
  tournament: SchedulableTournament,
  now: Date = new Date()
): CheckInWindowStatus {
  if (!isTournamentScheduled(tournament.starts_at) && !tournament.check_in_deadline) {
    return 'unscheduled';
  }

  if (!tournament.check_in_deadline) {
    return 'open';
  }

  const deadline = new Date(tournament.check_in_deadline);
  if (isNaN(deadline.getTime())) return 'open';

  const diffMs = deadline.getTime() - now.getTime();

  if (diffMs <= 0) {
    return tournament.allow_late_registration ? 'late_allowed' : 'closed';
  }

  // Closing soon if less than 15 minutes remaining
  if (diffMs <= 15 * 60 * 1000) {
    return 'closing_soon';
  }

  return 'open';
}

/**
 * Converts a Date or ISO string into a "YYYY-MM-DDTHH:mm" format suitable for <input type="datetime-local" />
 * using the system's local timezone.
 */
export function toDateTimeLocalString(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return '';

  const pad = (n: number) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Converts a "YYYY-MM-DDTHH:mm" datetime-local value to an ISO 8601 string.
 */
export function fromDateTimeLocalString(localValue: string): string | null {
  if (!localValue || localValue.trim() === '') return null;
  const d = new Date(localValue);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}
