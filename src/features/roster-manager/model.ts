export type Translator = (key: string, values?: Record<string, string | number>) => string;

export interface RosterPlayer {
  id: string;
  nickname: string;
  seed_number?: number | null;
  checked_in?: boolean | null;
  created_at?: string | null;
  tournament_id?: string;
}
