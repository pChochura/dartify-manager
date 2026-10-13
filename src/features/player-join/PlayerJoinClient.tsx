'use client';

import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { AppFrame, AppHeader, BrandLink, PageContainer } from '@/components/AppLayout';
import { JoinedLobbyView } from './JoinedLobbyView';
import { LobbyDialogs } from './LobbyDialogs';
import { RegistrationView } from './RegistrationView';
import type { Translator } from './model';
import { usePlayerLobby } from './usePlayerLobby';
import type { PlayerRow, TournamentRow } from '@/types/rows';

interface PlayerJoinClientProps {
  tournament: TournamentRow;
  players: PlayerRow[];
  currentUser?: { id: string; nickname?: string | null } | null;
}

const KNOWN_MODES = ['501', '301', '701', 'cricket'];

export function PlayerJoinClient({ tournament, players, currentUser }: PlayerJoinClientProps) {
  const t = useTranslations('PlayerJoin') as unknown as Translator;
  const tTourn = useTranslations('Tournament') as unknown as Translator;
  const tCommon = useTranslations('Common') as unknown as Translator;

  const lobby = usePlayerLobby({
    tournament,
    players,
    initialNickname: currentUser?.nickname,
    currentUser,
    translateError: (code) => t(`errors.${code}`),
  });

  const modeLabel = KNOWN_MODES.includes(tournament.game_mode)
    ? tTourn(`modes.${tournament.game_mode}`)
    : tournament.game_mode;

  return (
    <AppFrame>
      <AppHeader brand={<BrandLink label={tCommon('appName')} />}>
        <LanguageSwitcher />
      </AppHeader>

      <PageContainer width="max-w-5xl" className="gap-6 py-6 sm:py-10">
        {lobby.storedPlayer ? (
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
          />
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
