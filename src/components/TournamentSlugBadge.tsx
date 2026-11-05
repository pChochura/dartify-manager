'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Copy, Check, Share2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface TournamentSlugBadgeProps {
  slug: string;
  tournamentName?: string;
  showShareButton?: boolean;
  shareType?: 'join' | 'public';
  shareUrl?: string;
  className?: string;
}

/**
 * Universal tournament identifier & quick-share component.
 * Displays the tournament slug in font-mono with 1-click copy feedback
 * and optional native Web Share / direct link copy.
 */
export function TournamentSlugBadge({
  slug,
  tournamentName,
  showShareButton = false,
  shareType = 'join',
  shareUrl,
  className,
}: TournamentSlugBadgeProps) {
  const t = useTranslations('Tournament.slugBadge');
  const [copiedSlug, setCopiedSlug] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopySlug = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(slug);
      setCopiedSlug(true);
      setTimeout(() => setCopiedSlug(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const fallbackPath = shareType === 'public' ? `/tournaments/${slug}` : `/join/${slug}`;
    const fullUrl = shareUrl || `${origin}${fallbackPath}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: tournamentName || 'Dartify',
          url: fullUrl,
        });
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className={cn('inline-flex items-center gap-1.5 flex-wrap', className)}>
      {/* Tournament Identifier / Slug Pill */}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleCopySlug}
        className="h-8 px-2.5 rounded-xl border-border/40 bg-muted/20 hover:bg-muted/35 hover:text-foreground hover:border-border/60 text-muted-foreground font-mono font-normal gap-1.5 text-xs select-none group shrink-0 active:scale-[0.98]"
        title={copiedSlug ? t('slugCopied') : t('copySlug')}
        aria-label={copiedSlug ? t('slugCopied') : t('copySlug')}
      >
        <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-muted-foreground/80">
          {t('identifierLabel')}:
        </span>
        <span className="font-bold text-foreground truncate max-w-[170px] sm:max-w-xs">
          {slug}
        </span>
        {copiedSlug ? (
          <>
            <Check className="size-3.5 text-emerald-400 shrink-0" />
            <span className="text-[10px] font-sans font-semibold text-emerald-400 hidden xs:inline">
              {t('slugCopied')}
            </span>
          </>
        ) : (
          <Copy className="size-3.5 text-muted-foreground/70 shrink-0 group-hover:text-foreground transition-colors" />
        )}
      </Button>

      {/* Share / Copy Link Button */}
      {showShareButton && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleShare}
          className="h-8 px-2.5 rounded-xl border-border/40 bg-muted/20 hover:bg-muted/35 hover:text-foreground hover:border-border/60 text-muted-foreground font-semibold gap-1.5 text-xs select-none shrink-0 active:scale-[0.98]"
          title={copiedLink ? t('linkCopied') : t('copyLink')}
          aria-label={copiedLink ? t('linkCopied') : t('copyLink')}
        >
          {copiedLink ? (
            <>
              <Check className="size-3.5 text-emerald-400 shrink-0" />
              <span className="text-emerald-400">{t('linkCopied')}</span>
            </>
          ) : (
            <>
              <Share2 className="size-3.5 text-muted-foreground/70 shrink-0" />
              <span>{t('share')}</span>
            </>
          )}
        </Button>
      )}
    </div>
  );
}
