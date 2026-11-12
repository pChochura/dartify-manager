'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Award, Loader2, Sparkles, X } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TooltipGuide } from '@/components/ui/tooltip';
import { CollapsibleBanner } from '@/components/ui/collapsible-banner';
import { claimGuestEntryAction } from '@/app/join/actions';
import { useTranslations } from 'next-intl';

interface Props {
  existingTournamentSlugs: string[];
}

interface StoredGuestEntry {
  slug: string;
  playerId: string;
}

export function ClaimGuestBanner({ existingTournamentSlugs }: Props) {
  const router = useRouter();
  const t = useTranslations('PlayerDashboard');
  const [candidates, setCandidates] = useState<StoredGuestEntry[]>([]);
  const [isClaiming, setIsClaiming] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const existingSlugsSet = new Set(existingTournamentSlugs);
      const found: StoredGuestEntry[] = [];
      const keysToRemove: string[] = [];

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('dartify_player_id_')) {
          const slug = key.replace('dartify_player_id_', '');
          const playerId = localStorage.getItem(key);

          // If the player's dashboard already contains this tournament,
          // it's already part of the user's account. Clean up stale key and do not show banner.
          if (existingSlugsSet.has(slug)) {
            keysToRemove.push(key);
            continue;
          }

          if (playerId) {
            found.push({ slug, playerId });
          }
        }
      }

      for (const k of keysToRemove) {
        localStorage.removeItem(k);
      }

      setCandidates(found);
    } catch {
      // localStorage may fail in private mode
    }
  }, [existingTournamentSlugs]);

  if (candidates.length === 0) {
    return null;
  }

  const handleClaim = async (entry: StoredGuestEntry) => {
    setIsClaiming(entry.playerId);
    try {
      const res = await claimGuestEntryAction(entry.playerId);
      // Remove from localStorage whether newly claimed or already claimed
      localStorage.removeItem(`dartify_player_id_${entry.slug}`);
      setCandidates((prev) => prev.filter((c) => c.playerId !== entry.playerId));
      if (res?.success && typeof window !== 'undefined') {
        router.replace(window.location.pathname);
      }
    } catch {
      localStorage.removeItem(`dartify_player_id_${entry.slug}`);
      setCandidates((prev) => prev.filter((c) => c.playerId !== entry.playerId));
    } finally {
      setIsClaiming(null);
    }
  };

  return (
    <CollapsibleBanner open={!dismissed}>
      <div className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/10 p-3.5 sm:p-4 text-foreground mb-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Sparkles className="size-5 text-muted-foreground shrink-0 mt-0.5" />
          <div className="flex flex-col gap-0.5">
            <h4 className="text-xs sm:text-sm font-bold text-foreground">
              {t('claim.foundGuestEntriesTitle')}
            </h4>
            <p className="text-[11px] sm:text-xs text-muted-foreground leading-relaxed">
              {t('claim.foundGuestEntriesDesc', { count: candidates.length })}
            </p>
          </div>
        </div>
        <TooltipGuide content={t('claim.dismiss')}>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setDismissed(true)}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 size-7 rounded-lg hover:bg-white/5 active:scale-[0.96]"
            aria-label={t('claim.dismiss')}
          >
            <X className="size-4" />
          </Button>
        </TooltipGuide>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {candidates.map((entry) => (
          <Button
            key={entry.playerId}
            type="button"
            size="sm"
            onClick={() => handleClaim(entry)}
            disabled={isClaiming === entry.playerId}
            celebrateOnClick
            className="h-8 rounded-xl text-xs font-semibold gap-1.5 shadow-sm enabled:active:scale-[0.96]"
          >
            {isClaiming === entry.playerId ? (
              <Loader2 className="size-3.5 motion-safe:animate-spin" />
            ) : (
              <Award className="size-3.5" />
            )}
            <span>{t('claim.claimButton', { slug: entry.slug })}</span>
          </Button>
        ))}
      </div>
    </div>
    </CollapsibleBanner>
  );
}
