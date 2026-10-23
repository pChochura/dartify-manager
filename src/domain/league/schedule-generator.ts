// Pure domain helper to generate proposed round schedules based on cadence and dates.
// Zero UI or external library dependencies.

import type { ProposedRound, ScheduleCadence } from './types';

export interface ScheduleGeneratorOptions {
  startDate: string; // YYYY-MM-DD or ISO
  totalRounds: number;
  cadence: ScheduleCadence;
  time?: string | null; // HH:mm, default "19:00"
}

export function generateProposedSchedule(
  options: ScheduleGeneratorOptions
): ProposedRound[] {
  const { startDate, totalRounds, cadence, time = '19:00' } = options;
  if (totalRounds <= 0) return [];

  const start = new Date(startDate);
  if (isNaN(start.getTime())) {
    return Array.from({ length: totalRounds }, (_, i) => ({
      roundNumber: i + 1,
      name: `Round ${i + 1}`,
      date: null,
    }));
  }

  const daysStep = cadence === 'biweekly' ? 14 : 7;
  const timeParts = (time || '19:00').split(':');
  const hours = parseInt(timeParts[0] || '19', 10);
  const minutes = parseInt(timeParts[1] || '00', 10);

  const rounds: ProposedRound[] = [];
  for (let i = 0; i < totalRounds; i++) {
    const roundDate = new Date(start);
    if (cadence !== 'custom') {
      roundDate.setDate(start.getDate() + i * daysStep);
    }
    roundDate.setHours(hours, minutes, 0, 0);

    const year = roundDate.getFullYear();
    const month = String(roundDate.getMonth() + 1).padStart(2, '0');
    const day = String(roundDate.getDate()).padStart(2, '0');
    const formattedDate = `${year}-${month}-${day}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

    rounds.push({
      roundNumber: i + 1,
      name: `Round ${i + 1}`,
      date: cadence === 'custom' && i > 0 ? null : formattedDate,
    });
  }

  return rounds;
}
