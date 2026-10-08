


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."register_active_session"("p_user_id" "uuid", "p_session_token" "text", "p_device_info" "text" DEFAULT NULL::"text", "p_ip_address" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  -- Deactivate existing sessions for this user
  UPDATE public.user_sessions
  SET is_active = false
  WHERE user_id = p_user_id;

  -- Insert new active session
  INSERT INTO public.user_sessions (user_id, session_token, device_info, ip_address, is_active)
  VALUES (p_user_id, p_session_token, p_device_info, p_ip_address, true);
END;
$$;


ALTER FUNCTION "public"."register_active_session"("p_user_id" "uuid", "p_session_token" "text", "p_device_info" "text", "p_ip_address" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."ads" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organizer_id" "uuid" NOT NULL,
    "tournament_id" "uuid",
    "image_url" "text" NOT NULL,
    "title" "text",
    "duration_seconds" integer DEFAULT 10 NOT NULL,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "ads_duration_seconds_check" CHECK (("duration_seconds" >= 3))
);


ALTER TABLE "public"."ads" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."boards" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tournament_id" "uuid" NOT NULL,
    "board_number" integer NOT NULL,
    "status" "text" DEFAULT 'idle'::"text" NOT NULL,
    "current_match_id" "uuid",
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "pin" character varying(10),
    "pin_version" integer DEFAULT 1 NOT NULL,
    "pin_session_token" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    CONSTRAINT "boards_status_check" CHECK (("status" = ANY (ARRAY['idle'::"text", 'active'::"text", 'available'::"text", 'in_use'::"text", 'disabled'::"text"])))
);

ALTER TABLE ONLY "public"."boards" REPLICA IDENTITY FULL;


ALTER TABLE "public"."boards" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."matches" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tournament_id" "uuid" NOT NULL,
    "round" integer NOT NULL,
    "match_order" integer NOT NULL,
    "player1_id" "uuid",
    "player2_id" "uuid",
    "winner_id" "uuid",
    "next_match_id" "uuid",
    "next_match_slot" integer,
    "board_id" "uuid",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "player1_legs_won" integer DEFAULT 0 NOT NULL,
    "player2_legs_won" integer DEFAULT 0 NOT NULL,
    "current_leg" integer DEFAULT 1 NOT NULL,
    "current_turn_player_id" "uuid",
    "player1_score" integer DEFAULT 501 NOT NULL,
    "player2_score" integer DEFAULT 501 NOT NULL,
    "started_at" timestamp with time zone,
    "ended_at" timestamp with time zone,
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "matches_next_match_slot_check" CHECK (("next_match_slot" = ANY (ARRAY[1, 2]))),
    CONSTRAINT "matches_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'in_progress'::"text", 'completed'::"text", 'walkover'::"text", 'bye'::"text"])))
);

ALTER TABLE ONLY "public"."matches" REPLICA IDENTITY FULL;


ALTER TABLE "public"."matches" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."players" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tournament_id" "uuid" NOT NULL,
    "nickname" "text" NOT NULL,
    "seed_number" integer,
    "checked_in" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);

ALTER TABLE ONLY "public"."players" REPLICA IDENTITY FULL;


ALTER TABLE "public"."players" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "full_name" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."throws" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "match_id" "uuid" NOT NULL,
    "leg_number" integer NOT NULL,
    "player_id" "uuid" NOT NULL,
    "round_number" integer NOT NULL,
    "points_scored" integer NOT NULL,
    "is_bust" boolean DEFAULT false,
    "score_before" integer NOT NULL,
    "score_after" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "throws_points_scored_check" CHECK ((("points_scored" >= 0) AND ("points_scored" <= 180)))
);

ALTER TABLE ONLY "public"."throws" REPLICA IDENTITY FULL;


ALTER TABLE "public"."throws" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tournaments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organizer_id" "uuid" NOT NULL,
    "public_slug" "text" NOT NULL,
    "name" "text" NOT NULL,
    "status" "text" DEFAULT 'open'::"text" NOT NULL,
    "bracket_type" "text" DEFAULT 'single_elimination'::"text" NOT NULL,
    "boards_count" integer DEFAULT 4 NOT NULL,
    "max_players" integer DEFAULT 32 NOT NULL,
    "game_mode" "text" DEFAULT '501'::"text" NOT NULL,
    "legs_to_win" integer DEFAULT 2 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "tournaments_boards_count_check" CHECK (("boards_count" > 0)),
    CONSTRAINT "tournaments_bracket_type_check" CHECK (("bracket_type" = ANY (ARRAY['single_elimination'::"text", 'double_elimination'::"text", 'round_robin'::"text", 'groups'::"text"]))),
    CONSTRAINT "tournaments_game_mode_check" CHECK (("game_mode" = ANY (ARRAY['301'::"text", '501'::"text", '701'::"text", 'cricket'::"text"]))),
    CONSTRAINT "tournaments_legs_to_win_check" CHECK (("legs_to_win" > 0)),
    CONSTRAINT "tournaments_max_players_check" CHECK (("max_players" >= 2)),
    CONSTRAINT "tournaments_status_check" CHECK (("status" = ANY (ARRAY['open'::"text", 'in_progress'::"text", 'completed'::"text", 'cancelled'::"text"])))
);

ALTER TABLE ONLY "public"."tournaments" REPLICA IDENTITY FULL;


ALTER TABLE "public"."tournaments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_sessions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "session_token" "text" NOT NULL,
    "device_info" "text",
    "ip_address" "text",
    "is_active" boolean DEFAULT true,
    "last_active_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_sessions" OWNER TO "postgres";


ALTER TABLE ONLY "public"."ads"
    ADD CONSTRAINT "ads_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."boards"
    ADD CONSTRAINT "boards_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."matches"
    ADD CONSTRAINT "matches_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."players"
    ADD CONSTRAINT "players_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."throws"
    ADD CONSTRAINT "throws_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tournaments"
    ADD CONSTRAINT "tournaments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tournaments"
    ADD CONSTRAINT "tournaments_public_slug_key" UNIQUE ("public_slug");



ALTER TABLE ONLY "public"."boards"
    ADD CONSTRAINT "unique_board_per_tournament" UNIQUE ("tournament_id", "board_number");



ALTER TABLE ONLY "public"."players"
    ADD CONSTRAINT "unique_nickname_per_tournament" UNIQUE ("tournament_id", "nickname");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_session_token_key" UNIQUE ("session_token");



ALTER TABLE ONLY "public"."ads"
    ADD CONSTRAINT "ads_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ads"
    ADD CONSTRAINT "ads_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boards"
    ADD CONSTRAINT "boards_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."matches"
    ADD CONSTRAINT "matches_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."matches"
    ADD CONSTRAINT "matches_current_turn_player_id_fkey" FOREIGN KEY ("current_turn_player_id") REFERENCES "public"."players"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."matches"
    ADD CONSTRAINT "matches_next_match_id_fkey" FOREIGN KEY ("next_match_id") REFERENCES "public"."matches"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."matches"
    ADD CONSTRAINT "matches_player1_id_fkey" FOREIGN KEY ("player1_id") REFERENCES "public"."players"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."matches"
    ADD CONSTRAINT "matches_player2_id_fkey" FOREIGN KEY ("player2_id") REFERENCES "public"."players"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."matches"
    ADD CONSTRAINT "matches_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."matches"
    ADD CONSTRAINT "matches_winner_id_fkey" FOREIGN KEY ("winner_id") REFERENCES "public"."players"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."players"
    ADD CONSTRAINT "players_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."throws"
    ADD CONSTRAINT "throws_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."throws"
    ADD CONSTRAINT "throws_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tournaments"
    ADD CONSTRAINT "tournaments_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Allow deleting throws for undo" ON "public"."throws" FOR DELETE USING (true);



CREATE POLICY "Allow inserting throws" ON "public"."throws" FOR INSERT WITH CHECK (true);



CREATE POLICY "Allow public status update tournaments" ON "public"."tournaments" FOR UPDATE USING (true) WITH CHECK (true);



CREATE POLICY "Allow updating boards" ON "public"."boards" FOR UPDATE USING (true) WITH CHECK (true);



CREATE POLICY "Allow updating matches" ON "public"."matches" FOR UPDATE USING (true);



CREATE POLICY "Organizers create tournaments" ON "public"."tournaments" FOR INSERT WITH CHECK (("auth"."uid"() = "organizer_id"));



CREATE POLICY "Organizers delete own tournaments" ON "public"."tournaments" FOR DELETE USING (("auth"."uid"() = "organizer_id"));



CREATE POLICY "Organizers manage ads" ON "public"."ads" USING (("auth"."uid"() = "organizer_id"));



CREATE POLICY "Organizers manage boards" ON "public"."boards" USING ((EXISTS ( SELECT 1
   FROM "public"."tournaments"
  WHERE (("tournaments"."id" = "boards"."tournament_id") AND ("tournaments"."organizer_id" = "auth"."uid"())))));



CREATE POLICY "Organizers manage matches" ON "public"."matches" USING ((EXISTS ( SELECT 1
   FROM "public"."tournaments"
  WHERE (("tournaments"."id" = "matches"."tournament_id") AND ("tournaments"."organizer_id" = "auth"."uid"())))));



CREATE POLICY "Organizers manage players" ON "public"."players" USING ((EXISTS ( SELECT 1
   FROM "public"."tournaments"
  WHERE (("tournaments"."id" = "players"."tournament_id") AND ("tournaments"."organizer_id" = "auth"."uid"())))));



CREATE POLICY "Organizers update own tournaments" ON "public"."tournaments" FOR UPDATE USING (("auth"."uid"() = "organizer_id"));



CREATE POLICY "Public join open tournaments" ON "public"."players" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."tournaments"
  WHERE (("tournaments"."id" = "players"."tournament_id") AND ("tournaments"."status" = 'open'::"text")))));



CREATE POLICY "Public leave open tournaments" ON "public"."players" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."tournaments"
  WHERE (("tournaments"."id" = "players"."tournament_id") AND ("tournaments"."status" = 'open'::"text")))));



CREATE POLICY "Public read ads" ON "public"."ads" FOR SELECT USING (("is_active" = true));



CREATE POLICY "Public read boards" ON "public"."boards" FOR SELECT USING (true);



CREATE POLICY "Public read matches" ON "public"."matches" FOR SELECT USING (true);



CREATE POLICY "Public read players" ON "public"."players" FOR SELECT USING (true);



CREATE POLICY "Public read throws" ON "public"."throws" FOR SELECT USING (true);



CREATE POLICY "Public read tournaments" ON "public"."tournaments" FOR SELECT USING (true);



CREATE POLICY "Users can update own profile" ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can view own profile" ON "public"."profiles" FOR SELECT USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can view own sessions" ON "public"."user_sessions" FOR SELECT USING (("auth"."uid"() = "user_id"));



ALTER TABLE "public"."ads" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."boards" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."matches" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."players" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."throws" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."tournaments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_sessions" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."register_active_session"("p_user_id" "uuid", "p_session_token" "text", "p_device_info" "text", "p_ip_address" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."register_active_session"("p_user_id" "uuid", "p_session_token" "text", "p_device_info" "text", "p_ip_address" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."register_active_session"("p_user_id" "uuid", "p_session_token" "text", "p_device_info" "text", "p_ip_address" "text") TO "service_role";



GRANT ALL ON TABLE "public"."ads" TO "anon";
GRANT ALL ON TABLE "public"."ads" TO "authenticated";
GRANT ALL ON TABLE "public"."ads" TO "service_role";



GRANT ALL ON TABLE "public"."boards" TO "anon";
GRANT ALL ON TABLE "public"."boards" TO "authenticated";
GRANT ALL ON TABLE "public"."boards" TO "service_role";



GRANT ALL ON TABLE "public"."matches" TO "anon";
GRANT ALL ON TABLE "public"."matches" TO "authenticated";
GRANT ALL ON TABLE "public"."matches" TO "service_role";



GRANT ALL ON TABLE "public"."players" TO "anon";
GRANT ALL ON TABLE "public"."players" TO "authenticated";
GRANT ALL ON TABLE "public"."players" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."throws" TO "anon";
GRANT ALL ON TABLE "public"."throws" TO "authenticated";
GRANT ALL ON TABLE "public"."throws" TO "service_role";



GRANT ALL ON TABLE "public"."tournaments" TO "anon";
GRANT ALL ON TABLE "public"."tournaments" TO "authenticated";
GRANT ALL ON TABLE "public"."tournaments" TO "service_role";



GRANT ALL ON TABLE "public"."user_sessions" TO "anon";
GRANT ALL ON TABLE "public"."user_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."user_sessions" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";







