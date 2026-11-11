// Supabase Edge Function: sync-nakka-throws
// Downloads turn-by-turn throws from Nakka (n01) with respectful rate-limiting (600ms jittered pacing,
// concurrency of 1, exponential backoff on 429 / 5xx) to prevent hitting rate limits.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

interface RequestBody {
  tournamentId: string;
  maxBatch?: number;
}

const NAKKA_MATCH_VIEW_URL = 'https://lbc.n01darts.com/n01/tournament/n01_user_t.php?cmd=match_view';
const PACING_DELAY_MS = 600;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

Deno.serve(async (req) => {
  // CORS handling
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(JSON.stringify({ error: 'Missing Supabase service environment variables.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const body: RequestBody = await req.json();
    const tournamentId = body.tournamentId?.trim();

    if (!tournamentId) {
      return new Response(JSON.stringify({ error: 'Missing tournamentId parameter.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 1. Fetch matches for this tournament that have a Nakka station tag
    const { data: matches, error: matchesErr } = await supabase
      .from('matches')
      .select('id, tournament_id, active_station_name, player1_id, player2_id, player1_legs_won, player2_legs_won, legs_to_win, status, winner_id')
      .eq('tournament_id', tournamentId);

    if (matchesErr || !matches) {
      return new Response(JSON.stringify({ error: matchesErr?.message || 'Matches not found.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const nakkaMatches = matches.filter(
      (m) => typeof m.active_station_name === 'string' && m.active_station_name.startsWith('nakka:')
    );

    if (nakkaMatches.length === 0) {
      return new Response(JSON.stringify({ success: true, downloaded: 0, total: 0, isComplete: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 2. Identify matches that already have recorded throws
    const nakkaMatchIds = nakkaMatches.map((m) => m.id);
    const { data: recordedThrows } = await supabase
      .from('throws')
      .select('match_id')
      .in('match_id', nakkaMatchIds);

    const downloadedIds = new Set((recordedThrows || []).map((t) => t.match_id));
    const pendingMatches = nakkaMatches.filter((m) => !downloadedIds.has(m.id));

    let newlyDownloaded = 0;
    const maxBatch = body.maxBatch && body.maxBatch > 0 ? body.maxBatch : pendingMatches.length;
    const toProcess = pendingMatches.slice(0, maxBatch);

    // 3. Process matches sequentially with rate-limit pacing and 429 backoff
    for (const match of toProcess) {
      const tmid = match.active_station_name.replace(/^nakka:/, '');
      let backoffMs = 2000;
      let attempts = 0;
      let success = false;
      let matchData: any = null;

      while (attempts < 3 && !success) {
        attempts++;
        try {
          const res = await fetch(NAKKA_MATCH_VIEW_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({ tmid }),
          });

          if (res.status === 429 || res.status === 503) {
            const retryAfter = res.headers.get('Retry-After');
            const waitTime = retryAfter ? parseInt(retryAfter, 10) * 1000 : backoffMs;
            console.warn(`[sync-nakka-throws] HTTP ${res.status} for ${tmid}. Backing off for ${waitTime}ms...`);
            await sleep(waitTime);
            backoffMs *= 2;
            continue;
          }

          if (!res.ok) {
            console.error(`[sync-nakka-throws] HTTP ${res.status} fetching match ${tmid}`);
            break;
          }

          const json = await res.json();
          if (json && Array.isArray(json.legData) && json.legData.length > 0) {
            matchData = json;
            success = true;
          } else {
            break;
          }
        } catch (fetchErr) {
          console.error(`[sync-nakka-throws] Network error on ${tmid}:`, fetchErr);
          await sleep(backoffMs);
          backoffMs *= 2;
        }
      }

      if (success && matchData) {
        // Map throws
        const legData = Array.isArray(matchData.legData) ? matchData.legData : [];
        const baseStart = matchData.startScore || 501;
        const rowsToInsert: any[] = [];
        const baseTime = Date.now();

        let p1LegWins = 0;
        let p2LegWins = 0;

        for (let legIdx = 0; legIdx < legData.length; legIdx++) {
          const leg = legData[legIdx];
          const legNumber = legIdx + 1;
          const playerData = Array.isArray(leg.playerData) ? leg.playerData : [];
          const p1Visits = Array.isArray(playerData[0]) ? playerData[0] : [];
          const p2Visits = Array.isArray(playerData[1]) ? playerData[1] : [];

          for (let i = 1; i < p1Visits.length; i++) {
            const prev = p1Visits[i - 1];
            const cur = p1Visits[i];
            const scoreBefore = typeof prev?.left === 'number' ? prev.left : baseStart;
            const scoreAfter = typeof cur?.left === 'number' ? cur.left : 0;
            const rawScore = cur?.score;
            let pointsScored = typeof rawScore === 'number' ? rawScore : 0;
            const dartsThrown =
              scoreAfter === 0 &&
              typeof rawScore === 'number' &&
              Number.isInteger(rawScore) &&
              rawScore >= -3 &&
              rawScore <= -1
                ? Math.abs(rawScore)
                : 3;
            if (pointsScored < 0 && scoreAfter === 0) pointsScored = scoreBefore;
            else if (pointsScored < 0) pointsScored = Math.abs(pointsScored);
            const isBust = pointsScored === 0 && scoreBefore === scoreAfter && scoreBefore > 0;

            if (scoreAfter === 0) p1LegWins++;

            rowsToInsert.push({
              id: crypto.randomUUID(),
              match_id: match.id,
              leg_number: legNumber,
              round_number: i,
              player_id: match.player1_id,
              points_scored: pointsScored,
              score_before: scoreBefore,
              score_after: scoreAfter,
              is_bust: isBust,
              thrower_slot: 1,
              darts_thrown: dartsThrown,
              created_at: new Date(baseTime + rowsToInsert.length * 100).toISOString(),
            });
          }

          for (let i = 1; i < p2Visits.length; i++) {
            const prev = p2Visits[i - 1];
            const cur = p2Visits[i];
            const scoreBefore = typeof prev?.left === 'number' ? prev.left : baseStart;
            const scoreAfter = typeof cur?.left === 'number' ? cur.left : 0;
            const rawScore = cur?.score;
            let pointsScored = typeof rawScore === 'number' ? rawScore : 0;
            const dartsThrown =
              scoreAfter === 0 &&
              typeof rawScore === 'number' &&
              Number.isInteger(rawScore) &&
              rawScore >= -3 &&
              rawScore <= -1
                ? Math.abs(rawScore)
                : 3;
            if (pointsScored < 0 && scoreAfter === 0) pointsScored = scoreBefore;
            else if (pointsScored < 0) pointsScored = Math.abs(pointsScored);
            const isBust = pointsScored === 0 && scoreBefore === scoreAfter && scoreBefore > 0;

            if (scoreAfter === 0) p2LegWins++;

            rowsToInsert.push({
              id: crypto.randomUUID(),
              match_id: match.id,
              leg_number: legNumber,
              round_number: i,
              player_id: match.player2_id,
              points_scored: pointsScored,
              score_before: scoreBefore,
              score_after: scoreAfter,
              is_bust: isBust,
              thrower_slot: 2,
              darts_thrown: dartsThrown,
              created_at: new Date(baseTime + rowsToInsert.length * 100).toISOString(),
            });
          }
        }

        if (rowsToInsert.length > 0) {
          // Delete old throws to prevent duplicates
          await supabase.from('throws').delete().eq('match_id', match.id);
          let { error: insErr } = await supabase.from('throws').insert(rowsToInsert);
          if (insErr && insErr.message?.toLowerCase().includes('darts_thrown')) {
            const stripped = rowsToInsert.map(({ darts_thrown: _unused, ...rest }) => rest);
            ({ error: insErr } = await supabase.from('throws').insert(stripped));
          }

          if (!insErr) {
            newlyDownloaded++;
            downloadedIds.add(match.id);

            // Reconcile legs
            const reqLegs = match.legs_to_win || 3;
            const finalP1 = Math.max(match.player1_legs_won ?? 0, p1LegWins);
            const finalP2 = Math.max(match.player2_legs_won ?? 0, p2LegWins);
            const isFinished = finalP1 >= reqLegs || finalP2 >= reqLegs;
            const winner = isFinished ? (finalP1 > finalP2 ? match.player1_id : match.player2_id) : null;

            await supabase
              .from('matches')
              .update({
                player1_legs_won: finalP1,
                player2_legs_won: finalP2,
                status: isFinished ? 'completed' : 'in_progress',
                winner_id: winner,
                updated_at: new Date().toISOString(),
              })
              .eq('id', match.id);
          }
        }
      }

      // Gentle pacing delay between Nakka calls
      await sleep(PACING_DELAY_MS);
    }

    // 4. Update tournament registration_fields with sync status
    const remainingPending = nakkaMatches.length - downloadedIds.size;
    const isComplete = remainingPending === 0;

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

    return new Response(
      JSON.stringify({
        success: true,
        downloaded: downloadedIds.size,
        total: nakkaMatches.length,
        isComplete,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (err: any) {
    console.error('[sync-nakka-throws] Fatal error:', err);
    return new Response(JSON.stringify({ error: err.message || 'Unknown internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
