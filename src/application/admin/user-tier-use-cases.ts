import type { Result } from '@/lib/result';
import { err } from '@/lib/result';
import type {
  AdminUserTierRecord,
  AdminUserTierRepository,
  SetUserTierInput,
} from './user-tier-ports';

export async function listUserTiersUseCase(
  repo: AdminUserTierRepository
): Promise<Result<AdminUserTierRecord[]>> {
  return repo.listUsersWithTiers();
}

export async function setUserTierUseCase(
  repo: AdminUserTierRepository,
  input: SetUserTierInput
): Promise<Result<true>> {
  if (!input.userId) {
    return err('invalid_input', 'User ID is required');
  }

  const validTiers = ['free', 'starter', 'pro', 'enterprise'];
  if (!validTiers.includes(input.tier)) {
    return err('invalid_input', `Invalid tier: ${input.tier}`);
  }

  if (input.periodEnd) {
    const endTimestamp = new Date(input.periodEnd).getTime();
    if (isNaN(endTimestamp)) {
      return err('invalid_input', 'Invalid period end date format');
    }
  }

  return repo.setUserTier(input);
}
