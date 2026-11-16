"use client";

import { TournamentVenueInfo } from "@/components/TournamentVenueInfo";
import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  Share2,
  Check,
  UserCheck,
  Calendar,
  Users,
  Trophy,
  BarChart2,
} from "@/components/icons";
import { AppFrame, AppHeader, PageContainer } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { StatusBadge, getTournamentStatusTone } from "@/components/StatusBadge";
import { TournamentSlugBadge } from "@/components/TournamentSlugBadge";
import { NakkaLiveInfoBanner } from "@/components/NakkaLiveInfoBanner";
import { InlineNotice } from "@/components/InlineNotice";
import { cn } from "@/lib/utils";
import { TournamentBracket } from "@/features/tournament-bracket/TournamentBracket";
import { TournamentStatsLeaderboard } from "@/features/tournament-stats/TournamentStatsLeaderboard";
import { fetchTournamentThrowsClient, subscribeToPlayers, fetchTournamentPlayersClient } from "@/lib/supabase/realtime";
import {
  useActiveTournamentSession,
  removeActiveTournamentSession,
} from "@/hooks/useActiveTournamentSession";
import { useLiveBoardsAndMatches } from "@/features/tournament-live/useLiveBoardsAndMatches";
import { usePageRestorationSync } from "@/hooks/usePageRestorationSync";
import {
  parseTournamentPhases,
  createDefaultTournamentPhases,
} from "@/domain/tournament/phases";
import { isNakkaLiveTournament } from "@/domain/integrations/nakka/live-sync";
import { useNakkaLiveSync } from "@/hooks/useNakkaLiveSync";
import type {
  AdRow,
  BoardRow,
  MatchRow,
  PlayerRow,
  ThrowRow,
  TournamentRow,
} from "@/types/rows";

interface PublicTournamentClientProps {
  tournament: TournamentRow;
  initialPlayers: PlayerRow[];
  initialBoards: BoardRow[];
  initialMatches: MatchRow[];
  initialAds?: AdRow[];
  venueName?: string | null;
  venueAddress?: string | null;
  clubName?: string | null;
  clubSlug?: string | null;
}

export function PublicTournamentClient({
  tournament,
  initialPlayers,
  initialBoards,
  initialMatches,
  venueName,
  venueAddress,
  clubName,
  clubSlug,
}: PublicTournamentClientProps) {
  const t = useTranslations("Tournament.publicView");
  const tTourn = useTranslations("Tournament");
  const tJoin = useTranslations("PlayerJoin");
  const { activeSessions } = useActiveTournamentSession();
  const locale = useLocale();
  const [copied, setCopied] = useState(false);

  const isParticipant = activeSessions.some(
    (s) => s.tournamentId === tournament.id || s.tournamentSlug === tournament.public_slug
  );

  useEffect(() => {
    if (
      tournament.status === 'completed' ||
      tournament.status === 'trashed' ||
      tournament.status === 'cancelled'
    ) {
      removeActiveTournamentSession(tournament.id);
      if (tournament.public_slug) {
        removeActiveTournamentSession(tournament.public_slug);
      }
    }
  }, [tournament.id, tournament.public_slug, tournament.status]);

  const dateFormatter = useMemo(() => {
    return new Intl.DateTimeFormat(locale === "pl" ? "pl-PL" : "en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [locale]);

  const formattedDate = tournament.starts_at
    ? dateFormatter.format(new Date(tournament.starts_at))
    : null;

  const isCompleted =
    tournament.status === 'completed' ||
    tournament.status === 'trashed' ||
    tournament.status === 'cancelled';

  const { boards, matches } = useLiveBoardsAndMatches(
    tournament.id,
    initialBoards,
    initialMatches,
    false,
    !isCompleted
  );

  const [livePlayers, setLivePlayers] = useState<PlayerRow[]>(initialPlayers || []);
  const livePlayersRef = useRef(livePlayers);

  const reconcilePlayers = useCallback(async () => {
    try {
      const fresh = await fetchTournamentPlayersClient(tournament.id);
      if (fresh) {
        setLivePlayers(fresh);
      }
    } catch {
      // ignore
    }
  }, [tournament.id]);

  usePageRestorationSync({
    onRestore: reconcilePlayers,
  });

  useEffect(() => {
    setLivePlayers(initialPlayers || []);
  }, [initialPlayers]);

  useEffect(() => {
    livePlayersRef.current = livePlayers;
  }, [livePlayers]);

  useEffect(() => {
    return subscribeToPlayers<PlayerRow>(
      tournament.id,
      (id) => livePlayersRef.current.some((p) => p.id === id),
      (event) => {
        if (event.type === 'INSERT') {
          if (!event.row.deleted_at) {
            setLivePlayers((prev) => [...prev.filter((p) => p.id !== event.row.id), event.row]);
          }
        } else if (event.type === 'UPDATE') {
          if (event.row.deleted_at) {
            setLivePlayers((prev) => prev.filter((p) => p.id !== event.row.id));
          } else {
            setLivePlayers((prev) => {
              const exists = prev.some((p) => p.id === event.row.id);
              return exists
                ? prev.map((p) => (p.id === event.row.id ? event.row : p))
                : [...prev, event.row];
            });
          }
        } else if (event.type === 'DELETE') {
          setLivePlayers((prev) => prev.filter((p) => p.id !== event.id));
        }
      },
      () => {
        void reconcilePlayers();
      }
    );
  }, [tournament.id, reconcilePlayers]);

  const configuredPhases = useMemo(() => {
    const parsed = parseTournamentPhases(tournament.phases);
    if (parsed.length > 0) return parsed;
    const format =
      tournament.bracket_type === "double_elimination"
        ? "double_elimination"
        : tournament.bracket_type === "round_robin"
          ? "round_robin"
          : tournament.bracket_type === "groups_playoffs" ||
              tournament.bracket_type === "groups"
            ? "groups"
            : "single_elimination";
    return createDefaultTournamentPhases(format, tournament.max_players);
  }, [tournament.phases, tournament.bracket_type, tournament.max_players]);

  const hasGroups = useMemo(() => {
    return (
      configuredPhases.some((p) => p.format === "groups" || p.format === "round_robin") ||
      tournament.bracket_type === "groups" ||
      tournament.bracket_type === "groups_playoffs" ||
      tournament.bracket_type === "round_robin"
    );
  }, [configuredPhases, tournament.bracket_type]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const isOpen = tournament.status === "open";
  const isInProgress = tournament.status === "in_progress";
  const isNakkaLive = isNakkaLiveTournament(tournament, matches);
  const { isSyncing } = useNakkaLiveSync({
    tournamentId: tournament.id,
    isNakkaLive,
  });
  const [publicViewTab, setPublicViewTab] = useState<'bracket' | 'standings'>('bracket');
  const [tournamentThrows, setTournamentThrows] = useState<ThrowRow[]>([]);

  React.useEffect(() => {
    if (isOpen || matches.length === 0) return;
    let cancelled = false;
    const matchIds = matches.map((m) => m.id);
    fetchTournamentThrowsClient(matchIds)
      .then((rows) => {
        if (!cancelled && rows.length > 0) {
          setTournamentThrows(rows);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, matches]);

  return (
    <AppFrame>
      <AppHeader context={tournament.name} backHref="/join">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="h-9 px-2.5 sm:px-3 rounded-xl text-xs font-semibold border-border/60 hover:bg-muted/30 gap-1.5"
            title={t("copyShareLink")}
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-primary" />
                <span className="text-primary hidden sm:inline">
                  {t("linkCopied")}
                </span>
              </>
            ) : (
              <>
                <Share2 className="size-3.5 text-muted-foreground" />
                <span className="hidden sm:inline">{t("copyShareLink")}</span>
              </>
            )}
          </Button>
        </div>
      </AppHeader>

      <PageContainer width="max-w-6xl" className="py-6 sm:py-8 gap-6 sm:gap-8">
        {isNakkaLive && (
          <NakkaLiveInfoBanner isSyncing={isSyncing} />
        )}

        {/* Tournament Hero Card */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/40 bg-card/20 p-5 sm:p-6 flex flex-col gap-4 sm:gap-5">
          {/* Card Top Row: Status badge on left, Slug identifier button in top right corner */}
          <div className="flex items-center justify-between gap-3 w-full">
            <StatusBadge
              tone={getTournamentStatusTone(tournament.status)}
            >
              {isOpen
                ? tTourn("status.open")
                : isInProgress
                  ? tTourn("status.in_progress")
                  : tTourn("status.completed")}
            </StatusBadge>

            {tournament.public_slug && (
              <TournamentSlugBadge
                slug={tournament.public_slug}
                tournamentName={tournament.name}
              />
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
            <div className="flex flex-col gap-2.5 min-w-0">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground break-words">
                {tournament.name}
              </h1>

              <div className="flex flex-col gap-2 min-w-0">
                <TournamentVenueInfo
                  venueName={venueName}
                  venueAddress={venueAddress}
                  clubName={clubName}
                  clubSlug={clubSlug}
                />

                {formattedDate ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-foreground/85 font-mono font-medium">
                    <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                    <span>
                      {isOpen
                        ? tTourn("scheduledShortBadge", { date: formattedDate })
                        : formattedDate}
                    </span>
                  </span>
                ) : null}

                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                  <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                  <span>
                    {tJoin("livePlayersCount", {
                      count: tournament.team_format === 'doubles'
                        ? livePlayers.filter((p) => !p.deleted_at).reduce((sum, p) => sum + (p.is_unpaired ? 1 : 2), 0)
                        : livePlayers.filter((p) => !p.deleted_at).length,
                      max: tournament.team_format === 'doubles'
                        ? tournament.max_players * 2
                        : tournament.max_players,
                    })}
                  </span>
                </span>
              </div>
            </div>

            {tournament.public_slug && (isOpen || isParticipant) && (
              <div className="shrink-0 flex items-center w-full sm:w-auto">
                <Button
                  asChild
                  size="default"
                  className="h-10 sm:h-11 rounded-xl px-5 font-bold text-xs sm:text-sm shadow-md shadow-primary/20 hover:shadow-primary/30 gap-2 shrink-0 enabled:active:scale-[0.96] w-full sm:w-auto"
                >
                  <Link href={`/join/${tournament.public_slug}`}>
                    <UserCheck className="size-4" />
                    <span>{isParticipant && !isOpen ? t("myConsoleBtn") : t("openLobbyLink")}</span>
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Tier-2 View Switcher (Bracket vs Standings) */}
        {!isOpen && (
          <div className="flex items-center gap-1.5 p-0 bg-transparent border-0 -mb-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPublicViewTab('bracket')}
              className={cn(
                'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 transition-colors',
                publicViewTab === 'bracket'
                  ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                  : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
              )}
            >
              <Trophy className="size-3.5 text-primary" />
              <span>{t("viewBracket")}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPublicViewTab('standings')}
              className={cn(
                'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 transition-colors',
                publicViewTab === 'standings'
                  ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                  : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
              )}
            >
              <BarChart2 className="size-3.5 text-muted-foreground" />
              <span>{t("viewStandings")}</span>
            </Button>
          </div>
        )}

        {/* Live Standings & Bracket Area */}
        {publicViewTab === 'standings' && !isOpen ? (
          <TournamentStatsLeaderboard
            matches={matches}
            players={livePlayers}
            phases={configuredPhases}
            throws={tournamentThrows}
            tournamentStatus={tournament.status}
          />
        ) : (
          <div className="flex flex-col gap-6">
            {isOpen && hasGroups && (
              <InlineNotice tone="information">
                {t("preStartGroupsNotice")}
              </InlineNotice>
            )}
            <TournamentBracket
              tournamentId={tournament.id}
              tournamentStatus={tournament.status}
              legsToWin={tournament.legs_to_win}
              gameMode={tournament.game_mode}
              initialMatches={matches}
              phases={configuredPhases}
              players={livePlayers}
              boards={boards}
              mode="public"
              maxPlayers={tournament.max_players}
            />
          </div>
        )}
      </PageContainer>
    </AppFrame>
  );
}
