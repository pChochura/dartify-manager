'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { InlineNotice } from '@/components/InlineNotice';
import { CollapsibleBanner } from '@/components/ui/collapsible-banner';
import { RotateCw } from '@/components/icons';
import { cn } from '@/lib/utils';

export interface NakkaLiveInfoBannerProps {
  className?: string;
  isSyncing?: boolean;
  isEphemeral?: boolean;
  isCompleted?: boolean;
  syncingMessage?: string;
}

export function NakkaLiveInfoBanner({
  className,
  isSyncing = false,
  isEphemeral = false,
  isCompleted = false,
  syncingMessage,
}: NakkaLiveInfoBannerProps) {
  const t = useTranslations('Tournament');

  const bannerText = isEphemeral
    ? isCompleted
      ? t('nakkaEphemeralNoticeCompleted')
      : t('nakkaEphemeralNotice')
    : isCompleted
      ? t('nakkaSyncNoticeCompleted')
      : t('nakkaSyncNotice');

  return (
    <InlineNotice
      tone="information"
      className={cn('shadow-2xs text-xs transition-all duration-200 ease-out', className)}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 w-full transition-all duration-200 ease-out">
        <span>{bannerText}</span>
        <CollapsibleBanner
          open={isSyncing}
          className={cn(
            'shrink-0 sm:self-center transition-[grid-template-rows,opacity,margin] duration-200 ease-out',
            !isSyncing && '-mt-2 sm:mt-0'
          )}
        >
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground shrink-0 sm:self-center">
            <RotateCw className="size-3 text-sky-600 dark:text-sky-400 shrink-0 motion-safe:animate-spin" />
            <span>
              {syncingMessage || t('nakkaSyncingProgress')}
            </span>
          </span>
        </CollapsibleBanner>
      </div>
    </InlineNotice>
  );
}
