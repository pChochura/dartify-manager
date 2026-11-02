'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { KeyRound } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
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
  const tCommon = useTranslations('Common');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" className="p-0 overflow-hidden">
        <DialogHeader
          icon={<KeyRound className="size-5 text-muted-foreground shrink-0" />}
          title={t('shareAccessTitle')}
          description={t('shareAccessSubtitle')}
          onClose={() => onOpenChange(false)}
        />

        <DialogBody className="p-0 gap-0 divide-y divide-border/40 overflow-y-auto max-h-[70dvh] stylized-scrollbar">
          {/* Section 1: Visibility & Public Slug strip */}
          <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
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

          {/* Section 2: Tournament Password */}
          <div className="p-4 sm:p-5 flex flex-col">
            <TournamentPasswordInfoBox
              tournamentId={tournamentId}
              initialPassword={tournamentPassword ?? ''}
              className="border-0 bg-transparent p-0 rounded-none shadow-none backdrop-blur-none"
            />
          </div>

          {/* Section 3: QR Code & Printable Poster */}
          {publicSlug && (
            <div className="p-4 sm:p-5 flex flex-col">
              <TournamentQRCodeCard
                slug={publicSlug}
                tournamentName={tournamentName}
                className="border-0 bg-transparent rounded-none shadow-none backdrop-blur-none"
              />
            </div>
          )}
        </DialogBody>

        <DialogFooter className="px-5 py-3.5 border-t border-border/40 bg-muted/10 shrink-0 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
          >
            {tCommon('close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
