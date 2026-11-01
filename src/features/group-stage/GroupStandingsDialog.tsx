'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Trophy } from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
} from '@/components/ui/dialog';
import { GroupStandingsView } from './GroupStandingsView';
import type { GroupOverview } from '@/domain/tournament/player-in-play';
import type { MatchRow, PlayerRow, BoardRow } from '@/types/rows';

interface GroupStandingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: GroupOverview[];
  qualifiersPerGroup?: number;
  highlightPlayerId?: string | null;
  defaultGroupNumber?: number | null;
  playerMap?: Map<string, PlayerRow>;
  boardMap?: Map<string, BoardRow>;
  onSelectMatch?: (match: MatchRow) => void;
}

export function GroupStandingsDialog({
  open,
  onOpenChange,
  groups,
  qualifiersPerGroup = 2,
  highlightPlayerId,
  defaultGroupNumber,
  playerMap,
  boardMap,
  onSelectMatch,
}: GroupStandingsDialogProps) {
  const t = useTranslations('GroupStage');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <DialogHeader
          icon={<Trophy />}
          title={t('title')}
          description={t('subtitle')}
          onClose={() => onOpenChange(false)}
        />

        <DialogBody>
          <GroupStandingsView
            groups={groups}
            qualifiersPerGroup={qualifiersPerGroup}
            highlightPlayerId={highlightPlayerId}
            defaultGroupNumber={defaultGroupNumber}
            playerMap={playerMap}
            boardMap={boardMap}
            onSelectMatch={onSelectMatch}
            variant="dialog"
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
