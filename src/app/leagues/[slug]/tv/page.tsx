import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import {
  createSupabaseLeagueRepository,
  createSupabaseLeagueSeasonRepository,
} from '@/infrastructure/supabase/league-repositories';
import { getSeasonDetailViewUseCase } from '@/application/league/league-use-cases';
import { DartifyLogo } from '@/components/DartifyLogo';
import { Shield, Trophy } from '@/components/icons';
import type { Metadata } from 'next';

interface Props {
  params: {
    slug: string;
  };
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `TV Leaderboard - Dartify`,
  };
}

export default async function LeagueTvPage({ params }: Props) {
  const t = await getTranslations('Leagues');
  const supabase = createClient();
  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);

  const league = await leagueRepo.getBySlug(params.slug);
  if (!league) {
    notFound();
  }

  const seasons = await seasonRepo.listByLeague(league.id);
  const activeSeason = seasons.find((s) => s.status === 'in_progress') || seasons[0];

  if (!activeSeason) {
    notFound();
  }

  const detailRes = await getSeasonDetailViewUseCase(leagueRepo, seasonRepo, activeSeason.id);
  if (!detailRes.ok) {
    notFound();
  }

  const { season, standings, rounds } = detailRes.value;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col p-6 sm:p-10 select-none overflow-hidden">
      {/* Top TV Header Bar */}
      <header className="flex items-center justify-between pb-6 border-b border-border/50">
        <div className="flex items-center gap-4">
          <DartifyLogo size={40} />
          <div className="flex flex-col">
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-foreground">
              {league.name}
            </h1>
            <span className="text-sm sm:text-base font-semibold text-muted-foreground">
              {season.name} • {t('roundsCount', { count: `${rounds.length} / ${season.totalRounds}` })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-primary/30 bg-primary/10 text-primary font-bold text-sm">
            <Shield className="size-4" />
            <span>{t('officialLeaderboard')}</span>
          </div>
        </div>
      </header>

      {/* Main TV Leaderboard Grid */}
      <main className="flex-1 pt-6 overflow-y-auto stylized-scrollbar">
        <div className="w-full rounded-2xl border border-border/60 bg-card/40 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-b border-border/60 text-muted-foreground text-sm font-bold uppercase tracking-wider">
                <th className="py-4 px-6 text-center w-20">#</th>
                <th className="py-4 px-6">{t('tablePlayer')}</th>
                <th className="py-4 px-6 text-center">{t('tableRounds')}</th>
                <th className="py-4 px-6 text-right">{t('tableWins')}</th>
                <th className="py-4 px-6 text-right">{t('tableLegDiff')}</th>
                <th className="py-4 px-6 text-right" title={t('tableDoublePctTitle')}>{t('tableDoublePct')}</th>
                <th className="py-4 px-6 text-right">{t('tableAvg')}</th>
                <th className="py-4 px-6 text-right font-black text-foreground">{t('tableEffectivePts')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 text-base sm:text-lg">
              {standings.map((row) => (
                <tr
                  key={row.participantId}
                  className={`transition-colors ${
                    row.isInQualificationZone ? 'bg-primary/[0.04]' : ''
                  }`}
                >
                  <td className="py-3 px-6 text-center font-mono font-black">
                    {row.rank <= 3 ? (
                      <span
                        className={`inline-flex size-8 items-center justify-center rounded-full text-base font-black ${
                          row.rank === 1
                            ? 'bg-amber-500/20 text-amber-800 dark:text-amber-400 border border-amber-500/40'
                            : row.rank === 2
                            ? 'bg-muted/50 text-foreground border border-border/80'
                            : 'bg-amber-700/20 text-amber-800 dark:text-amber-500 border border-amber-700/40'
                        }`}
                      >
                        {row.rank}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">{row.rank}</span>
                    )}
                  </td>
                  <td className="py-3 px-6 font-bold text-foreground">
                    <div className="flex items-center gap-3">
                      <span className="text-lg sm:text-xl">{row.displayName}</span>
                      {row.total180s > 0 && (
                        <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-muted/40 border border-border/40 text-muted-foreground">
                          {row.total180s}x 180
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-6 text-center font-mono font-medium">
                    {row.roundsPlayed}
                  </td>
                  <td className="py-3 px-6 text-right font-mono">
                    {row.tournamentsWon > 0 ? (
                      <span className="inline-flex items-center justify-end gap-1.5 font-bold text-amber-500">
                        <Trophy className="size-4 shrink-0" />
                        <span>{row.tournamentsWon}</span>
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3 px-6 text-right font-mono font-semibold">
                    <span
                      className={
                        row.legDifference > 0
                          ? 'text-emerald-800 dark:text-emerald-400 font-bold'
                          : row.legDifference < 0
                          ? 'text-destructive font-bold'
                          : 'text-muted-foreground'
                      }
                    >
                      {row.legDifference > 0 ? `+${row.legDifference}` : row.legDifference}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-right font-mono font-medium text-muted-foreground">
                    {row.overallDoublePercentage != null ? `${row.overallDoublePercentage}%` : '—'}
                  </td>
                  <td className="py-3 px-6 text-right font-mono font-bold">
                    {row.overallThreeDartAvg > 0 ? row.overallThreeDartAvg.toFixed(1) : '—'}
                  </td>
                  <td className="py-3 px-6 text-right font-mono text-xl sm:text-2xl font-black text-primary">
                    {row.effectivePoints}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {/* TV Footer Bar */}
      <footer className="pt-4 flex items-center justify-between text-xs text-muted-foreground border-t border-border/40">
        <span>Dartify Live Scoreboard</span>
        <span>{new Date().toLocaleTimeString()}</span>
      </footer>
    </div>
  );
}
