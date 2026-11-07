import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Tv,
  Trophy,
  ArrowRight,
  Info,
  Building2,
  Lock,
  CheckCircle2,
  Shield,
  Calendar,
} from '@/components/icons';
import {
  createSupabaseLeagueRepository,
  createSupabaseLeagueSeasonRepository,
} from '@/infrastructure/supabase/league-repositories';
import {
  createSupabaseClubRepository,
  createSupabaseClubMembershipRepository,
} from '@/infrastructure/supabase/club-repositories';
import { getSeasonDetailViewUseCase } from '@/application/league/league-use-cases';
import { cn } from '@/lib/utils';
import type { Metadata } from 'next';

interface Props {
  params: {
    slug: string;
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const supabase = createClient();
  const repo = createSupabaseLeagueRepository(supabase);
  const league = await repo.getBySlug(params.slug);

  if (!league) {
    return { title: 'League Not Found | Dartify' };
  }

  return {
    title: `${league.name} - Standings | Dartify`,
    description: league.description || `Live league standings for ${league.name}`,
  };
}

export default async function LeagueDetailPage({ params }: Props) {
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
    return (
      <AppFrame>
        <AppHeader context={league.name} backHref="/leagues" backLabel={t('allLeagues')} />
        <PageContainer>
          <PageHeading title={league.name} description={league.description} />
          <EmptyState
            icon={<Shield />}
            title={t('noSeasonsYet')}
          />
        </PageContainer>
      </AppFrame>
    );
  }

  const detailRes = await getSeasonDetailViewUseCase(leagueRepo, seasonRepo, activeSeason.id);
  if (!detailRes.ok) {
    notFound();
  }

  const { season, standings, rounds } = detailRes.value;

  // Resolve affiliated club and viewer membership
  let affiliatedClub = null;
  let userIsMember = false;
  const { data: { user } } = await supabase.auth.getUser();

  if (league.clubId) {
    const clubRepo = createSupabaseClubRepository(supabase);
    const membershipRepo = createSupabaseClubMembershipRepository(supabase);
    affiliatedClub = await clubRepo.getById(league.clubId);
    if (user) {
      const mem = await membershipRepo.getMemberForUser(league.clubId, user.id);
      userIsMember = mem?.status === 'approved';
    }
  }

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={league.name} backHref="/leagues" backLabel={t('allLeagues')}>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-9 rounded-xl border-border/60 hover:bg-muted/40 font-semibold gap-1.5 shadow-xs"
        >
          <Link href={`/leagues/${league.slug}/tv`} target="_blank">
            <Tv className="size-4 text-primary" />
            <span className="hidden sm:inline">{t('tvView')}</span>
          </Link>
        </Button>
      </AppHeader>

      <PageContainer className="gap-8">
        <PageHeading
          eyebrow={
            <div className="flex items-center gap-2">
              <StatusBadge tone={season.status === 'in_progress' ? 'positive' : 'neutral'}>
                {season.status === 'in_progress' ? t('inProgress') : t('completed')}
              </StatusBadge>
              <span>{season.name}</span>
            </div>
          }
          title={league.name}
          description={league.description}
        />

        {/* Club & Eligibility Badges Strip */}
        <div className="flex flex-wrap items-center gap-2 -mt-4">
          {affiliatedClub && (
            <Link
              href={`/clubs/${affiliatedClub.slug}`}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-card border border-border/60 hover:border-primary/50 text-xs font-semibold text-foreground transition-colors shadow-xs"
            >
              <Building2 className="size-3.5 text-primary" />
              <span>{affiliatedClub.name}</span>
            </Link>
          )}

          <span
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium border font-mono',
              league.allowGuests
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
            )}
          >
            {league.allowGuests ? <CheckCircle2 className="size-3" /> : <Lock className="size-3" />}
            <span>{league.allowGuests ? t('guestsWelcomeBadge') : t('membersOnlyBadge')}</span>
          </span>
        </div>

        {/* Out-of-club restriction warning banner */}
        {!league.allowGuests && affiliatedClub && !userIsMember && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2.5">
              <Lock className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {t('membersOnlyRestrictedWarning', { club: affiliatedClub.name })}
              </span>
            </div>
            <Button asChild size="sm" variant="outline" className="h-8 rounded-xl border-amber-500/40 text-xs font-bold shrink-0">
              <Link href={`/clubs/${affiliatedClub.slug}`}>
                {t('requestClubMembershipBtn')}
              </Link>
            </Button>
          </div>
        )}

        {/* Drop Rules Notice */}
        {season.bestNRounds && season.bestNRounds > 0 && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-xl border border-primary/20 bg-primary/5 text-xs text-foreground">
            <Info className="size-4 text-primary shrink-0" />
            <span>
              {t('dropNotice', {
                best: season.bestNRounds,
                total: season.totalRounds,
              })}
            </span>
          </div>
        )}

        {/* Standings Leaderboard Table */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="size-5 text-primary" />
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {t('standingsHeading')}
              </h2>
            </div>
            <span className="text-xs text-muted-foreground font-mono">
              {standings.length} {t('participantsCount')}
            </span>
          </div>

          <Card className="rounded-2xl border border-border/50 bg-card/40 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-muted/30 border-b border-border/40 text-muted-foreground font-semibold">
                    <th className="py-3 px-4 text-center w-12">{t('tableRank')}</th>
                    <th className="py-3 px-4">{t('tablePlayer')}</th>
                    <th className="py-3 px-4 text-center">{t('tableRounds')}</th>
                    <th className="py-3 px-4 text-right">{t('tableWins')}</th>
                    <th className="py-3 px-4 text-right">{t('tableLegDiff')}</th>
                    <th className="py-3 px-4 text-right" title={t('tableDoublePctTitle')}>{t('tableDoublePct')}</th>
                    <th className="py-3 px-4 text-right">{t('tableAvg')}</th>
                    <th className="py-3 px-4 text-right font-bold text-foreground">{t('tableEffectivePts')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {standings.map((row, idx) => {
                    const isCutoff =
                      season.qualificationCutoff &&
                      row.rank === season.qualificationCutoff &&
                      idx < standings.length - 1;

                    return (
                      <tr
                        key={row.participantId}
                        className={`hover:bg-muted/20 transition-colors ${
                          row.isInQualificationZone ? 'bg-primary/[0.02]' : ''
                        } ${isCutoff ? 'border-b-2 border-emerald-500/60' : ''}`}
                      >
                        <td className="py-3 px-4 text-center font-mono font-bold">
                          {row.rank <= 3 ? (
                            <span
                              className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-black ${
                                row.rank === 1
                                  ? 'bg-amber-500/20 text-amber-900 dark:text-amber-400 border border-amber-500/40'
                                  : row.rank === 2
                                  ? 'bg-muted/40 text-foreground border border-border/70'
                                  : 'bg-amber-700/20 text-amber-800 dark:text-amber-500 border border-amber-700/40'
                              }`}
                            >
                              {row.rank}
                            </span>
                          ) : (
                            <span>{row.rank}</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {row.avatarUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={row.avatarUrl}
                                alt={row.displayName}
                                className="size-7 rounded-full object-cover border border-border/50 shrink-0"
                              />
                            ) : (
                              <div className="size-7 rounded-full bg-muted/40 border border-border/50 flex items-center justify-center text-[11px] font-bold text-foreground font-mono shrink-0">
                                {row.displayName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="font-bold text-foreground text-sm truncate">
                                {row.displayName}
                              </span>
                              {row.total180s > 0 && (
                                <span className="text-[10px] text-muted-foreground font-mono truncate">
                                  {row.total180s}x 180 • HF {row.highestCheckout}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          {row.roundsPlayed} / {season.totalRounds}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {row.tournamentsWon > 0 ? (
                            <span className="inline-flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-400">
                              <Trophy className="size-3.5 shrink-0" />
                              <span>{row.tournamentsWon}</span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          <span
                            className={
                              row.legDifference > 0
                                ? 'text-emerald-800 dark:text-emerald-400 font-bold'
                                : row.legDifference < 0
                                ? 'text-destructive'
                                : 'text-muted-foreground'
                            }
                          >
                            {row.legDifference > 0 ? `+${row.legDifference}` : row.legDifference}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-muted-foreground font-medium">
                          {row.overallDoublePercentage != null ? `${row.overallDoublePercentage}%` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold">
                          {row.overallThreeDartAvg > 0 ? row.overallThreeDartAvg.toFixed(1) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-base font-black text-primary">
                          {row.effectivePoints}
                          {season.bestNRounds && row.grossPoints !== row.effectivePoints && (
                            <span className="ms-1.5 text-[10px] text-muted-foreground font-normal">
                              ({row.grossPoints})
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        {/* Season Tournaments Progression */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              {t('roundsScheduleHeading')}
            </h2>
            <span className="text-xs text-muted-foreground">
              {rounds.length} / {season.totalRounds} {t('roundsCount')}
            </span>
          </div>

          {rounds.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {rounds.map((round) => (
                <Card
                  key={round.tournamentId}
                  className="flex items-center justify-between p-4 rounded-xl border border-border/40 bg-card/30"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-muted/40 border border-border/50 text-xs font-mono font-black text-foreground">
                      R{round.roundNumber}
                    </span>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-foreground">
                          {round.tournamentName}
                        </span>
                        {round.isPrivate && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-600/30 dark:border-amber-500/20 font-mono">
                            <Lock className="size-2.5 shrink-0" />
                            <span>{t('privateRoundBadge')}</span>
                          </span>
                        )}
                      </div>
                      {round.tournamentDate && (
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(round.tournamentDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {round.isPrivate ? (
                    <Button asChild variant="outline" size="sm" className="h-8 rounded-xl text-xs font-semibold border-amber-500/30 text-amber-700 dark:text-amber-300">
                      <Link href={`/tournaments/${round.tournamentId}`}>
                        <Lock className="size-3.5 me-1" />
                        <span>{t('viewPrivateRound')}</span>
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild variant="outline" size="sm" className="h-8 rounded-xl text-xs font-semibold">
                      <Link href={`/tournaments/${round.tournamentId}`}>
                        <span>{t('viewRound')}</span>
                        <ArrowRight className="size-3.5 ms-1" />
                      </Link>
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              size="compact"
              icon={<Calendar />}
              title={t('noRoundsRecordedYet')}
            />
          )}
        </section>
      </PageContainer>
    </AppFrame>
  );
}
