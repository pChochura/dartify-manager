'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Plus, ChevronDown, Trophy, Download, Lock } from '@/components/icons';
import { ImportWholeNakkaTournamentDialog } from '@/features/tournament-import-export/ImportWholeNakkaTournamentDialog';
import { useEntitlements } from '@/hooks/useEntitlements';
import { cn } from '@/lib/utils';

interface CreateTournamentDropdownProps {
  className?: string;
}

export function CreateTournamentDropdown({ className }: CreateTournamentDropdownProps) {
  const t = useTranslations('Dashboard');
  const router = useRouter();
  const [isNakkaOpen, setIsNakkaOpen] = useState(false);
  const { canUse } = useEntitlements();
  const canImportNakka = canUse('nakka_integration');

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            className={cn(
              'h-9 rounded-xl font-bold gap-1.5 shadow-xs px-3.5 enabled:active:scale-[0.97]',
              className
            )}
          >
            <Plus className="size-4" />
            <span>{t('createTournament')}</span>
            <ChevronDown className="size-3.5 opacity-80" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-64 p-1.5">
          <DropdownMenuItem
            onClick={() => router.push('/dashboard/tournaments/new')}
            className="flex items-start gap-2.5 p-2 rounded-lg cursor-pointer"
          >
            <Trophy className="size-4 text-primary shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <span className="font-semibold text-xs text-foreground">
                {t('createManualOption')}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {t('createManualOptionDesc')}
              </span>
            </div>
          </DropdownMenuItem>

          <DropdownMenuItem
            disabled={!canImportNakka}
            onClick={() => {
              if (canImportNakka) {
                setIsNakkaOpen(true);
              }
            }}
            className={cn(
              'flex items-start gap-2.5 p-2 rounded-lg',
              canImportNakka ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
            )}
          >
            {canImportNakka ? (
              <Download className="size-4 text-primary shrink-0 mt-0.5" />
            ) : (
              <Lock className="size-4 text-muted-foreground shrink-0 mt-0.5" />
            )}
            <div className="flex flex-col">
              <span className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                {canImportNakka ? t('importNakkaOption') : t('importNakkaOptionLocked')}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {canImportNakka ? t('importNakkaOptionDesc') : t('importNakkaOptionLockedDesc')}
              </span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ImportWholeNakkaTournamentDialog
        isOpen={isNakkaOpen}
        onClose={() => setIsNakkaOpen(false)}
      />
    </>
  );
}
