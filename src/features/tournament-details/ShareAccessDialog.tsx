'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { KeyRound } from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from '@/components/ui/dialog';
import { TournamentPasswordInfoBox } from '@/features/tournament-details/TournamentPasswordInfoBox';
import { TournamentQRCodeCard } from '@/features/sharing/TournamentQRCodeCard';
import { TournamentVisibilityBadgeToggle } from '@/features/tournament-details/TournamentVisibilityBadgeToggle';
import { TournamentSlugBadge } from '@/components/TournamentSlugBadge';

export interface ShareAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournamentId: string;
  tournamentName: string;
  tournamentPassword?: string | null;
  publicSlug?: string | null;
  isPrivate?: boolean;
}

export function ShareAccessDialog({
  open,
  onOpenChange,
  tournamentId,
  tournamentName,
  tournamentPassword,
  publicSlug,
  isPrivate = false,
}: ShareAccessDialogProps) {
  const t = useTranslations('Tournament.boardMonitor');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader onClose={() => onOpenChange(false)}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <KeyRound className="size-4 text-primary" />
            </div>
            <div className="flex flex-col min-w-0">
              <DialogTitle className="truncate">
                {t('shareAccessTitle')}
              </DialogTitle>
              <span className="text-xs text-muted-foreground truncate mt-0.5">
                {t('shareAccessSubtitle')}
              </span>
            </div>
          </div>
        </DialogHeader>

        <DialogBody className="gap-5 p-5">
          {/* Visibility and Public Slug strip */}
          <div className="p-3.5 rounded-xl border border-border/40 bg-card/25 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Status:
              </span>
              <TournamentVisibilityBadgeToggle
                tournamentId={tournamentId}
                isPrivate={isPrivate}
              />
            </div>
            {publicSlug && (
              <div className="flex items-center gap-2">
                <TournamentSlugBadge
                  slug={publicSlug}
                  tournamentName={tournamentName}
                  showShareButton={true}
                  shareType="join"
                />
              </div>
            )}
          </div>

          {/* Tournament Password Box */}
          <div className="flex flex-col gap-2">
            <TournamentPasswordInfoBox
              tournamentId={tournamentId}
              initialPassword={tournamentPassword ?? ''}
            />
          </div>

          {/* QR Code & Printable Poster */}
          {publicSlug && (
            <div className="flex flex-col gap-2">
              <TournamentQRCodeCard
                slug={publicSlug}
                tournamentName={tournamentName}
              />
            </div>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
