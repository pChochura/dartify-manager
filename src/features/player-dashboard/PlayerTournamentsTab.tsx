"use client";

import { TournamentVenueInfo } from "@/components/TournamentVenueInfo";
import { useMemo } from "react";
import Link from "next/link";
import {
  Trophy,
  Medal,
  ArrowRight,
  Calendar,
  Users,
  History,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge, getTournamentStatusTone } from "@/components/StatusBadge";
import type { PlayerTournamentSummary } from "@/domain/player/stats";
import { useLocale, useTranslations } from "next-intl";

interface Props {
  tournaments: PlayerTournamentSummary[];
  isOwner?: boolean;
}

export function PlayerTournamentsTab({ tournaments, isOwner = true }: Props) {
  const t = useTranslations("PlayerDashboard");
  const tTourn = useTranslations("Tournament");
  const tJoin = useTranslations("PlayerJoin");
  const locale = useLocale();

  const dateFormatter = useMemo(() => {
    return new Intl.DateTimeFormat(locale === "pl" ? "pl-PL" : "en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [locale]);

  const filteredTournaments = useMemo(() => {
    return tournaments.filter(
      (t) =>
        t.tournamentId !== 'adhoc' &&
        t.tournamentName !== 'Ad-Hoc Match' &&
        !t.tournamentSlug?.startsWith('adhoc')
    );
  }, [tournaments]);

  const activeTournaments = filteredTournaments.filter(
    (t) =>
      t.tournamentStatus === "open" || t.tournamentStatus === "in_progress",
  );

  const completedTournaments = filteredTournaments.filter(
    (t) => t.tournamentStatus === "completed",
  );

  const getPlacementBadge = (key: string) => {
    switch (key) {
      case "winner":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-400">
            <Trophy className="size-3.5" />
            <span>{t("tournaments.winner")}</span>
          </span>
        );
      case "runner_up":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/40 border border-border/70 px-3 py-1 text-xs font-bold text-foreground">
            <Medal className="size-3.5 text-muted-foreground" />
            <span>{t("tournaments.runnerUp")}</span>
          </span>
        );
      case "semifinals":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-700/15 border border-amber-700/30 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-500">
            <Medal className="size-3.5 text-amber-700 dark:text-amber-500" />
            <span>{t("tournaments.semifinals")}</span>
          </span>
        );
      case "quarterfinals":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted/40 border border-border/40 px-2.5 py-0.5 text-xs font-semibold text-foreground">
            <span>{t("tournaments.quarterfinals")}</span>
          </span>
        );
      case "round_of_16":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted/40 border border-border/40 px-2.5 py-0.5 text-xs font-semibold text-foreground">
            <span>{t("tournaments.roundOf16")}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted/30 border border-border/30 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            <span>{t("tournaments.participant")}</span>
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Active & Upcoming Section */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t("tournaments.activeSectionTitle")} ({activeTournaments.length})
        </h3>

        {activeTournaments.length === 0 ? (
          <EmptyState
            size="compact"
            icon={<Trophy />}
            title={
              isOwner
                ? t("tournaments.noActive")
                : t("tournaments.noActivePublic")
            }
            action={
              isOwner ? (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-xl font-semibold text-xs border-border/60 hover:bg-muted/30 gap-1.5"
                >
                  <Link href="/join">
                    <span>{t("tournaments.findTournaments")}</span>
                    <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                  </Link>
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/40">
            {activeTournaments.map((tourn) => {
              const formattedDate = tourn.startsAt
                ? dateFormatter.format(new Date(tourn.startsAt))
                : tourn.joinedAt
                  ? dateFormatter.format(new Date(tourn.joinedAt))
                  : null;
              const isOpen = tourn.tournamentStatus === "open";

              return (
                <Link
                  key={tourn.tournamentId}
                  href={`/join/${tourn.tournamentSlug || tourn.tournamentId}`}
                  className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 sm:p-5 transition-colors hover:bg-muted/15 cursor-pointer select-none"
                >
                  <div className="flex flex-col gap-2 min-w-0">
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        tone={getTournamentStatusTone(tourn.tournamentStatus)}
                      >
                        {isOpen
                          ? tTourn("status.open")
                          : tourn.tournamentStatus === "in_progress"
                            ? tTourn("status.in_progress")
                            : tTourn("status.completed")}
                      </StatusBadge>
                    </div>

                    <h4 className="text-base font-bold text-foreground truncate group-hover:text-primary transition-colors">
                      {tourn.tournamentName}
                    </h4>

                    {tourn.teamFormat === "doubles" && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                        <Users className="size-3.5 text-primary shrink-0" />
                        <span className="font-semibold text-foreground truncate">
                          {tourn.teamName || t("tournaments.doubles")}
                        </span>
                        {tourn.partnerName && (
                          <>
                            <span className="text-border/60 select-none">
                              •
                            </span>
                            <span className="truncate">
                              {t("tournaments.partnerWith", {
                                name: tourn.partnerName,
                              })}
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    <TournamentVenueInfo
                      venueName={tourn.venueName}
                      venueAddress={tourn.venueAddress}
                      clubName={tourn.clubName}
                      clubSlug={tourn.clubSlug}
                    />

                    {formattedDate ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-foreground/85 font-mono font-medium">
                        <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                        <span>
                          {isOpen
                            ? tTourn("scheduledShortBadge", {
                                date: formattedDate,
                              })
                            : formattedDate}
                        </span>
                      </span>
                    ) : null}

                    {tourn.playerCount != null && tourn.maxPlayers != null ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                        <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                        <span>
                          {tJoin("livePlayersCount", {
                            count: tourn.playerCount,
                            max: tourn.maxPlayers,
                          })}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/20">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground">
                        {t("tournaments.matchesPlayed")}:
                      </span>
                      <span className="font-mono tabular-nums font-bold text-foreground">
                        {tourn.matchesPlayed}
                      </span>
                    </div>

                    <span className="inline-flex items-center justify-center h-8 px-3.5 rounded-xl bg-primary text-primary-foreground font-bold text-xs gap-1.5 shadow-xs group-hover:bg-primary/90 transition-colors shrink-0">
                      <span>
                        {isOpen
                          ? t("tournaments.viewLobby")
                          : t("tournaments.openConsole")}
                      </span>
                      <ArrowRight className="size-3.5 rtl:-scale-x-100 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Completed History Section */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t("tournaments.historySectionTitle")} ({completedTournaments.length})
        </h3>

        {completedTournaments.length === 0 ? (
          <EmptyState
            size="compact"
            icon={<History />}
            title={
              isOwner
                ? t("tournaments.noHistory")
                : t("tournaments.noHistoryPublic")
            }
          />
        ) : (
          <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/40">
            {completedTournaments.map((tourn) => {
              const formattedDate = tourn.startsAt
                ? dateFormatter.format(new Date(tourn.startsAt))
                : tourn.joinedAt
                  ? dateFormatter.format(new Date(tourn.joinedAt))
                  : null;

              return (
                <Link
                  key={tourn.tournamentId}
                  href={`/tournaments/${tourn.tournamentSlug || tourn.tournamentId}`}
                  className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 transition-colors hover:bg-muted/15 cursor-pointer select-none"
                >
                  <div className="flex flex-col gap-2 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge tone="neutral">
                        {tTourn("status.completed")}
                      </StatusBadge>
                      {getPlacementBadge(tourn.placementKey)}
                    </div>

                    <h4 className="text-base font-bold text-foreground truncate group-hover:text-primary transition-colors">
                      {tourn.tournamentName}
                    </h4>

                    {tourn.teamFormat === "doubles" && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                        <Users className="size-3.5 text-primary shrink-0" />
                        <span className="font-semibold text-foreground truncate">
                          {tourn.teamName || t("tournaments.doubles")}
                        </span>
                        {tourn.partnerName && (
                          <>
                            <span className="text-border/60 select-none">
                              •
                            </span>
                            <span className="truncate">
                              {t("tournaments.partnerWith", {
                                name: tourn.partnerName,
                              })}
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    <TournamentVenueInfo
                      venueName={tourn.venueName}
                      venueAddress={tourn.venueAddress}
                      clubName={tourn.clubName}
                      clubSlug={tourn.clubSlug}
                    />

                    {formattedDate ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-foreground/85 font-mono font-medium">
                        <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                        <span>{formattedDate}</span>
                      </span>
                    ) : null}

                    {tourn.playerCount != null && tourn.maxPlayers != null ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                        <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                        <span>
                          {tJoin("livePlayersCount", {
                            count: tourn.playerCount,
                            max: tourn.maxPlayers,
                          })}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-6 text-xs font-mono tabular-nums shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/20">
                    <div className="flex flex-col sm:items-end">
                      <span className="text-[10px] font-sans text-muted-foreground uppercase font-bold">
                        {t("tournaments.matchesRecord")}
                      </span>
                      <span className="text-sm font-bold text-foreground">
                        {tourn.matchesWon}W -{" "}
                        {tourn.matchesPlayed - tourn.matchesWon}L
                      </span>
                    </div>

                    <div className="flex flex-col sm:items-end">
                      <span className="text-[10px] font-sans text-muted-foreground uppercase font-bold">
                        {t("tournaments.legsRecord")}
                      </span>
                      <span className="text-sm font-bold text-muted-foreground">
                        {tourn.legsWon} - {tourn.legsLost}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
