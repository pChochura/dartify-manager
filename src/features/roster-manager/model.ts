import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import type { Json } from '@/types/database';

export type Translator = (key: string, values?: Record<string, string | number>) => string;

export interface RosterPlayer {
  id: string;
  nickname: string;
  seed_number?: number | null;
  checked_in?: boolean | null;
  check_in_status?: string | null;
  fee_paid?: boolean | null;
  checked_in_at?: string | null;
  registration_data?: Json | null;
  user_id?: string | null;
  created_at?: string | null;
  deleted_at?: string | null;
  tournament_id?: string;
}

export type { RegistrationFieldDefinition };
