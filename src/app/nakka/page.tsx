'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { parseAnyNakkaResource } from '@/domain/integrations/nakka/mapper';
import { Target, ArrowRight, Info } from '@/components/icons';
import { InlineNotice } from '@/components/InlineNotice';

export default function NakkaLauncherPage() {
  const router = useRouter();
  const t = useTranslations('NakkaViewer');
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = parseAnyNakkaResource(urlInput);
    if (!parsed) {
      setError(t('invalidUrl'));
      return;
    }

    router.push(`/nakka/${encodeURIComponent(parsed.id)}`);
  };

  return (
    <AppFrame>
      <AppHeader context={t('headerContext')} backHref="/join">
        <div />
      </AppHeader>

      <PageContainer width="max-w-xl" className="py-12 gap-6">
        <div className="flex flex-col gap-2 text-center items-center">
          <div className="size-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-2">
            <Target className="size-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
            {t('title')}
          </h1>
          <p className="text-sm text-muted-foreground max-w-md">
            {t('description')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t('placeholder')}
              className="h-11 rounded-xl text-sm bg-card border-border/60 flex-1 font-mono"
              autoFocus
            />
            <Button type="submit" size="default" className="h-11 px-6 rounded-xl font-bold gap-2 shrink-0">
              <span>{t('openBtn')}</span>
              <ArrowRight className="size-4" />
            </Button>
          </div>

          {error && (
            <InlineNotice tone="error">
              {error}
            </InlineNotice>
          )}

          <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
            <Info className="size-3.5 text-muted-foreground/70 shrink-0" />
            <span>{t('noAccountNotice')}</span>
          </div>
        </form>
      </PageContainer>
    </AppFrame>
  );
}
