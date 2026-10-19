'use client';

import { useTranslations } from 'next-intl';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { JoinedLobbyView } from './JoinedLobbyView';
import { PlayerInPlayView } from './PlayerInPlayView';
import { LobbyDialogs } from './LobbyDialogs';
import { RegistrationView } from './RegistrationView';
import type { Translator } from './model';
import { usePlayerLobby } from './usePlayerLobby';
import { useLiveBoardsAndMatches } from '@/features/tournament-live/useLiveBoardsAndMatches';
import { useTournamentNotifications } from '@/hooks/useTournamentNotifications';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

export interface SiblingDivisionItem {
  id: string;
  name: string;
  division_name: string | null;
  public_slug: string;
  is_consolation: boolean;
  status: string;
}

interface PlayerJoinClientProps {
  tournament: TournamentRow;
  players: PlayerRow[];
  boards?: BoardRow[];
  matches?: MatchRow[];
  currentUser?: { id: string; nickname?: string | null } | null;
  divisions?: SiblingDivisionItem[];
}

const KNOWN_MODES = ['501', '301', '701', 'cricket'];

export function PlayerJoinClient({
  tournament,
  players,
  boards: initialBoards = [],
  matches: initialMatches = [],
  currentUser,
  divisions = [],
}: PlayerJoinClientProps) {
  const t = useTranslations('PlayerJoin') as unknown as Translator;
  const tTourn = useTranslations('Tournament') as unknown as Translator;
  const tCommon = useTranslations('Common') as unknown as Translator;

  const { boards, matches } = useLiveBoardsAndMatches(
    tournament.id,
    initialBoards,
    initialMatches
  );

  const lobby = usePlayerLobby({
    tournament,
    players,
    initialNickname: currentUser?.nickname,
    currentUser,
    translateError: (code) => t(`errors.${code}`),
  });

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
      <AppHeader context={tournament.name} />

      <PageContainer width="max-w-5xl" className="gap-6 py-6 sm:py-10">
        {divisions && divisions.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-1">
            {divisions.map((div) => {
              const isActive = div.id === tournament.id;
              const semanticKey = resolveDivisionSemanticKey(div.division_name);
              const displayName =
                div.is_consolation
                  ? tTourn('divisions.divisionLuckyLoser')
                  : semanticKey === 'open'
                  ? tTourn('divisions.divisionOpen')
                  : semanticKey === 'women'
                  ? tTourn('divisions.divisionWomen')
                  : semanticKey === 'juniors'
                  ? tTourn('divisions.divisionJuniors')
                  : semanticKey === 'lucky_loser'
                  ? tTourn('divisions.divisionLuckyLoser')
                  : div.division_name || div.name;

              return (
                <Link
                  key={div.id}
                  href={`/join/${div.public_slug}`}
                  className={cn(
                    'h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0',
                    isActive
                      ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                      : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  )}
                >
                  <span>{displayName}</span>
                  {div.is_consolation && (
                    <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      {tTourn('divisions.consolationBadge')}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
        {lobby.storedPlayer ? (
          lobby.isInProgress ? (
            <PlayerInPlayView
              tournament={tournament}
              players={players}
              boards={boards}
              matches={matches}
              storedPlayer={lobby.storedPlayer}
              currentUser={currentUser}
            />
          ) : (
            <JoinedLobbyView
              t={t}
              tTourn={tTourn}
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
          )
        ) : (
          <RegistrationView
            t={t}
            tTourn={tTourn}
            tournament={tournament}
            players={players}
            modeLabel={modeLabel}
            nickname={lobby.nickname}
            password={lobby.password}
            requiresPassword={lobby.requiresPassword}
            isJoining={lobby.isJoining}
            joinError={lobby.joinError}
            isOpen={lobby.isOpen}
            isInProgress={lobby.isInProgress}
            isCapacityFull={lobby.isCapacityFull}
            remainingSlots={lobby.remainingSlots}
            removedNotice={lobby.removedNotice}
            registrationData={lobby.registrationData}
            currentUser={currentUser}
            onRegistrationFieldChange={lobby.changeRegistrationField}
            onNicknameChange={lobby.changeNickname}
            onPasswordChange={lobby.changePassword}
            onSubmit={lobby.join}
            onDismissRemovedNotice={lobby.dismissRemovedNotice}
          />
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
    </AppFrame>
  );
}
