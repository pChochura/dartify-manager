export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      account_subscriptions: {
        Row: {
          created_at: string
          current_period_end: string | null
          custom_overrides: Json | null
          cycle_anchor_day: number
          status: 'active' | 'past_due' | 'canceled' | 'trialing'
          subscribed_at: string
          tier: 'free' | 'starter' | 'pro' | 'enterprise'
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_period_end?: string | null
          custom_overrides?: Json | null
          cycle_anchor_day?: number
          status?: 'active' | 'past_due' | 'canceled' | 'trialing'
          subscribed_at?: string
          tier?: 'free' | 'starter' | 'pro' | 'enterprise'
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          custom_overrides?: Json | null
          cycle_anchor_day?: number
          status?: 'active' | 'past_due' | 'canceled' | 'trialing'
          subscribed_at?: string
          tier?: 'free' | 'starter' | 'pro' | 'enterprise'
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tournament_start_events: {
        Row: {
          id: string
          is_reopen_start: boolean
          organizer_id: string
          started_at: string
          tournament_id: string
        }
        Insert: {
          id?: string
          is_reopen_start?: boolean
          organizer_id: string
          started_at?: string
          tournament_id: string
        }
        Update: {
          id?: string
          is_reopen_start?: boolean
          organizer_id?: string
          started_at?: string
          tournament_id?: string
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          created_at: string
          description: string | null
          enabled: boolean
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          id: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      ads: {
        Row: {
          created_at: string | null
          duration_seconds: number
          id: string
          image_url: string
          is_active: boolean | null
          organizer_id: string
          title: string | null
          tournament_id: string | null
        }
        Insert: {
          created_at?: string | null
          duration_seconds?: number
          id?: string
          image_url: string
          is_active?: boolean | null
          organizer_id: string
          title?: string | null
          tournament_id?: string | null
        }
        Update: {
          created_at?: string | null
          duration_seconds?: number
          id?: string
          image_url?: string
          is_active?: boolean | null
          organizer_id?: string
          title?: string | null
          tournament_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ads_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      boards: {
        Row: {
          board_number: number
          current_match_id: string | null
          id: string
          pin: string | null
          pin_session_token: string | null
          pin_version: number
          status: string
          tournament_id: string
          updated_at: string | null
          active_device_token?: string | null
          active_device_name?: string | null
          device_assigned_at?: string | null
        }
        Insert: {
          board_number: number
          current_match_id?: string | null
          id?: string
          pin?: string | null
          pin_session_token?: string | null
          pin_version?: number
          status?: string
          tournament_id: string
          updated_at?: string | null
          active_device_token?: string | null
          active_device_name?: string | null
          device_assigned_at?: string | null
        }
        Update: {
          board_number?: number
          current_match_id?: string | null
          id?: string
          pin?: string | null
          pin_session_token?: string | null
          pin_version?: number
          status?: string
          tournament_id?: string
          updated_at?: string | null
          active_device_token?: string | null
          active_device_name?: string | null
          device_assigned_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boards_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      clubs: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          description: string | null
          id: string
          logo_url: string | null
          name: string
          owner_id: string
          requires_approval: boolean
          slug: string
          updated_at: string
          website: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          description?: string | null
          id?: string
          logo_url?: string | null
          name: string
          owner_id: string
          requires_approval?: boolean
          slug: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          description?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          requires_approval?: boolean
          slug?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clubs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      club_memberships: {
        Row: {
          club_id: string
          decided_at: string | null
          decided_by: string | null
          id: string
          requested_at: string
          status: string
          user_id: string
        }
        Insert: {
          club_id: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          requested_at?: string
          status?: string
          user_id: string
        }
        Update: {
          club_id?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          requested_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_memberships_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      leagues: {
        Row: {
          allow_guests: boolean
          club_id: string | null
          created_at: string
          description: string | null
          format: string
          id: string
          is_private: boolean
          logo_url: string | null
          name: string
          organizer_id: string
          requires_approval: boolean
          slug: string
          updated_at: string
          deleted_at: string | null
        }
        Insert: {
          allow_guests?: boolean
          club_id?: string | null
          created_at?: string
          description?: string | null
          format?: string
          id?: string
          is_private?: boolean
          logo_url?: string | null
          name: string
          organizer_id: string
          requires_approval?: boolean
          slug: string
          updated_at?: string
          deleted_at?: string | null
        }
        Update: {
          allow_guests?: boolean
          club_id?: string | null
          created_at?: string
          description?: string | null
          format?: string
          id?: string
          is_private?: boolean
          logo_url?: string | null
          name?: string
          organizer_id?: string
          requires_approval?: boolean
          slug?: string
          updated_at?: string
          deleted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leagues_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leagues_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      league_seasons: {
        Row: {
          best_n_rounds: number | null
          cadence_day_of_week: number | null
          cadence_time: string | null
          created_at: string
          ends_at: string | null
          id: string
          league_id: string
          name: string
          points_scheme: Json
          proposed_rounds: Json
          qualification_cutoff: number | null
          schedule_cadence: string
          slug: string
          starts_at: string | null
          status: string
          total_rounds: number
          updated_at: string
        }
        Insert: {
          best_n_rounds?: number | null
          cadence_day_of_week?: number | null
          cadence_time?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          league_id: string
          name: string
          points_scheme?: Json
          proposed_rounds?: Json
          qualification_cutoff?: number | null
          schedule_cadence?: string
          slug: string
          starts_at?: string | null
          status?: string
          total_rounds?: number
          updated_at?: string
        }
        Update: {
          best_n_rounds?: number | null
          cadence_day_of_week?: number | null
          cadence_time?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          league_id?: string
          name?: string
          points_scheme?: Json
          proposed_rounds?: Json
          qualification_cutoff?: number | null
          schedule_cadence?: string
          slug?: string
          starts_at?: string | null
          status?: string
          total_rounds?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_seasons_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_participants: {
        Row: {
          avatar_url: string | null
          club_id: string | null
          created_at: string
          display_name: string
          id: string
          season_id: string
          user_id: string | null
        }
        Insert: {
          avatar_url?: string | null
          club_id?: string | null
          created_at?: string
          display_name: string
          id?: string
          season_id: string
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          club_id?: string | null
          created_at?: string
          display_name?: string
          id?: string
          season_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "league_participants_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_participants_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "league_seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          board_id: string | null
          current_leg: number
          current_turn_player_id: string | null
          ended_at: string | null
          game_mode: string | null
          group_number: number | null
          id: string
          legs_to_win: number | null
          match_order: number
          next_match_id: string | null
          next_match_slot: number | null
          next_loser_match_id: string | null
          next_loser_match_slot: number | null
          phase_index: number
          player1_id: string | null
          player1_legs_won: number
          player1_score: number
          player2_id: string | null
          player2_legs_won: number
          player2_score: number
          referee_id: string | null
          round: number
          started_at: string | null
          starter_player_id: string | null
          status: string
          tournament_id: string
          updated_at: string | null
          winner_id: string | null
          max_turns_per_leg: number | null
          current_thrower_slot?: number | null
          player1_average?: number | null
          player2_average?: number | null
          station_session_id?: string | null
          station_version?: number
          station_lease_epoch?: number
          active_station_name?: string | null
          lease_updated_at?: string | null
          is_tiebreaker?: boolean | null
          tiebreaker_forms?: string[] | null
          selected_tiebreaker_form?: string | null
        }
        Insert: {
          board_id?: string | null
          current_leg?: number
          current_turn_player_id?: string | null
          ended_at?: string | null
          game_mode?: string | null
          group_number?: number | null
          id?: string
          legs_to_win?: number | null
          match_order: number
          next_match_id?: string | null
          next_match_slot?: number | null
          next_loser_match_id?: string | null
          next_loser_match_slot?: number | null
          phase_index?: number
          player1_id?: string | null
          player1_legs_won?: number
          player1_score?: number
          player2_id?: string | null
          player2_legs_won?: number
          player2_score?: number
          referee_id?: string | null
          round: number
          started_at?: string | null
          starter_player_id?: string | null
          status?: string
          tournament_id: string
          updated_at?: string | null
          winner_id?: string | null
          max_turns_per_leg?: number | null
          current_thrower_slot?: number
          player1_average?: number | null
          player2_average?: number | null
          station_session_id?: string | null
          station_version?: number
          station_lease_epoch?: number
          active_station_name?: string | null
          lease_updated_at?: string | null
          is_tiebreaker?: boolean | null
          tiebreaker_forms?: string[] | null
          selected_tiebreaker_form?: string | null
        }
        Update: {
          board_id?: string | null
          current_leg?: number
          current_turn_player_id?: string | null
          ended_at?: string | null
          game_mode?: string | null
          group_number?: number | null
          id?: string
          legs_to_win?: number | null
          match_order?: number
          next_match_id?: string | null
          next_match_slot?: number | null
          next_loser_match_id?: string | null
          next_loser_match_slot?: number | null
          phase_index?: number
          player1_id?: string | null
          player1_legs_won?: number
          player1_score?: number
          player2_id?: string | null
          player2_legs_won?: number
          player2_score?: number
          referee_id?: string | null
          round?: number
          started_at?: string | null
          starter_player_id?: string | null
          status?: string
          tournament_id?: string
          updated_at?: string | null
          winner_id?: string | null
          max_turns_per_leg?: number | null
          current_thrower_slot?: number | null
          player1_average?: number | null
          player2_average?: number | null
          station_session_id?: string | null
          station_version?: number
          station_lease_epoch?: number
          active_station_name?: string | null
          lease_updated_at?: string | null
          is_tiebreaker?: boolean | null
          tiebreaker_forms?: string[] | null
          selected_tiebreaker_form?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_current_turn_player_id_fkey"
            columns: ["current_turn_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_next_match_id_fkey"
            columns: ["next_match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_next_loser_match_id_fkey"
            columns: ["next_loser_match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_player1_id_fkey"
            columns: ["player1_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_player2_id_fkey"
            columns: ["player2_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_winner_id_fkey"
            columns: ["winner_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          check_in_status: string
          checked_in: boolean | null
          checked_in_at: string | null
          created_at: string | null
          deleted_at: string | null
          fee_paid: boolean
          id: string
          nickname: string
          registration_data: Json
          seed_number: number | null
          tournament_id: string
          user_id: string | null
          team_name?: string | null
          team_player1_name?: string | null
          team_player2_name?: string | null
          team_player1_user_id?: string | null
          team_player2_user_id?: string | null
          is_unpaired?: boolean
        }
        Insert: {
          check_in_status?: string
          checked_in?: boolean | null
          checked_in_at?: string | null
          created_at?: string | null
          deleted_at?: string | null
          fee_paid?: boolean
          id?: string
          nickname: string
          registration_data?: Json
          seed_number?: number | null
          tournament_id: string
          user_id?: string | null
          team_name?: string | null
          team_player1_name?: string | null
          team_player2_name?: string | null
          team_player1_user_id?: string | null
          team_player2_user_id?: string | null
          is_unpaired?: boolean
        }
        Update: {
          check_in_status?: string
          checked_in?: boolean | null
          checked_in_at?: string | null
          created_at?: string | null
          deleted_at?: string | null
          fee_paid?: boolean
          id?: string
          nickname?: string
          registration_data?: Json
          seed_number?: number | null
          tournament_id?: string
          user_id?: string | null
          team_name?: string | null
          team_player1_name?: string | null
          team_player2_name?: string | null
          team_player1_user_id?: string | null
          team_player2_user_id?: string | null
          is_unpaired?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "players_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      organizer_applications: {
        Row: {
          city: string | null
          created_at: string
          id: string
          notes: string | null
          phone: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
          venue_name: string
        }
        Insert: {
          city?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          phone?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
          venue_name: string
        }
        Update: {
          city?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          phone?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
          venue_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizer_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizer_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          avatar_url: string | null
          club: string | null
          created_at: string | null
          email: string
          full_name: string | null
          id: string
          nakka_player_id: string | null
          nakka_stats: Json | null
          nickname: string | null
          organizer_approved_at: string | null
          organizer_rejection_reason: string | null
          organizer_requested_at: string | null
          organizer_status: string
          phone: string | null
          role: string
          updated_at: string | null
          venue_description: string | null
          venue_image_url: string | null
          venue_name: string | null
          website: string | null
        }
        Insert: {
          address?: string | null
          avatar_url?: string | null
          club?: string | null
          created_at?: string | null
          email: string
          full_name?: string | null
          id: string
          nakka_player_id?: string | null
          nakka_stats?: Json | null
          nickname?: string | null
          organizer_approved_at?: string | null
          organizer_rejection_reason?: string | null
          organizer_requested_at?: string | null
          organizer_status?: string
          phone?: string | null
          role?: string
          updated_at?: string | null
          venue_description?: string | null
          venue_image_url?: string | null
          venue_name?: string | null
          website?: string | null
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          club?: string | null
          created_at?: string | null
          email?: string
          full_name?: string | null
          id?: string
          nakka_player_id?: string | null
          nakka_stats?: Json | null
          nickname?: string | null
          organizer_approved_at?: string | null
          organizer_rejection_reason?: string | null
          organizer_requested_at?: string | null
          organizer_status?: string
          phone?: string | null
          role?: string
          updated_at?: string | null
          venue_description?: string | null
          venue_image_url?: string | null
          venue_name?: string | null
          website?: string | null
        }
        Relationships: []
      }
      throws: {
        Row: {
          created_at: string | null
          darts_at_double?: number | null
          darts_thrown?: number | null
          id: string
          is_bust: boolean | null
          leg_number: number
          match_id: string
          player_id: string
          points_scored: number
          round_number: number
          score_after: number
          score_before: number
          thrower_slot: number | null
        }
        Insert: {
          created_at?: string | null
          darts_at_double?: number | null
          darts_thrown?: number | null
          id?: string
          is_bust?: boolean | null
          leg_number: number
          match_id: string
          player_id: string
          points_scored: number
          round_number: number
          score_after: number
          score_before: number
          thrower_slot?: number | null
        }
        Update: {
          created_at?: string | null
          darts_at_double?: number | null
          darts_thrown?: number | null
          id?: string
          is_bust?: boolean | null
          leg_number?: number
          match_id?: string
          player_id?: string
          points_scored?: number
          round_number?: number
          score_after?: number
          score_before?: number
          thrower_slot?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "throws_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "throws_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      tournaments: {
        Row: {
          auto_assign_boards: boolean
          board_dispatch_mode: string
          board_group_assignments: Json
          boards_count: number
          bracket_type: string
          created_at: string | null
          deleted_at: string | null
          game_mode: string
          has_group_referees: boolean
          id: string
          is_private: boolean
          legs_to_win: number
          max_players: number
          name: string
          organizer_id: string | null
          password: string | null
          phases: Json
          public_slug: string
          registration_fields: Json
          status: string
          updated_at: string | null
          parent_tournament_id: string | null
          division_name: string | null
          is_consolation: boolean
          consolation_source_id: string | null
          assigned_boards: number[] | null
          starts_at: string | null
          check_in_deadline: string | null
          allow_late_registration: boolean
          require_password_for_registration: boolean
          requires_fee: boolean
          entry_fee_amount: string | null
          max_turns_per_leg: number | null
          who_starts_resolver: boolean
          ask_darts_at_double?: boolean
          league_season_id: string | null
          club_id?: string | null
          round_number: number | null
          team_format?: string
          doubles_registration_mode?: string
          doubles_rotation_mode?: string
          cloned_from_id?: string | null
          is_draft?: boolean
        }
        Insert: {
          auto_assign_boards?: boolean
          board_dispatch_mode?: string
          board_group_assignments?: Json
          boards_count?: number
          bracket_type?: string
          created_at?: string | null
          deleted_at?: string | null
          game_mode?: string
          has_group_referees?: boolean
          id?: string
          is_private?: boolean
          legs_to_win?: number
          max_players?: number
          name: string
          organizer_id?: string | null
          password?: string | null
          phases?: Json
          public_slug: string
          registration_fields?: Json
          status?: string
          updated_at?: string | null
          parent_tournament_id?: string | null
          division_name?: string | null
          is_consolation?: boolean
          consolation_source_id?: string | null
          assigned_boards?: number[] | null
          starts_at?: string | null
          check_in_deadline?: string | null
          allow_late_registration?: boolean
          require_password_for_registration?: boolean
          requires_fee?: boolean
          entry_fee_amount?: string | null
          max_turns_per_leg?: number | null
          who_starts_resolver?: boolean
          ask_darts_at_double?: boolean
          league_season_id?: string | null
          club_id?: string | null
          round_number?: number | null
          team_format?: string
          doubles_registration_mode?: string
          doubles_rotation_mode?: string
          cloned_from_id?: string | null
          is_draft?: boolean
        }
        Update: {
          auto_assign_boards?: boolean
          board_dispatch_mode?: string
          board_group_assignments?: Json
          boards_count?: number
          bracket_type?: string
          created_at?: string | null
          deleted_at?: string | null
          game_mode?: string
          has_group_referees?: boolean
          id?: string
          is_private?: boolean
          legs_to_win?: number
          max_players?: number
          name?: string
          organizer_id?: string
          password?: string | null
          phases?: Json
          public_slug?: string
          registration_fields?: Json
          status?: string
          updated_at?: string | null
          parent_tournament_id?: string | null
          division_name?: string | null
          is_consolation?: boolean
          consolation_source_id?: string | null
          assigned_boards?: number[] | null
          starts_at?: string | null
          check_in_deadline?: string | null
          allow_late_registration?: boolean
          require_password_for_registration?: boolean
          requires_fee?: boolean
          entry_fee_amount?: string | null
          max_turns_per_leg?: number | null
          who_starts_resolver?: boolean
          ask_darts_at_double?: boolean
          league_season_id?: string | null
          club_id?: string | null
          round_number?: number | null
          team_format?: string
          doubles_registration_mode?: string
          doubles_rotation_mode?: string
          cloned_from_id?: string | null
          is_draft?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tournaments_parent_tournament_id_fkey"
            columns: ["parent_tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournaments_consolation_source_id_fkey"
            columns: ["consolation_source_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sessions: {
        Row: {
          browser_name: string | null
          created_at: string | null
          device_info: string | null
          device_type: string | null
          id: string
          ip_address: string | null
          is_active: boolean | null
          last_active_at: string | null
          os_name: string | null
          revoked_at: string | null
          revoked_by: string | null
          session_token: string
          user_id: string
        }
        Insert: {
          browser_name?: string | null
          created_at?: string | null
          device_info?: string | null
          device_type?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          last_active_at?: string | null
          os_name?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          session_token: string
          user_id: string
        }
        Update: {
          browser_name?: string | null
          created_at?: string | null
          device_info?: string | null
          device_type?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          last_active_at?: string | null
          os_name?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          session_token?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      start_tournament_with_quota_guard: {
        Args: {
          p_tournament_id: string
          p_organizer_id: string
          p_max_monthly_quota: number
          p_max_concurrent: number
          p_period_start: string
          p_is_reopen?: boolean
        }
        Returns: Json
      }
      submit_organizer_application: {
        Args: {
          p_venue_name: string
          p_city?: string
          p_phone?: string
          p_notes?: string
        }
        Returns: Json
      }
      admin_review_organizer_application: {
        Args: {
          p_application_id: string
          p_decision: string
          p_reason?: string
        }
        Returns: Json
      }
      register_active_session: {
        Args: {
          p_browser_name?: string
          p_device_info?: string
          p_device_type?: string
          p_ip_address?: string
          p_os_name?: string
          p_session_token: string
          p_user_id: string
        }
        Returns: undefined
      }
      touch_session_activity: {
        Args: {
          p_ip_address?: string
          p_session_token: string
          p_user_id: string
        }
        Returns: undefined
      }
      revoke_user_session: {
        Args: {
          p_session_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      revoke_all_other_sessions: {
        Args: {
          p_current_session_token: string
          p_user_id: string
        }
        Returns: number
      }
      request_club_membership: {
        Args: {
          p_club_id: string
        }
        Returns: Database['public']['Tables']['club_memberships']['Row']
      }
      decide_club_membership: {
        Args: {
          p_membership_id: string
          p_approve: boolean
        }
        Returns: Database['public']['Tables']['club_memberships']['Row']
      }
      leave_club: {
        Args: {
          p_club_id: string
        }
        Returns: boolean
      }
      remove_club_member: {
        Args: {
          p_membership_id: string
        }
        Returns: boolean
      }
      get_active_tournaments_by_ip: {
        Args: {
          p_client_ip: string
        }
        Returns: {
          id: string
          name: string
          public_slug: string
          organizer_id: string
          venue_name: string | null
          status: string
          boards_count: number
          assigned_boards: number[] | null
          is_private: boolean
          has_password: boolean
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
