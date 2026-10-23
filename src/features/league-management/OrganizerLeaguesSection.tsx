'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Shield, Plus, ArrowRight } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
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
  const t = useTranslations('Leagues');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    const fd = new FormData();
    fd.append('name', name);
    fd.append('description', description);

    const res = await createLeagueAction(fd);
    setIsSubmitting(false);

    if (res.ok) {
      setCreateDialogOpen(false);
      setName('');
      setDescription('');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Top action row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="size-5 text-muted-foreground" />
          <h2 className="text-lg font-bold">{t('yourLeagues')}</h2>
          <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-xs font-mono font-semibold text-muted-foreground">
            {leagues.length}
          </span>
        </div>

        <Button
          size="sm"
          onClick={() => setCreateDialogOpen(true)}
          className="h-9 rounded-xl font-bold gap-1.5 shadow-xs"
        >
          <Plus className="size-4" />
          <span>{t('createLeague')}</span>
        </Button>
      </div>

      {/* Leagues list */}
      {leagues.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {leagues.map((league) => (
            <Card
              key={league.id}
              className="flex flex-col justify-between gap-5 p-5 sm:p-6 rounded-2xl border border-border/50 bg-card/40 hover:bg-card/70 transition-all duration-200"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <StatusBadge tone="positive">
                    {league.format === 'circuit' ? t('formatCircuit') : t('formatRoundRobin')}
                  </StatusBadge>
                  <span className="text-xs text-muted-foreground font-mono">
                    {new Date(league.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <h3 className="text-xl font-bold tracking-tight text-foreground">
                    {league.name}
                  </h3>
                  {league.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                      {league.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border/40">
                <span className="text-xs text-muted-foreground font-medium">
                  /{league.slug}
                </span>
                <Button
                  asChild
                  size="sm"
                  className="h-9 rounded-xl font-semibold gap-1.5 shadow-xs"
                >
                  <Link href={`/leagues/${league.slug}`}>
                    <span>{t('viewStandings')}</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Shield className="size-8 text-muted-foreground" />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
          action={
            <Button
              size="sm"
              onClick={() => setCreateDialogOpen(true)}
              className="h-9 rounded-xl font-bold gap-1.5 shadow-xs"
            >
              <Plus className="size-4" />
              <span>{t('createLeague')}</span>
            </Button>
          }
        />
      )}

      {/* Quick Create League Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('createLeague')}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreate} className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="league-name">{t('leagueNameLabel')}</Label>
              <Input
                id="league-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('leagueNamePlaceholder')}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="league-desc">{t('leagueDescLabel')}</Label>
              <Input
                id="league-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('leagueDescPlaceholder')}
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
