'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Shield, Plus, ArrowRight } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TournamentCard } from '@/components/TournamentCard';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createLeagueAction } from '@/app/leagues/actions';
import type { League } from '@/domain/league/types';

interface Props {
  leagues: League[];
  userId?: string;
}

export function OrganizerLeaguesSection({ leagues }: Props) {
  const router = useRouter();
  const t = useTranslations('Leagues');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [currentLeagues, setCurrentLeagues] = useState<League[]>(leagues);

  useEffect(() => {
    setCurrentLeagues(leagues);
  }, [leagues]);

  const handleOpenDialog = (open: boolean) => {
    if (open) {
      setError(null);
    }
    setCreateDialogOpen(open);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append('name', name.trim());
      if (description.trim()) {
        fd.append('description', description.trim());
      }

      const res = await createLeagueAction(fd);
      setIsSubmitting(false);

      if (res.ok && res.league) {
        setCreateDialogOpen(false);
        setName('');
        setDescription('');
        setCurrentLeagues((prev) => [res.league, ...prev.filter((l) => l.id !== res.league.id)]);
        router.refresh();
      } else {
        setError(res.error || 'Failed to create league');
      }
    } catch (err: unknown) {
      setIsSubmitting(false);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Top action row */}
      <div className="flex items-center justify-between gap-4 min-w-0 sm:h-9">
        <div className="flex items-center gap-2 shrink-0">
          <Shield className="size-5 text-muted-foreground" />
          <h2 className="text-lg font-bold">{t('yourLeagues')}</h2>
          <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-xs font-mono font-semibold text-muted-foreground">
            {currentLeagues.length}
          </span>
        </div>
      </div>

      {/* Leagues grid with Ghost Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {currentLeagues.map((league) => (
          <TournamentCard
            key={league.id}
            href={`/leagues/${league.slug}`}
            title={league.name}
            status={
              <StatusBadge tone="positive">
                {league.format === 'circuit' ? t('formatCircuit') : t('formatRoundRobin')}
              </StatusBadge>
            }
            metadata={
              <div className="flex flex-col gap-1 w-full">
                {league.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {league.description}
                  </p>
                )}
                <span className="font-mono text-[11px] text-muted-foreground/75">
                  /{league.slug}
                </span>
              </div>
            }
            actions={
              <Button
                asChild
                size="sm"
                className="rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
              >
                <Link href={`/leagues/${league.slug}`}>
                  <span>{t('viewStandings')}</span>
                  <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                </Link>
              </Button>
            }
          />
        ))}

        {/* Ghost Card to create a new league */}
        <button
          type="button"
          onClick={() => handleOpenDialog(true)}
          className="flex min-h-[200px] flex-col items-center justify-center gap-3.5 rounded-xl border-2 border-dashed border-border/60 bg-muted/10 hover:bg-muted/20 hover:border-primary/50 transition-all p-6 text-center group cursor-pointer w-full"
        >
          <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 group-hover:border-primary/40 group-hover:bg-primary/10 flex items-center justify-center transition-colors">
            <Plus className="size-6 text-muted-foreground group-hover:text-primary transition-colors" />
          </div>
          <div className="flex flex-col gap-1 items-center">
            <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
              {t('createLeague')}
            </span>
            <span className="text-xs text-muted-foreground max-w-xs leading-relaxed text-center">
              {t('createLeagueGhostDesc')}
            </span>
          </div>
        </button>
      </div>

      {/* Quick Create League Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={handleOpenDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('createLeague')}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreate} className="flex flex-col gap-4 py-2">
            {error && (
              <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive font-medium">
                {error}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="league-name">{t('leagueNameLabel')}</Label>
              <Input
                id="league-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('leagueNamePlaceholder')}
                required
                disabled={isSubmitting}
                autoFocus
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="league-desc">{t('leagueDescLabel')}</Label>
              <Input
                id="league-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('leagueDescPlaceholder')}
                disabled={isSubmitting}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateDialogOpen(false)}
                disabled={isSubmitting}
              >
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={isSubmitting || !name.trim()}>
                {isSubmitting ? t('creating') : t('createLeague')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
