/**
 * Consolidated Domain Types: Dartify Local Hub + Web Client + Cloud Relay Architecture
 * Aligns the existing Supabase Next.js implementation with the offline-first Local Hub specification.
 */

// ---------------------------------------------------------------------------
// 1. Core Entity State Enums
// ---------------------------------------------------------------------------

export type BoardStationStatus = 'IDLE' | 'CALLING' | 'IN_MATCH' | 'DISABLED';

export type MatchState =
  | 'SCHEDULED'
  | 'CALLING'
  | 'IN_PROGRESS'
  | 'FINISHED'
  | 'BYE'
  | 'WALKOVER';

export type BracketStage = 'winners' | 'losers' | 'final';

export type CloudSyncStatus = 'offline' | 'syncing' | 'synced' | 'conflict_error';

// ---------------------------------------------------------------------------
// 2. Domain Entities
// ---------------------------------------------------------------------------

export interface League {
  id: string;
  name: string;
  organizer_id: string;
  season?: string;
  ruleset?: string;
  created_at: string;
}

export interface HubTournamentSettings {
  rest_time_seconds: number; // default: 300s (5 min) cooldown between matches
  calling_timeout_seconds: number; // default: 60s
  enable_auto_allocator: boolean;
  cloud_sync_enabled: boolean;
}

export interface StationBoard {
  id: string;
  tournament_id: string;
  board_number: number;
  board_name?: string;
  pin?: string | null;
  pin_version?: number;
  pin_session_token?: string | null;
  status: BoardStationStatus;
  current_match_id: string | null;
  is_featured?: boolean;
  updated_at?: string;
}

export interface TournamentMatchNode {
  id: string;
  tournament_id: string;
  board_id: string | null;
  round: number;
  match_order: number;
  stage: BracketStage;
  priority: number; // dynamic priority computed by allocator
  player1_id: string | null;
  player2_id: string | null;
  player1_legs_won: number;
  player2_legs_won: number;
  player1_score: number;
  player2_score: number;
  current_leg: number;
  current_turn_player_id: string | null;
  status: MatchState;
  winner_id: string | null;
  loser_id: string | null;
  next_match_winner_id: string | null;
  next_match_winner_slot: 1 | 2 | null;
  next_match_loser_id: string | null;
  next_match_loser_slot: 1 | 2 | null;
  called_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  group_number?: number | null;
  referee_id?: string | null;
}

export interface TournamentLeg {
  id: string;
  match_id: string;
  leg_number: number;
  winner_id: string | null;
  starting_player_id: string;
  checkout_darts?: number;
  checkout_points?: number;
  created_at: string;
}

export interface DartThrow {
  id: string;
  match_id: string;
  leg_number: number;
  round_number: number;
  player_id: string;
  points_scored: number;
  score_before: number;
  score_after: number;
  is_bust: boolean;
  created_at: string;
}

// ---------------------------------------------------------------------------
// 3. Smart Station Allocator (Event Loop Types)
// ---------------------------------------------------------------------------

export interface AllocatorCandidate {
  match: TournamentMatchNode;
  player1RestRemainingSeconds: number;
  player2RestRemainingSeconds: number;
  calculatedPriority: number;
  isEligible: boolean;
  ineligibilityReason?: 'player1_busy' | 'player2_busy' | 'rest_cooldown' | 'unpaired' | 'referee_busy';
}

export interface StationAllocationResult {
  board_id: string;
  board_number: number;
  assigned_match_id: string;
  player1_id: string;
  player2_id: string;
  called_at: string;
}

// ---------------------------------------------------------------------------
// 4. WebSocket Realtime Protocol (<20ms LAN Dispatcher)
// ---------------------------------------------------------------------------

export type HubWebSocketEventType =
  | 'SCORE_UPDATED'
  | 'MATCH_CALLED'
  | 'MATCH_STARTED'
  | 'MATCH_FINISHED'
  | 'BOARD_FREED'
  | 'BRACKET_UPDATED'
  | 'REMOTE_COMMAND'
  | 'HEARTBEAT';

export interface ScoreUpdatedPayload {
  match_id: string;
  board_id: string | null;
  player_id: string;
  turn_score: number;
  player1_score: number;
  player2_score: number;
  player1_legs_won: number;
  player2_legs_won: number;
  current_turn_player_id: string;
  is_bust: boolean;
  is_checkout: boolean;
}

export interface MatchCalledPayload {
  board_id: string;
  board_number: number;
  match_id: string;
  player1: { id: string; nickname: string };
  player2: { id: string; nickname: string };
  called_at: string;
  deadline_at: string;
}

export interface RemoteCommandPayload {
  command:
    | 'COMMAND_SHOW_BRACKET'
    | 'COMMAND_SHOW_SPONSOR'
    | 'COMMAND_SHOW_PODIUM'
    | 'COMMAND_RETURN_TO_LIVE';
  duration_seconds?: number;
}

export interface HubWebSocketMessage<T = unknown> {
  type: HubWebSocketEventType;
  tournament_id: string;
  timestamp: string;
  payload: T;
}

// ---------------------------------------------------------------------------
// 5. Offline Outbox Synchronization (Cloud Relay)
// ---------------------------------------------------------------------------

export interface SyncOutboxEvent {
  id: number;
  event_type: HubWebSocketEventType;
  tournament_id: string;
  payload_json: string;
  created_at: string;
  synced_at: string | null;
  retry_count: number;
}
