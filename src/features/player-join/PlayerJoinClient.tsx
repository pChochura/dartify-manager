"use client";

import { TournamentVenueInfo } from "@/components/TournamentVenueInfo";
import React, { useMemo } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AppFrame, AppHeader, PageContainer, AppFooter } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { StatusBadge, getTournamentStatusTone } from "@/components/StatusBadge";
import { TournamentSlugBadge } from "@/components/TournamentSlugBadge";
import { Calendar, Users, Trophy } from "@/components/icons";
import { JoinedLobbyView } from "./JoinedLobbyView";
import { PlayerInPlayView } from "./PlayerInPlayView";
import { LobbyDialogs } from "./LobbyDialogs";
import { RegistrationView } from "./RegistrationView";
import type { Translator } from "./model";
import { usePlayerLobby } from "./usePlayerLobby";
import { getCheckInWindowStatus } from "@/domain/tournament/schedule";
import { useLiveBoardsAndMatches } from "@/features/tournament-live/useLiveBoardsAndMatches";
import { useTournamentNotifications } from "@/hooks/useTournamentNotifications";
import { cn } from "@/lib/utils";
import { resolveDivisionSemanticKey } from "@/domain/tournament/divisions";
import { removeActiveTournamentSession } from "@/hooks/useActiveTournamentSession";
import type {
  BoardRow,
  MatchRow,
  PlayerRow,
  TournamentRow,
} from "@/types/rows";

export interface SiblingDivisionItem {
  id: string;
  name: string;
  division_name: string | null;
  public_slug: string;
  is_consolation: boolean;
  status: string;
  requires_fee?: boolean;
  entry_fee_amount?: string | null;
}

interface PlayerJoinClientProps {
  tournament: TournamentRow;
  players: PlayerRow[];
  boards?: BoardRow[];
  matches?: MatchRow[];
  currentUser?: {
    id: string;
    nickname?: string | null;
    fullName?: string | null;
  } | null;
  divisions?: SiblingDivisionItem[];
  venueName?: string | null;
  venueAddress?: string | null;
  clubName?: string | null;
  clubSlug?: string | null;
}

const KNOWN_MODES = ["501", "301", "701", "cricket"];

export function PlayerJoinClient({
  tournament: initialTournament,
  players: initialPlayers,
  boards: initialBoards = [],
  matches: initialMatches = [],
  currentUser,
  divisions = [],
  venueName,
  venueAddress,
  clubName,
  clubSlug,
}: PlayerJoinClientProps) {
  const t = useTranslations("PlayerJoin") as unknown as Translator;
  const tTourn = useTranslations("Tournament") as unknown as Translator;
  const tCommon = useTranslations("Common") as unknown as Translator;
  const locale = useLocale();

  const lobby = usePlayerLobby({
    tournament: initialTournament,
    players: initialPlayers,
    currentUser,
    translateError: (code) => t(`errors.${code}`),
  });
  const { tournament, players } = lobby;

  React.useEffect(() => {
    if (tournament.status === 'completed' || tournament.status === 'trashed' || tournament.status === 'cancelled') {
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

  const { boards, matches } = useLiveBoardsAndMatches(
    tournament.id,
    initialBoards,
    initialMatches,
  );


  const isRegistrationClosed =
    !lobby.isOpen || getCheckInWindowStatus(tournament) === "closed";

  const isParticipantInPlay = Boolean(
    lobby.storedPlayer && (lobby.isInProgress || lobby.isCompleted)
  );

  useTournamentNotifications({
    tournament,
    matches,
    boards,
    playerId: lobby.storedPlayer?.id,
    isOrganizer: false,
  });

  const modeLabel = KNOWN_MODES.includes(tournament.game_mode)
    ? tTourn(`modes.${tournament.game_mode}`)
    : tournament.game_mode;

  return (
    <AppFrame>
      <AppHeader context={tournament.name} backHref="/join" />

      <PageContainer
        width="max-w-4xl"
        className={cn(
          isParticipantInPlay
            ? "py-3 sm:py-6 gap-3.5 sm:gap-5"
            : "py-6 sm:py-8 gap-6 sm:gap-8"
        )}
      >
        {isParticipantInPlay ? (
          <PlayerInPlayView
            tournament={tournament}
            players={players}
            boards={boards}
            matches={matches}
            storedPlayer={lobby.storedPlayer!}
            currentUser={currentUser}
            divisions={divisions}
            venueName={venueName}
            venueAddress={venueAddress}
            clubName={clubName}
            clubSlug={clubSlug}
            onRefresh={() => void lobby.refetch()}
          />
        ) : (
          <>
            {divisions && divisions.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-1">
                {divisions.map((div) => {
                  const isActive = div.id === tournament.id;
                  const semanticKey = resolveDivisionSemanticKey(div.division_name);
                  const displayName = div.is_consolation
                    ? tTourn("divisions.divisionLuckyLoser")
                    : semanticKey === "open"
                      ? tTourn("divisions.divisionOpen")
                      : semanticKey === "women"
                        ? tTourn("divisions.divisionWomen")
                        : semanticKey === "juniors"
                          ? tTourn("divisions.divisionJuniors")
                          : semanticKey === "lucky_loser"
                            ? tTourn("divisions.divisionLuckyLoser")
                            : div.division_name || div.name;

                  return (
                    <Link
                      key={div.id}
                      href={`/join/${div.public_slug}`}
                      className={cn(
                        "h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0",
                        isActive
                          ? "bg-card text-foreground font-semibold shadow-xs border border-border/60"
                          : "border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60",
                      )}
                    >
                      <span>{displayName}</span>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Top Tournament Hero Card */}
            <div className="rounded-2xl sm:rounded-3xl border border-border/40 bg-card/20 p-5 sm:p-6 flex flex-col gap-4 sm:gap-5">
              {/* Card Top Row: Status badge on left, Slug identifier button in top right corner */}
              <div className="flex items-center justify-between gap-3 w-full">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge
                    tone={getTournamentStatusTone(tournament.status)}
                  >
                    {lobby.isOpen
                      ? tTourn("status.open")
                      : lobby.isInProgress
                        ? tTourn("status.in_progress")
                        : tTourn("status.completed")}
                  </StatusBadge>

                  {tournament.team_format === "doubles" && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                      <Users className="size-3" />
                      <span>{t("formatDoublesBadge") || "Debel (2v2)"}</span>
                    </span>
                  )}
                </div>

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
                          {lobby.isOpen
                            ? tTourn("scheduledShortBadge", { date: formattedDate })
                            : formattedDate}
                        </span>
                      </span>
                    ) : null}

                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                      <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                      <span>
                        {t("livePlayersCount", {
                          count: lobby.isDoubles
                            ? players.filter((p) => !p.deleted_at).reduce((sum, p) => sum + (p.is_unpaired ? 1 : 2), 0)
                            : players.filter((p) => !p.deleted_at).length,
                          max: lobby.isDoubles
                            ? tournament.max_players * 2
                            : tournament.max_players,
                        })}
                      </span>
                    </span>
                  </div>
                </div>

                {tournament.public_slug && isRegistrationClosed && (
                  <div className="shrink-0 flex items-center w-full sm:w-auto">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-9 px-4 rounded-xl font-semibold border-border/60 hover:bg-muted/30 gap-1.5 w-full sm:w-auto"
                    >
                      <Link href={`/tournaments/${tournament.public_slug}`}>
                        <Trophy className="size-4 text-primary shrink-0" />
                        <span>{t("viewLiveTournamentBtn")}</span>
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {lobby.storedPlayer ? (
              <JoinedLobbyView
                t={t}
                tournament={tournament}
                players={players}
                storedPlayer={lobby.storedPlayer}
                isOpen={lobby.isOpen}
                isInProgress={lobby.isInProgress}
                modeLabel={modeLabel}
                currentUser={currentUser}
                onRequestLeave={() => lobby.setShowLeaveDialog(true)}
                onUpdateRegistration={lobby.updateRegistration}
              />
            ) : (
              <RegistrationView
                t={t}
                tournament={tournament}
                players={players}
                modeLabel={modeLabel}
                password={lobby.password}
                requiresPassword={lobby.requiresPassword}
                isJoining={lobby.isJoining}
                joinError={lobby.joinError}
                isOpen={lobby.isOpen}
                isInProgress={lobby.isInProgress}
                isCapacityFull={lobby.isCapacityFull}
                removedNotice={lobby.removedNotice}
                registrationData={lobby.registrationData}
                currentUser={currentUser}
                isDoubles={lobby.isDoubles}
                doublesRegMode={lobby.doublesRegMode}
                isSoloFreeAgent={lobby.isSoloFreeAgent}
                onIsSoloFreeAgentChange={lobby.setIsSoloFreeAgent}
                teamName={lobby.teamName}
                onTeamNameChange={lobby.setTeamName}
                teamPlayer1Name={lobby.teamPlayer1Name}
                onTeamPlayer1NameChange={lobby.setTeamPlayer1Name}
                teamPlayer2Name={lobby.teamPlayer2Name}
                onTeamPlayer2NameChange={lobby.setTeamPlayer2Name}
                onRegistrationFieldChange={lobby.changeRegistrationField}
                firstName={lobby.firstName}
                lastName={lobby.lastName}
                nicknameHandle={lobby.nicknameHandle}
                onIdentityChange={lobby.changeIdentity}
                onPasswordChange={lobby.changePassword}
                onSubmit={lobby.join}
                onDismissRemovedNotice={lobby.dismissRemovedNotice}
              />
            )}
          </>
        )}
      </PageContainer>

      <LobbyDialogs
        t={t}
        tCommon={tCommon}
        showLeaveDialog={lobby.showLeaveDialog}
        isLeaving={lobby.isLeaving}
        removedNotice={lobby.removedNotice}
        onLeaveDialogChange={lobby.setShowLeaveDialog}
        onConfirmLeave={lobby.leave}
        onDismissRemovedNotice={lobby.dismissRemovedNotice}
      />

      <AppFooter />
    </AppFrame>
  );
}
