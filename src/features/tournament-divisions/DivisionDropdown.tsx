'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronDown } from '@/components/icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import type { DivisionItem } from './DivisionSwitcherBar';
import { cn } from '@/lib/utils';

export interface DivisionDropdownProps {
  currentTournamentId: string;
  divisions: DivisionItem[];
  className?: string;
}

export function DivisionDropdown({
  currentTournamentId,
  divisions,
  className,
}: DivisionDropdownProps) {
  const t = useTranslations('Tournament.divisions');
  const tMonitor = useTranslations('Tournament.boardMonitor');

  const currentDiv = divisions.find((d) => d.id === currentTournamentId);

  const getDivisionName = (div: DivisionItem | undefined) => {
    if (!div) return t('divisionOpen');
    const semantic = resolveDivisionSemanticKey(div.division_name);
    if (semantic === 'open') return t('divisionOpen');
    if (semantic === 'women') return t('divisionWomen');
    if (semantic === 'juniors') return t('divisionJuniors');
    if (semantic === 'lucky_loser' || div.is_consolation) return t('divisionLuckyLoser');
    return div.division_name || (div.parent_tournament_id ? div.name : t('divisionOpen'));
  };

  const currentName = getDivisionName(currentDiv);

  if (divisions.length <= 1) {
    if (!currentDiv?.division_name) return null;
    return (
      <Badge
        variant="outline"
        className={cn(
          'h-7 px-2 text-[11px] font-semibold border-primary/30 bg-primary/10 text-primary rounded-lg shrink-0 max-w-[140px] sm:max-w-none',
          className
        )}
      >
        <span className="truncate">{currentName}</span>
      </Badge>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            'h-8 px-2 sm:px-2.5 rounded-lg border-border/50 bg-card/40 text-foreground font-semibold text-xs gap-1.5 hover:bg-card/70 shrink-0 cursor-pointer min-w-0 max-w-full',
            className
          )}
        >
          <span
            className={cn(
              'size-1.5 rounded-full shrink-0',
              currentDiv?.status === 'in_progress'
                ? 'bg-emerald-500'
                : currentDiv?.status === 'completed'
                ? 'bg-muted-foreground'
                : 'bg-primary'
            )}
          />
          <span className="truncate max-w-[130px] sm:max-w-[180px]">{currentName}</span>
          <ChevronDown className="size-3 text-muted-foreground shrink-0" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-56 p-1 rounded-xl">
        <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-2 py-1">
          {tMonitor('divisionDropdownLabel')}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {divisions.map((div) => {
          const isActive = div.id === currentTournamentId;
          const name = getDivisionName(div);

          return (
            <DropdownMenuItem key={div.id} asChild className="cursor-pointer">
              <Link
                href={`/dashboard/tournaments/${div.id}`}
                className={cn(
                  'flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium',
                  isActive ? 'bg-primary/10 text-primary font-bold' : 'text-foreground'
                )}
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className={cn(
                      'size-1.5 rounded-full shrink-0',
                      div.status === 'in_progress'
                        ? 'bg-emerald-500'
                        : div.status === 'completed'
                        ? 'bg-muted-foreground'
                        : 'bg-primary/70'
                    )}
                  />
                  <span className="truncate">{name}</span>
                </div>

                {div.assigned_boards && div.assigned_boards.length > 0 ? (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    #{div.assigned_boards.join(', #')}
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground/60 italic">
                    {t('sharedShort')}
                  </span>
                )}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
