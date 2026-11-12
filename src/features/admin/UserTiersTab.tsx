'use client';

import React, { useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
  Search,
  Crown,
  Shield,
  Sparkles,
  Calendar,
  Pencil,
  Clock,
  User,
} from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsBadge } from '@/components/ui/tabs';
import { EmptyState } from '@/components/EmptyState';
import { SetUserTierDialog } from './SetUserTierDialog';
import { setUserTierAction } from '@/app/admin/actions';
import type { AdminUserTierRecord } from '@/application/admin/user-tier-ports';
import type { AccountTier } from '@/domain/entitlements/types';

interface UserTiersTabProps {
  initialUsers: AdminUserTierRecord[];
  onTierUpdated?: (record: AdminUserTierRecord) => void;
  showFeedback: (feedback: { type: 'success' | 'error'; message: string }) => void;
}

type TierFilter = 'all' | AccountTier;

export function UserTiersTab({
  initialUsers,
  onTierUpdated,
  showFeedback,
}: UserTiersTabProps) {
  const t = useTranslations('Admin.userTiers');
  const [users, setUsers] = useState<AdminUserTierRecord[]>(initialUsers);
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [selectedUser, setSelectedUser] = useState<AdminUserTierRecord | null>(null);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // 1. Tier filter
      if (tierFilter !== 'all' && u.tier !== tierFilter) {
        return false;
      }

      // 2. Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const emailMatch = u.email.toLowerCase().includes(q);
        const nameMatch = u.fullName?.toLowerCase().includes(q) ?? false;
        const nickMatch = u.nickname?.toLowerCase().includes(q) ?? false;
        if (!emailMatch && !nameMatch && !nickMatch) {
          return false;
        }
      }

      return true;
    });
  }, [users, tierFilter, searchQuery]);

  const counts = useMemo(() => {
    return {
      all: users.length,
      free: users.filter((u) => u.tier === 'free').length,
      starter: users.filter((u) => u.tier === 'starter').length,
      pro: users.filter((u) => u.tier === 'pro').length,
      enterprise: users.filter((u) => u.tier === 'enterprise').length,
    };
  }, [users]);

  const handleSaveTier = async (userId: string, tier: AccountTier, periodEnd: string | null): Promise<boolean> => {
    try {
      const res = await setUserTierAction({ userId, tier, periodEnd });
      if (res?.error) {
        showFeedback({ type: 'error', message: t('toasts.saveError') });
        return false;
      }

      setUsers((prev) =>
        prev.map((u) => {
          if (u.userId !== userId) return u;
          const updated: AdminUserTierRecord = {
            ...u,
            tier,
            currentPeriodEnd: periodEnd,
            status: 'active',
          };
          onTierUpdated?.(updated);
          return updated;
        })
      );

      showFeedback({ type: 'success', message: t('toasts.saveSuccess') });
      return true;
    } catch {
      showFeedback({ type: 'error', message: t('toasts.saveError') });
      return false;
    }
  };

  const renderTierBadge = (tier: AccountTier) => {
    switch (tier) {
      case 'enterprise':
        return (
          <Badge className="bg-primary/20 text-primary border-primary/30 gap-1 font-semibold text-[11px] h-6 px-2">
            <Sparkles className="size-3" />
            <span>Enterprise</span>
          </Badge>
        );
      case 'pro':
        return (
          <Badge className="bg-primary/15 text-primary border-primary/20 gap-1 font-semibold text-[11px] h-6 px-2">
            <Crown className="size-3" />
            <span>Pro</span>
          </Badge>
        );
      case 'starter':
        return (
          <Badge variant="outline" className="text-foreground border-border/60 gap-1 font-semibold text-[11px] h-6 px-2">
            <Shield className="size-3 text-muted-foreground" />
            <span>Starter</span>
          </Badge>
        );
      case 'free':
      default:
        return (
          <Badge variant="secondary" className="bg-muted/40 text-muted-foreground border-border/30 text-[11px] h-6 px-2">
            <span>Free</span>
          </Badge>
        );
    }
  };

  const renderValidityText = (record: AdminUserTierRecord) => {
    if (record.tier === 'free' || !record.currentPeriodEnd) {
      return (
        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Clock className="size-3.5 text-muted-foreground/70" />
          {t('validity.permanent')}
        </span>
      );
    }

    const endDate = new Date(record.currentPeriodEnd);
    const now = new Date();
    const formattedDate = endDate.toLocaleDateString();

    if (endDate.getTime() < now.getTime()) {
      return (
        <span className="text-xs text-destructive font-medium flex items-center gap-1.5">
          <Calendar className="size-3.5 text-destructive" />
          {t('validity.expired', { date: formattedDate })}
        </span>
      );
    }

    return (
      <span className="text-xs text-foreground font-medium flex items-center gap-1.5">
        <Calendar className="size-3.5 text-primary" />
        {t('validity.expiresOn', { date: formattedDate })}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Search & Tier Filter Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Tier Filter Pills (Tier 2) */}
        <Tabs
          value={tierFilter}
          onValueChange={(val) => setTierFilter(val as TierFilter)}
          className="w-full sm:w-auto min-w-0"
        >
          <TabsList
            size="sm"
            className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center justify-start gap-1.5 p-0 bg-transparent border-0"
          >
            <TabsTrigger value="all" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
              <span>{t('filterAll')}</span>
              <TabsBadge>{counts.all}</TabsBadge>
            </TabsTrigger>
            <TabsTrigger value="free" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
              <span>{t('filterFree')}</span>
              <TabsBadge>{counts.free}</TabsBadge>
            </TabsTrigger>
            <TabsTrigger value="starter" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
              <span>{t('filterStarter')}</span>
              <TabsBadge>{counts.starter}</TabsBadge>
            </TabsTrigger>
            <TabsTrigger value="pro" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
              <span>{t('filterPro')}</span>
              <TabsBadge>{counts.pro}</TabsBadge>
            </TabsTrigger>
            <TabsTrigger value="enterprise" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
              <span>{t('filterEnterprise')}</span>
              <TabsBadge>{counts.enterprise}</TabsBadge>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Search Input */}
        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="size-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="h-9 pl-8 text-xs bg-card"
          />
        </div>
      </div>

      {/* Users Table / List */}
      {filteredUsers.length === 0 ? (
        <EmptyState
          title={t('empty')}
          description={t('subtitle')}
          icon={<User className="size-6 text-muted-foreground" />}
        />
      ) : (
        <div className="rounded-xl border border-border/40 bg-card overflow-hidden divide-y divide-border/40">
          {/* Header Row (Desktop) */}
          <div className="hidden md:grid md:grid-cols-12 gap-4 px-4 py-3 bg-muted/20 text-xs font-semibold text-muted-foreground">
            <div className="col-span-5">{t('table.user')}</div>
            <div className="col-span-2">{t('table.role')}</div>
            <div className="col-span-2">{t('table.currentTier')}</div>
            <div className="col-span-2">{t('table.validity')}</div>
            <div className="col-span-1 text-right">{t('table.actions')}</div>
          </div>

          {/* User Rows */}
          {filteredUsers.map((u) => {
            const displayName = u.fullName || u.nickname || u.email.split('@')[0];
            return (
              <div
                key={u.userId}
                className="flex flex-col md:grid md:grid-cols-12 gap-3 md:gap-4 p-4 items-start md:items-center hover:bg-muted/15 transition-colors"
              >
                {/* User Info */}
                <div className="md:col-span-5 flex items-center gap-3 min-w-0 w-full">
                  <div className="size-9 rounded-full bg-muted/40 border border-border/40 flex items-center justify-center font-bold text-xs text-foreground shrink-0 overflow-hidden">
                    {u.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={u.avatarUrl} alt="" className="size-full object-cover" />
                    ) : (
                      displayName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-xs text-foreground truncate">
                      {displayName}
                    </span>
                    <span className="text-[11px] text-muted-foreground truncate">
                      {u.email}
                    </span>
                  </div>
                </div>

                {/* Role */}
                <div className="md:col-span-2 flex items-center gap-1.5">
                  <Badge variant="outline" className="text-[10px] h-5 px-1.5 uppercase font-mono">
                    {u.role}
                  </Badge>
                  {u.organizerStatus === 'approved' && (
                    <Badge variant="secondary" className="text-[10px] h-5 px-1.5 text-emerald-400 bg-emerald-500/10 border-emerald-500/20">
                      Organizer
                    </Badge>
                  )}
                </div>

                {/* Tier Badge */}
                <div className="md:col-span-2 flex items-center">
                  {renderTierBadge(u.tier)}
                </div>

                {/* Validity Period */}
                <div className="md:col-span-2 flex items-center">
                  {renderValidityText(u)}
                </div>

                {/* Actions */}
                <div className="md:col-span-1 flex items-center justify-end w-full md:w-auto">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedUser(u)}
                    className="h-8 px-2.5 text-xs font-medium gap-1.5"
                  >
                    <Pencil className="size-3.5 text-muted-foreground" />
                    <span>{t('setTier')}</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Set User Tier Dialog */}
      <SetUserTierDialog
        user={selectedUser}
        isOpen={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        onSave={handleSaveTier}
      />
    </div>
  );
}
