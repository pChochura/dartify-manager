'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Globe, Lock } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { updateTournamentVisibilityAction } from '@/app/dashboard/tournaments/actions';

interface TournamentVisibilityBadgeToggleProps {
  tournamentId: string;
  isPrivate: boolean;
}

/** Status-row pill showing the current visibility; clicking it switches between public and private. */
export function TournamentVisibilityBadgeToggle({ tournamentId, isPrivate }: TournamentVisibilityBadgeToggleProps) {
  const t = useTranslations('Tournament');
  const router = useRouter();
  const [value, setValue] = useState(isPrivate);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState(false);

  const handleToggle = () => {
    const previous = value;
    setValue(!previous);
    setError(false);
    startTransition(async () => {
      const res = await updateTournamentVisibilityAction(tournamentId, !previous);
      if (!res.success) {
        setValue(previous);
        setError(true);
        return;
      }
      router.refresh();
    });
  };

  const Icon = value ? Lock : Globe;
  const title = error
    ? t('visibilityUpdateFailed')
    : value
      ? t('visibilityPrivateDesc')
      : t('visibilityPublicDesc');

  return (
    <Button
      type="button"
      variant="outline"
      size="xs"
      onClick={handleToggle}
      disabled={isPending}
      title={title}
      aria-label={`${t('visibilityLabel')}: ${value ? t('visibilityPrivate') : t('visibilityPublic')}`}
      className={cn(
        'h-6 px-2.5 rounded-lg border text-xs font-mono gap-1.5 shrink-0',
        error && 'border-destructive/40 bg-destructive/10 text-destructive',
        !error && value && 'border-amber-500/30 bg-amber-500/10 text-amber-400 hover:bg-amber-500/15',
        !error && !value && 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
      )}
    >
      <Icon className="size-3 shrink-0" />
      <span className="whitespace-nowrap">{value ? t('visibilityPrivate') : t('visibilityPublic')}</span>
    </Button>
  );
}
