import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../src/types/database';

export const LOCAL_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
export const LOCAL_SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
export const LOCAL_SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

export const TEST_ORGANIZER = {
  email: 'organizer@dartify.test',
  password: 'Password123!',
  name: 'Test Organizer',
  nickname: 'Test Organizer',
};

export const TEST_PLAYERS = [
  { email: 'player1@dartify.test', password: 'Password123!', nickname: 'Gracz 1' },
  { email: 'player2@dartify.test', password: 'Password123!', nickname: 'Gracz 2' },
  { email: 'player3@dartify.test', password: 'Password123!', nickname: 'Gracz 3' },
  { email: 'player4@dartify.test', password: 'Password123!', nickname: 'Gracz 4' },
];

export function getAdminClient() {
  return createClient<Database>(LOCAL_SUPABASE_URL, LOCAL_SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Ensures test organizer and players exist and have proper profile roles in the local database.
 */
export async function seedTestUsers() {
  const admin = getAdminClient();

  // 1. Ensure Organizer exists
  const { data: usersData, error: listError } = await admin.auth.admin.listUsers();
  if (listError) {
    throw new Error(`Failed to list users: ${listError.message}`);
  }

  let organizerUser = usersData.users.find((u) => u.email === TEST_ORGANIZER.email);

  if (!organizerUser) {
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: TEST_ORGANIZER.email,
      password: TEST_ORGANIZER.password,
      email_confirm: true,
      user_metadata: {
        full_name: TEST_ORGANIZER.name,
        nickname: TEST_ORGANIZER.nickname,
      },
    });

    if (createError) {
      throw new Error(`Failed to create test organizer: ${createError.message}`);
    }
    organizerUser = created.user;
  } else {
    // Ensure password is reset to known password
    await admin.auth.admin.updateUserById(organizerUser.id, {
      password: TEST_ORGANIZER.password,
      email_confirm: true,
    });
  }

  // Ensure profile exists and is approved organizer
  const { error: profileError } = await admin
    .from('profiles')
    .upsert({
      id: organizerUser.id,
      email: TEST_ORGANIZER.email,
      role: 'organizer',
      organizer_status: 'approved',
      organizer_approved_at: new Date().toISOString(),
      nickname: TEST_ORGANIZER.nickname,
      full_name: TEST_ORGANIZER.name,
    });

  if (profileError) {
    throw new Error(`Failed to update organizer profile: ${profileError.message}`);
  }

  return {
    organizerId: organizerUser.id,
  };
}

/**
 * Resets test tournaments to avoid test pollution between runs.
 */
export async function cleanupTestTournaments(organizerId?: string) {
  const admin = getAdminClient();
  let query = admin.from('tournaments').delete();
  if (organizerId) {
    query = query.eq('organizer_id', organizerId);
  } else {
    query = query.like('name', 'E2E%');
  }
  const { error } = await query;
  if (error) {
    console.warn('Warning cleaning test tournaments:', error.message);
  }
}

/**
 * Creates or resets a player-role test user.
 */
export async function seedTestPlayer(
  email = 'player-user@dartify.test',
  password = 'Password123!',
  nickname = 'Regular Player'
) {
  const admin = getAdminClient();
  const { data: usersData, error: listError } = await admin.auth.admin.listUsers();
  if (listError) throw new Error(`Failed to list users: ${listError.message}`);

  let playerUser = usersData.users.find((u) => u.email === email);
  if (!playerUser) {
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: nickname, nickname },
    });
    if (error) throw new Error(`Failed to create test player: ${error.message}`);
    playerUser = created.user;
  } else {
    await admin.auth.admin.updateUserById(playerUser.id, {
      password,
      email_confirm: true,
    });
  }

  await admin.from('profiles').upsert({
    id: playerUser.id,
    email,
    role: 'player',
    organizer_status: 'none',
    nickname,
    full_name: nickname,
  });

  return { userId: playerUser.id, email, password, nickname };
}

/**
 * Seeds a test league and season for the organizer.
 */
export async function seedTestLeague(
  organizerId: string,
  name = `E2E League ${Date.now()}`,
  seasonName = 'Sezon 1'
) {
  const admin = getAdminClient();
  const slug = `e2e-league-${Date.now()}`;
  const seasonSlug = `s1-${Date.now()}`;

  const { data: league, error: lErr } = await admin
    .from('leagues')
    .insert({
      organizer_id: organizerId,
      name,
      slug,
      format: 'circuit',
      is_private: false,
    })
    .select('id')
    .single();

  if (lErr || !league) throw new Error(`Failed to seed league: ${lErr?.message}`);

  const { data: season, error: sErr } = await admin
    .from('league_seasons')
    .insert({
      league_id: league.id,
      name: seasonName,
      slug: seasonSlug,
      status: 'in_progress',
      total_rounds: 5,
    })
    .select('id')
    .single();

  if (sErr || !season) throw new Error(`Failed to seed season: ${sErr?.message}`);

  return { leagueId: league.id, seasonId: season.id, leagueName: name, seasonName };
}

/**
 * Resets test leagues.
 */
export async function cleanupTestLeagues(organizerId?: string) {
  const admin = getAdminClient();
  let query = admin.from('leagues').delete();
  if (organizerId) {
    query = query.eq('organizer_id', organizerId);
  } else {
    query = query.like('name', 'E2E%');
  }
  await query;
}

/**
 * Gets the public slug for a tournament.
 */
export async function getTournamentSlug(tournamentId: string): Promise<string> {
  const admin = getAdminClient();
  const { data, error } = await admin
    .from('tournaments')
    .select('public_slug')
    .eq('id', tournamentId)
    .single();

  if (error || !data) {
    throw new Error(`Failed to find slug for tournament ${tournamentId}: ${error?.message}`);
  }
  return data.public_slug;
}

/**
 * Gets the first board ID for a tournament.
 */
export async function getTournamentFirstBoardId(tournamentId: string): Promise<string> {
  const admin = getAdminClient();
  const { data, error } = await admin
    .from('boards')
    .select('id')
    .eq('tournament_id', tournamentId)
    .order('board_number', { ascending: true })
    .limit(1)
    .single();

  if (error || !data) {
    throw new Error(`Failed to find board for tournament ${tournamentId}: ${error?.message}`);
  }
  return data.id;
}
