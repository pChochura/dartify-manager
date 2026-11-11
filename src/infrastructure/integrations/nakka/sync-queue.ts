/**
 * Server-side throttled queue and Edge Function trigger for automatic Nakka throw syncing.
 * Respects Nakka rate limits with sequential/pacing delays (600ms) and exponential backoff on 429.
 */

import { NakkaHttpClient } from './client';
import { mapNakkaMatchDetailToTurns } from '@/domain/integrations/nakka/mapper';
import { deriveScoreFromThrows } from '@/domain/integrations/nakka/score-derivation';
import { createClient } from '@/lib/supabase/server';

const PACING_DELAY_MS = 600;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// In-memory set to prevent duplicate concurrent background jobs for the same tournament
const activeTournamentSyncs = new Set<string>();

/**
 * Triggers automatic background synchronization of match throws for a Nakka tournament.
 * First attempts to invoke the Supabase Edge Function `sync-nakka-throws`.
 * If the Edge Function is unavailable or local, executes the throttled queue in the background.
 */
export async function triggerNakkaThrowsSync(tournamentId: string): Promise<void> {
  const cleanId = tournamentId.trim();
  if (!cleanId || activeTournamentSyncs.has(cleanId)) {
    return;
  }

  activeTournamentSyncs.add(cleanId);

  // Run asynchronously without blocking the caller
  (async () => {
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

      // 1. Attempt to invoke Supabase Edge Function
      if (supabaseUrl && serviceKey) {
        try {
          const edgeUrl = `${supabaseUrl}/functions/v1/sync-nakka-throws`;
          const edgeRes = await fetch(edgeUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${serviceKey}`,
            },
            body: JSON.stringify({ tournamentId: cleanId }),
          });

          if (edgeRes.ok) {
            console.log(`[triggerNakkaThrowsSync] Edge function successfully executed for ${cleanId}`);
            return;
          }
        } catch (edgeErr) {
          console.warn('[triggerNakkaThrowsSync] Edge function not reachable, falling back to server runner:', edgeErr);
        }
      }

      // 2. Fallback: run server-side throttled queue
      await runServerThrottledSync(cleanId);
    } catch (err) {
      console.error(`[triggerNakkaThrowsSync] Background sync error for ${cleanId}:`, err);
    } finally {
      activeTournamentSyncs.delete(cleanId);
    }
  })();
}

/**
 * Executes server-side throttled synchronization of pending Nakka matches.
 */
async function runServerThrottledSync(tournamentId: string): Promise<void> {
  const supabase = createClient();
  const client = new NakkaHttpClient();

  const { data: matches } = await supabase
    .from('matches')
    .select('id, active_station_name, player1_id, player2_id, player1_legs_won, player2_legs_won, legs_to_win, status, winner_id')
    .eq('tournament_id', tournamentId);

  if (!matches || matches.length === 0) return;

  const nakkaMatches = matches.filter(
    (m) => typeof m.active_station_name === 'string' && m.active_station_name.startsWith('nakka:')
  );

  if (nakkaMatches.length === 0) return;

  const nakkaMatchIds = nakkaMatches.map((m) => m.id);
  const { data: recordedThrows } = await supabase
    .from('throws')
    .select('match_id')
    .in('match_id', nakkaMatchIds);

  const downloadedIds = new Set((recordedThrows || []).map((t) => t.match_id));
  const pendingMatches = nakkaMatches.filter((m) => !downloadedIds.has(m.id));

  if (pendingMatches.length === 0) {
    return;
  }

  for (const match of pendingMatches) {
    try {
      const tmid = match.active_station_name!.replace(/^nakka:/, '');
      let backoffMs = 2000;
      let attempts = 0;
      let detailRes = null;

      while (attempts < 3) {
        attempts++;
        detailRes = await client.fetchMatchDetail(tmid);
        if (detailRes.ok) break;

        // If rate limited or error, back off
        if (detailRes.error.message.includes('429') || detailRes.error.message.includes('503')) {
          console.warn(`[runServerThrottledSync] Rate limit hit for ${tmid}. Backing off ${backoffMs}ms...`);
          await sleep(backoffMs);
          backoffMs *= 2;
        } else {
          break;
        }
      }

      if (detailRes && detailRes.ok) {
        const mappedRes = mapNakkaMatchDetailToTurns(detailRes.value, {
          matchId: match.id,
          player1Id: match.player1_id || '',
          player2Id: match.player2_id || '',
        });

        if (mappedRes.ok && mappedRes.value.turns.length > 0) {
          const { turns } = mappedRes.value;

          await supabase.from('throws').delete().eq('match_id', match.id);

          const baseTime = Date.now();
          const rowsToInsert = turns.map((t, idx) => ({
            id: crypto.randomUUID(),
            match_id: match.id,
            leg_number: t.legNumber,
            round_number: t.roundNumber,
            player_id: t.playerId,
            points_scored: t.pointsScored,
            score_before: t.scoreBefore,
            score_after: t.scoreAfter,
            is_bust: t.isBust,
            thrower_slot: t.throwerSlot,
            created_at: new Date(baseTime + idx * 100).toISOString(),
          }));

          const { error: insErr } = await supabase.from('throws').insert(rowsToInsert);
          if (!insErr) {
            downloadedIds.add(match.id);

            const derived = deriveScoreFromThrows(turns, {
              player1Id: match.player1_id,
              player2Id: match.player2_id,
              legsToWin: match.legs_to_win || 3,
              knownP1Legs: match.player1_legs_won ?? 0,
              knownP2Legs: match.player2_legs_won ?? 0,
            });

            await supabase
              .from('matches')
              .update({
                player1_legs_won: derived.player1Legs,
                player2_legs_won: derived.player2Legs,
                status: derived.status,
                winner_id: derived.winnerId,
                current_leg: derived.currentLeg,
                updated_at: new Date().toISOString(),
              })
              .eq('id', match.id);
          }
        }
      }
    } catch (e) {
      console.error(`[runServerThrottledSync] Failed match ${match.id}:`, e);
    }

    // Pacing delay between matches
    await sleep(PACING_DELAY_MS);
  }

  // Update sync status in tournament registration_fields
  const isComplete = nakkaMatches.length === downloadedIds.size;
  const { data: tourney } = await supabase
    .from('tournaments')
    .select('registration_fields')
    .eq('id', tournamentId)
    .single();

  const existingReg = (tourney?.registration_fields && typeof tourney.registration_fields === 'object')
    ? (tourney.registration_fields as Record<string, unknown>)
    : {};

  await supabase
    .from('tournaments')
    .update({
      registration_fields: {
        ...existingReg,
        nakka_sync_status: {
          total: nakkaMatches.length,
          downloaded: downloadedIds.size,
          isComplete,
          lastSyncedAt: new Date().toISOString(),
        },
      },
    })
    .eq('id', tournamentId);
}
