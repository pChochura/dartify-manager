import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { AppFrame, AppHeader, PageContainer, PageHeader } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import {
  Tv,
  Trophy,
  Building2,
  Lock,
  CheckCircle2,
  Shield,
  Calendar,
  MapPin,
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
import {
  loadOrganizerVenueProfile,
  loadPlayoffTournamentForSeason,
} from '@/infrastructure/supabase/read-models/league-views';
import { LeaguePlayoffsBanner } from '@/features/league-management/LeaguePlayoffsBanner';
import { LeagueRoundsTimeline } from '@/features/league-management/LeagueRoundsTimeline';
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
          <PageHeader title={league.name} description={league.description} />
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

  // Fetch organizer profile info (Requirement 6) via read-model
  const organizerProfile = await loadOrganizerVenueProfile(supabase, league.organizerId);

  // Check if regular season is completed (Requirement 4)
  const isSeasonFinished =
    season.status === 'completed' ||
    (rounds.length >= season.totalRounds && rounds.every((r) => r.status === 'completed'));
  const isOrganizer = Boolean(user && user.id === league.organizerId);

  // Check if a playoff tournament already exists for this season via read-model
  const playoffTourn = await loadPlayoffTournamentForSeason(supabase, season.id);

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
        <PageHeader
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

          {season.bestNRounds && season.bestNRounds < season.totalRounds && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-card border border-border/50 text-xs font-medium text-muted-foreground shadow-xs">
              <CheckCircle2 className="size-3 text-primary" />
              <span>{t('dropNoticeInformative', { best: season.bestNRounds, total: season.totalRounds })}</span>
            </span>
          )}
        </div>

        {/* League Identity, Location & Schedule Info Strip (Requirement 6) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 rounded-2xl border border-border/50 bg-card/25 overflow-hidden text-xs">
          {/* 1. Organizer */}
          <div className="p-4 flex items-center gap-3 min-w-0 border-b sm:border-b-0 sm:border-r border-border/40">
            {organizerProfile?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={organizerProfile.avatarUrl}
                alt={organizerProfile.fullName || 'Organizer'}
                className="size-9 rounded-full object-cover border border-border/60 shrink-0"
              />
            ) : (
              <div className="size-9 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold font-mono shrink-0">
                {(organizerProfile?.fullName || organizerProfile?.venueName || 'O').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                {t('organizerHeading')}
              </span>
              <span className="font-bold text-foreground truncate">
                {organizerProfile?.fullName || organizerProfile?.venueName || t('unknownOrganizer')}
              </span>
            </div>
          </div>

          {/* 2. Venue / Location */}
          <div className="p-4 flex items-center gap-3 min-w-0 border-b sm:border-b-0 sm:border-r border-border/40">
            {affiliatedClub ? (
              <Building2 className="size-5 text-primary shrink-0" />
            ) : (
              <MapPin className="size-5 text-muted-foreground shrink-0" />
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                {t('venueLocationHeading')}
              </span>
              {affiliatedClub ? (
                <Link
                  href={`/clubs/${affiliatedClub.slug}`}
                  className="font-bold text-foreground hover:text-primary transition-colors truncate"
                >
                  {affiliatedClub.name}
                  {affiliatedClub.city && ` • ${affiliatedClub.city}`}
                </Link>
              ) : (
                <span className="font-bold text-foreground truncate">
                  {organizerProfile?.venueName || organizerProfile?.address || t('venueTba')}
                </span>
              )}
            </div>
          </div>

          {/* 3. Schedule Cadence & Timing */}
          <div className="p-4 flex items-center gap-3 min-w-0">
            <Calendar className="size-5 text-primary shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                {t('scheduleHeading')}
              </span>
              <span className="font-semibold text-foreground truncate">
                {season.totalRounds} {t('metricRounds')}
                {season.scheduleCadence === 'weekly'
                  ? ` • ${t('cadenceWeekly')}`
                  : season.scheduleCadence === 'biweekly'
                  ? ` • ${t('cadenceBiweekly')}`
                  : ''}
                {season.cadenceTime ? ` (${season.cadenceTime})` : ''}
              </span>
            </div>
          </div>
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

        {/* Regular Season Finished & Play-offs Proposal (Requirement 4) */}
        {isSeasonFinished && (
          <LeaguePlayoffsBanner
            season={season}
            standings={standings}
            isOrganizer={isOrganizer}
            playoffTournamentSlug={playoffTourn?.publicSlug}
          />
        )}

        {/* Predefined Rounds Schedule & Timeline */}
        <LeagueRoundsTimeline
          season={season}
          rounds={rounds}
        />

        {/* Standings Leaderboard Table */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <Trophy className="size-5 text-primary" />
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  {t('standingsHeading')}
                </h2>
              </div>
              {season.bestNRounds && season.bestNRounds < season.totalRounds && (
                <p className="text-xs text-muted-foreground">
                  {t('standingsSubtitleWithDrop', { best: season.bestNRounds, total: season.totalRounds })}
                </p>
              )}
            </div>
            <span className="text-xs text-muted-foreground font-mono self-start sm:self-center">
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
                            {row.userId ? (
                              <Link
                                href={`/player/${row.userId}`}
                                className="shrink-0 hover:opacity-80 transition-opacity"
                              >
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
                              </Link>
                            ) : (
                              <div className="size-7 rounded-full bg-muted/40 border border-border/50 flex items-center justify-center text-[11px] font-bold text-muted-foreground font-mono shrink-0">
                                {row.displayName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <PlayerNameLink
                                name={row.displayName}
                                fallbackId={row.userId}
                                teamPlayer1Name={row.teamPlayer1Name}
                                teamPlayer2Name={row.teamPlayer2Name}
                                teamPlayer1Id={row.teamPlayer1Id}
                                teamPlayer2Id={row.teamPlayer2Id}
                                className="font-bold text-foreground text-sm"
                              />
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
      </PageContainer>
    </AppFrame>
  );
}
