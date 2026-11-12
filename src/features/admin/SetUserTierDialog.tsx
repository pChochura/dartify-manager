'use client';

import React, { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Crown, Shield, Sparkles, Loader2, Check } from '@/components/icons';
import type { AccountTier } from '@/domain/entitlements/types';
import type { AdminUserTierRecord } from '@/application/admin/user-tier-ports';
import { cn } from '@/lib/utils';

interface SetUserTierDialogProps {
  user: AdminUserTierRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (userId: string, tier: AccountTier, periodEnd: string | null) => Promise<boolean>;
}

type DurationOption = '1m' | '3m' | '6m' | '1y' | 'permanent' | 'custom';

export function SetUserTierDialog({
  user,
  isOpen,
  onClose,
  onSave,
}: SetUserTierDialogProps) {
  const t = useTranslations('Admin.userTiers.dialog');
  const [selectedTier, setSelectedTier] = useState<AccountTier>('free');
  const [durationOption, setDurationOption] = useState<DurationOption>('1m');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setSelectedTier(user.tier);
      if (!user.currentPeriodEnd) {
        setDurationOption('permanent');
        setCustomEndDate('');
      } else {
        const endDate = new Date(user.currentPeriodEnd);
        const now = new Date();
        if (endDate > now) {
          // Check roughly against presets
          const diffDays = Math.round((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays >= 25 && diffDays <= 35) {
            setDurationOption('1m');
          } else if (diffDays >= 85 && diffDays <= 95) {
            setDurationOption('3m');
          } else if (diffDays >= 175 && diffDays <= 190) {
            setDurationOption('6m');
          } else if (diffDays >= 360 && diffDays <= 370) {
            setDurationOption('1y');
          } else {
            setDurationOption('custom');
          }
        } else {
          setDurationOption('1m');
        }
        setCustomEndDate(endDate.toISOString().split('T')[0]);
      }
    }
  }, [user]);

  if (!user) return null;

  const calculateTargetPeriodEnd = (): string | null => {
    if (selectedTier === 'free' || durationOption === 'permanent') {
      return null;
    }

    const now = new Date();
    if (durationOption === '1m') {
      now.setMonth(now.getMonth() + 1);
      return now.toISOString();
    }
    if (durationOption === '3m') {
      now.setMonth(now.getMonth() + 3);
      return now.toISOString();
    }
    if (durationOption === '6m') {
      now.setMonth(now.getMonth() + 6);
      return now.toISOString();
    }
    if (durationOption === '1y') {
      now.setFullYear(now.getFullYear() + 1);
      return now.toISOString();
    }
    if (durationOption === 'custom' && customEndDate) {
      const parsed = new Date(customEndDate);
      parsed.setUTCHours(23, 59, 59, 999);
      return parsed.toISOString();
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const periodEnd = calculateTargetPeriodEnd();
      const success = await onSave(user.userId, selectedTier, periodEnd);
      if (success) {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayName = user.fullName || user.nickname || user.email;

  const tierOptions: Array<{ tier: AccountTier; label: string; desc: string; icon: typeof Crown }> = [
    {
      tier: 'free',
      label: 'Free',
      desc: t('freeDesc'),
      icon: Shield,
    },
    {
      tier: 'starter',
      label: 'Starter',
      desc: t('starterDesc'),
      icon: Shield,
    },
    {
      tier: 'pro',
      label: 'Pro',
      desc: t('proDesc'),
      icon: Crown,
    },
    {
      tier: 'enterprise',
      label: 'Enterprise',
      desc: t('enterpriseDesc'),
      icon: Sparkles,
    },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('description', { name: displayName, email: user.email })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <DialogBody className="space-y-4">
            {/* Tier Selector */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-foreground">
                {t('tierLabel')}
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {tierOptions.map((opt) => {
                  const Icon = opt.icon;
                  const isSelected = selectedTier === opt.tier;
                  return (
                    <Button
                      key={opt.tier}
                      type="button"
                      variant="outline"
                      onClick={() => setSelectedTier(opt.tier)}
                      className={cn(
                        'flex flex-col items-start justify-start p-2.5 h-auto rounded-xl border text-left transition-all whitespace-normal',
                        isSelected
                          ? 'border-primary bg-primary/10 shadow-xs hover:bg-primary/15'
                          : 'border-border/40 bg-muted/20 hover:bg-muted/30 hover:border-border/60'
                      )}
                    >
                      <div className="flex items-center justify-between w-full mb-1">
                        <span className="flex items-center gap-1.5 font-bold text-xs text-foreground">
                          <Icon className={cn('size-3.5', isSelected ? 'text-primary' : 'text-muted-foreground')} />
                          {opt.label}
                        </span>
                        {isSelected && <Check className="size-3.5 text-primary" />}
                      </div>
                      <span className="text-[11px] font-normal text-muted-foreground leading-tight">
                        {opt.desc}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Duration Selector (only relevant if not Free tier) */}
            {selectedTier !== 'free' && (
              <div className="space-y-2 pt-2 border-t border-border/40">
                <Label className="text-xs font-semibold text-foreground">
                  {t('durationLabel')}
                </Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: '1m', label: t('duration1Month') },
                      { id: '3m', label: t('duration3Months') },
                      { id: '6m', label: t('duration6Months') },
                      { id: '1y', label: t('duration1Year') },
                      { id: 'permanent', label: t('durationPermanent') },
                      { id: 'custom', label: t('durationCustom') },
                    ] as const
                  ).map((d) => (
                    <Button
                      key={d.id}
                      type="button"
                      variant={durationOption === d.id ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setDurationOption(d.id)}
                      className={cn(
                        'h-8 px-2 rounded-lg text-xs font-medium border text-center transition-all',
                        durationOption === d.id
                          ? 'border-primary bg-primary text-primary-foreground font-semibold shadow-xs'
                          : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/30 hover:text-foreground'
                      )}
                    >
                      {d.label}
                    </Button>
                  ))}
                </div>

                {durationOption === 'custom' && (
                  <div className="pt-2">
                    <Label htmlFor="custom-end-date" className="text-xs text-muted-foreground mb-1 block">
                      {t('endDateLabel')}
                    </Label>
                    <Input
                      id="custom-end-date"
                      type="date"
                      required
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="h-9 text-xs"
                      min={new Date().toISOString().split('T')[0]}
                    />
                  </div>
                )}
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={onClose}
              className="h-9"
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || (durationOption === 'custom' && !customEndDate && selectedTier !== 'free')}
              className="h-9 font-semibold"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin mr-1.5" />
                  <span>{t('saving')}</span>
                </>
              ) : (
                <span>{t('save')}</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
