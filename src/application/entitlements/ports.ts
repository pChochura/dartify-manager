import type {
  AccountSubscriptionState,
  PaywallRejection,
} from '@/domain/entitlements/types';

export interface StartTournamentGuardParams {
  tournamentId: string;
  organizerId: string;
  maxMonthlyQuota: number;
  maxConcurrent: number;
  periodStart: Date;
  isReopen?: boolean;
}

export type StartTournamentGuardResult =
  | { ok: true; value: { startsCount: number; activeCount: number } }
  | { ok: false; error: PaywallRejection };

export interface SubscriptionRepository {
  getSubscription(userId: string): Promise<AccountSubscriptionState | null>;
  getCycleStartsCount(organizerId: string, periodStart: Date): Promise<number>;
  getActiveTournamentsCount(organizerId: string, excludeTournamentId?: string): Promise<number>;
  startTournamentWithGuard(
    params: StartTournamentGuardParams
  ): Promise<StartTournamentGuardResult>;
}
