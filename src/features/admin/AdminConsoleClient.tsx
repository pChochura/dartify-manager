'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Shield,
  CheckCircle2,
  AlertCircle,
  Clock,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Loader2,
  Check,
  X,
  Sliders,
  Crown,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsBadge } from '@/components/ui/tabs';
import { EmptyState } from '@/components/EmptyState';
import { useNotificationInbox } from '@/hooks/useNotificationInbox';
import { subscribeToAllOrganizerApplications, subscribeToFeatureFlags } from '@/lib/supabase/realtime';
import { reviewOrganizerApplicationAction, updateFeatureFlagAction } from '@/app/admin/actions';
import type { OrganizerApplicationRecord } from '@/application/admin/organizer-application-ports';
import type { AdminUserTierRecord } from '@/application/admin/user-tier-ports';
import type { FeatureFlag } from '@/domain/feature-flags/types';
import { UserTiersTab } from './UserTiersTab';
import { cn } from '@/lib/utils';

type AdminSection = 'applications' | 'feature_flags' | 'subscriptions';
type ApplicationTab = 'pending' | 'approved' | 'all';

function parseUrlState(): { section: AdminSection; tab: ApplicationTab } {
  if (typeof window === 'undefined') {
    return { section: 'applications', tab: 'pending' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawSection = params.get('section');
  const section: AdminSection =
    rawSection === 'feature_flags'
      ? 'feature_flags'
      : rawSection === 'subscriptions'
        ? 'subscriptions'
        : 'applications';
  const rawTab = params.get('tab');
  const tab: ApplicationTab = rawTab === 'approved' || rawTab === 'all' ? rawTab : 'pending';
  return { section, tab };
}

interface AdminConsoleClientProps {
  initialApplications: OrganizerApplicationRecord[];
  initialFeatureFlags?: FeatureFlag[];
  initialUserTiers?: AdminUserTierRecord[];
}

export function AdminConsoleClient({
  initialApplications,
  initialFeatureFlags = [],
  initialUserTiers = [],
}: AdminConsoleClientProps) {
  const t = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const searchParams = useSearchParams();
  const { addNotification } = useNotificationInbox();

  const initialUrlState = useMemo(() => {
    if (typeof window !== 'undefined') {
      return parseUrlState();
    }
    const rawSection = searchParams?.get('section');
    const section: AdminSection =
      rawSection === 'feature_flags'
        ? 'feature_flags'
        : rawSection === 'subscriptions'
          ? 'subscriptions'
          : 'applications';
    const rawTab = searchParams?.get('tab');
    const tab: ApplicationTab = rawTab === 'approved' || rawTab === 'all' ? rawTab : 'pending';
    return { section, tab };
  }, [searchParams]);

  const [adminSection, setAdminSectionState] = useState<AdminSection>(initialUrlState.section);
  const [applications, setApplications] = useState<OrganizerApplicationRecord[]>(initialApplications);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlag[]>(initialFeatureFlags);
  const [userTiers, setUserTiers] = useState<AdminUserTierRecord[]>(initialUserTiers);
  const [activeTab, setActiveTabState] = useState<ApplicationTab>(initialUrlState.tab);

  const updateUrl = useCallback((section: AdminSection, tab: ApplicationTab) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);

    if (section === 'feature_flags') {
      url.searchParams.set('section', 'feature_flags');
      url.searchParams.delete('tab');
    } else if (section === 'subscriptions') {
      url.searchParams.set('section', 'subscriptions');
      url.searchParams.delete('tab');
    } else {
      url.searchParams.delete('section');
      if (tab === 'pending') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', tab);
      }
    }

    const newUrl = `${url.pathname}${url.search}${url.hash}`;
    const nextState = {
      ...(typeof window.history.state === 'object' && window.history.state !== null ? window.history.state : {}),
      dartifyTab: true,
      section,
      tab,
    };

    window.history.replaceState(nextState, '', newUrl);
  }, []);

  const handleSectionChange = useCallback(
    (newSection: AdminSection) => {
      setAdminSectionState(newSection);
      updateUrl(newSection, activeTab);
    },
    [activeTab, updateUrl]
  );

  const handleTabChange = useCallback(
    (newTab: ApplicationTab) => {
      setActiveTabState(newTab);
      updateUrl(adminSection, newTab);
    },
    [adminSection, updateUrl]
  );

  // Clean up any extraneous 'tab' query param when on feature_flags
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('section') === 'feature_flags' && params.has('tab')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('tab');
      window.history.replaceState({ ...window.history.state, dartifyTab: true }, '', url.pathname + url.search);
    }
  }, []);

  // Listen to browser back/forward navigation (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const { section, tab } = parseUrlState();
      setAdminSectionState(section);
      setActiveTabState(tab);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Review states
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [rejectModalApp, setRejectModalApp] = useState<OrganizerApplicationRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [updatingFlagKey, setUpdatingFlagKey] = useState<string | null>(null);

  // Realtime subscription for incoming organizer applications
  useEffect(() => {
    const unsubscribe = subscribeToAllOrganizerApplications({
      onInsert: (newApp) => {
        addNotification({
          type: 'system',
          title: t('notifications.newApplicationTitle'),
          message: t('notifications.newApplicationDesc', { venue: newApp.venue_name }),
          actionUrl: '/admin',
          actionLabel: t('notifications.reviewAction'),
        });
        const mapped: OrganizerApplicationRecord = {
          id: newApp.id,
          userId: newApp.user_id,
          venueName: newApp.venue_name,
          city: newApp.city,
          phone: newApp.phone,
          notes: newApp.notes,
          status: newApp.status as OrganizerApplicationRecord['status'],
          rejectionReason: newApp.rejection_reason,
          createdAt: newApp.created_at,
          reviewedAt: newApp.reviewed_at,
          reviewedBy: newApp.reviewed_by,
        };
        setApplications((prev) => [mapped, ...prev.filter((a) => a.id !== newApp.id)]);
      },
    });

    return unsubscribe;
  }, [addNotification, t]);

  // Realtime subscription for feature flags
  useEffect(() => {
    const unsubscribe = subscribeToFeatureFlags((updatedRow) => {
      setFeatureFlags((prev) =>
        prev.map((f) =>
          f.id === updatedRow.id
            ? {
                ...f,
                enabled: updatedRow.enabled,
                name: updatedRow.name,
                description: updatedRow.description,
                updatedAt: updatedRow.updated_at,
              }
            : f
        )
      );
    });

    return unsubscribe;
  }, []);

  const handleToggleFlag = async (key: string, nextEnabled: boolean) => {
    setUpdatingFlagKey(key);
    setFeedback(null);

    // Optimistic update
    setFeatureFlags((prev) =>
      prev.map((f) => (f.id === key ? { ...f, enabled: nextEnabled } : f))
    );

    try {
      const res = await updateFeatureFlagAction(key, nextEnabled);
      if (res?.error) {
        // Rollback
        setFeatureFlags((prev) =>
          prev.map((f) => (f.id === key ? { ...f, enabled: !nextEnabled } : f))
        );
        setFeedback({ type: 'error', message: t('featureFlags.toasts.error') });
      } else {
        setFeedback({ type: 'success', message: t('featureFlags.toasts.updatedSuccess') });
        setTimeout(() => setFeedback(null), 3000);
      }
    } catch {
      setFeatureFlags((prev) =>
        prev.map((f) => (f.id === key ? { ...f, enabled: !nextEnabled } : f))
      );
      setFeedback({ type: 'error', message: t('featureFlags.toasts.error') });
    } finally {
      setUpdatingFlagKey(null);
    }
  };

  const pendingCount = applications.filter((a) => a.status === 'pending').length;
  const approvedCount = applications.filter((a) => a.status === 'approved').length;

  const filteredApplications = applications.filter((app) => {
    if (activeTab === 'pending') return app.status === 'pending';
    if (activeTab === 'approved') return app.status === 'approved';
    return true;
  });

  const handleApprove = async (application: OrganizerApplicationRecord) => {
    setActionLoadingId(application.id);
    setFeedback(null);

    const formData = new FormData();
    formData.append('applicationId', application.id);
    formData.append('decision', 'approved');

    try {
      const res = await reviewOrganizerApplicationAction(formData);
      if (res?.error) {
        setFeedback({ type: 'error', message: t('toasts.error') });
      } else {
        setApplications((prev) =>
          prev.map((a) => (a.id === application.id ? { ...a, status: 'approved' } : a))
        );
        setFeedback({ type: 'success', message: t('toasts.approvedSuccess') });

        addNotification({
          type: 'system',
          title: t('notifications.approvedTitle'),
          message: t('notifications.approvedDesc', { venue: application.venueName }),
          actionUrl: '/admin',
        });

        setTimeout(() => setFeedback(null), 3000);
      }
    } catch {
      setFeedback({ type: 'error', message: t('toasts.error') });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rejectModalApp) return;

    setActionLoadingId(rejectModalApp.id);
    setFeedback(null);

    const formData = new FormData();
    formData.append('applicationId', rejectModalApp.id);
    formData.append('decision', 'rejected');
    if (rejectionReason.trim()) {
      formData.append('reason', rejectionReason.trim());
    }

    try {
      const res = await reviewOrganizerApplicationAction(formData);
      if (res?.error) {
        setFeedback({ type: 'error', message: t('toasts.error') });
      } else {
        setApplications((prev) =>
          prev.map((a) =>
            a.id === rejectModalApp.id
              ? { ...a, status: 'rejected', rejectionReason: rejectionReason.trim() || null }
              : a
          )
        );
        setFeedback({ type: 'success', message: t('toasts.rejectedSuccess') });
        addNotification({
          type: 'system',
          title: t('notifications.rejectedTitle'),
          message: t('notifications.rejectedDesc', { venue: rejectModalApp.venueName }),
          actionUrl: '/admin',
        });
        setRejectModalApp(null);
        setRejectionReason('');
        setTimeout(() => setFeedback(null), 3000);
      }
    } catch {
      setFeedback({ type: 'error', message: t('toasts.error') });
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6 min-w-0 max-w-full w-full">
      {/* Tier 1 Navigation Tabs: Applications vs Feature Flags */}
      <Tabs
        value={adminSection}
        onValueChange={(val) => handleSectionChange(val as AdminSection)}
        className="w-full"
      >
        <TabsList variant="line" className="w-full border-b border-border/40 gap-6">
          <TabsTrigger value="applications" className="py-2.5 sm:py-3 text-sm gap-2">
            <Shield className="size-4" />
            <span>{t('sections.applications')}</span>
            {pendingCount > 0 && <TabsBadge>{pendingCount}</TabsBadge>}
          </TabsTrigger>
          <TabsTrigger value="subscriptions" className="py-2.5 sm:py-3 text-sm gap-2">
            <Crown className="size-4" />
            <span>{t('sections.userTiers')}</span>
            <TabsBadge>{userTiers.length}</TabsBadge>
          </TabsTrigger>
          <TabsTrigger value="feature_flags" className="py-2.5 sm:py-3 text-sm gap-2">
            <Sliders className="size-4" />
            <span>{t('sections.featureFlags')}</span>
            <TabsBadge>{featureFlags.filter((f) => f.enabled).length}</TabsBadge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {adminSection === 'applications' && (
        <>
          {/* Tier 2 Filter Tabs */}
          <Tabs
            value={activeTab}
            onValueChange={(val) => handleTabChange(val as 'pending' | 'approved' | 'all')}
            className="w-full min-w-0 max-w-full"
          >
        <TabsList
          size="sm"
          className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center justify-start gap-1.5 p-0 bg-transparent border-0"
        >
          <TabsTrigger value="pending" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
            <Clock className="size-3.5" />
            <span>{t('tabs.pending')}</span>
            <TabsBadge>{pendingCount}</TabsBadge>
          </TabsTrigger>
          <TabsTrigger value="approved" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
            <CheckCircle2 className="size-3.5" />
            <span>{t('tabs.approved')}</span>
            <TabsBadge>{approvedCount}</TabsBadge>
          </TabsTrigger>
          <TabsTrigger value="all" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
            <span>{t('tabs.all')}</span>
            <TabsBadge>{applications.length}</TabsBadge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Applications List */}
      {filteredApplications.length === 0 ? (
        <EmptyState
          icon={<Shield />}
          title={
            activeTab === 'pending'
              ? t('emptyPending')
              : activeTab === 'approved'
              ? t('emptyApproved')
              : t('emptyAll')
          }
        />
      ) : (
        <div className="flex flex-col divide-y divide-border/40 rounded-2xl border border-border/40 bg-card/15 overflow-hidden">
          {filteredApplications.map((app) => {
            const isLoading = actionLoadingId === app.id;
            const dateStr = new Date(app.createdAt).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={app.id}
                className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:bg-card/30 transition-colors"
              >
                {/* Details Column */}
                <div className="flex flex-col gap-3 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-foreground truncate">
                      {app.venueName}
                    </h3>

                    {/* Status Badge */}
                    {app.status === 'pending' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                        <Clock className="size-3" />
                        <span>{t('status.pending')}</span>
                      </span>
                    )}
                    {app.status === 'approved' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                        <CheckCircle2 className="size-3" />
                        <span>{t('status.approved')}</span>
                      </span>
                    )}
                    {app.status === 'rejected' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-destructive/10 text-destructive border border-destructive/30">
                        <AlertCircle className="size-3" />
                        <span>{t('status.rejected')}</span>
                      </span>
                    )}
                  </div>

                  {/* Metadata Chips */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                    {app.applicant?.email && (
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="size-3.5 text-primary shrink-0" />
                        <span>{app.applicant.email}</span>
                        {app.applicant.nickname && (
                          <span className="text-[11px] text-muted-foreground/80">
                            ({app.applicant.nickname})
                          </span>
                        )}
                      </div>
                    )}

                    {app.city && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="size-3.5 shrink-0" />
                        <span>{app.city}</span>
                      </div>
                    )}

                    {app.phone && (
                      <div className="flex items-center gap-1.5 font-mono">
                        <Phone className="size-3.5 shrink-0" />
                        <span>{app.phone}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5">
                      <Calendar className="size-3.5 shrink-0" />
                      <span>{dateStr}</span>
                    </div>
                  </div>

                  {/* Application Notes */}
                  {app.notes && (
                    <div className="rounded-xl border border-border/40 bg-muted/20 px-3.5 py-2 text-xs text-foreground/90 leading-relaxed">
                      <span className="font-semibold text-muted-foreground block text-[10px] uppercase tracking-wider mb-0.5">
                        {t('columns.notes')}
                      </span>
                      {app.notes}
                    </div>
                  )}

                  {/* Rejection Reason Notice */}
                  {app.status === 'rejected' && app.rejectionReason && (
                    <p className="text-[11px] text-destructive leading-normal">
                      <span className="font-semibold">{t('columns.rejectionReason')}:</span> {app.rejectionReason}
                    </p>
                  )}
                </div>

                {/* Actions Column */}
                <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
                  {app.status === 'pending' && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isLoading}
                        onClick={() => {
                          setRejectModalApp(app);
                          setRejectionReason('');
                        }}
                        className="h-8 rounded-xl border-border/60 text-xs font-semibold hover:border-destructive hover:text-destructive gap-1.5"
                      >
                        <X className="size-3.5" />
                        <span>{t('actions.reject')}</span>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        disabled={isLoading}
                        onClick={() => handleApprove(app)}
                        className="h-8 rounded-xl text-xs font-semibold gap-1.5 shadow-xs"
                      >
                        {isLoading ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Check className="size-3.5" />
                        )}
                        <span>{t('actions.approve')}</span>
                      </Button>
                    </>
                  )}

                  {app.status === 'rejected' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isLoading}
                      onClick={() => handleApprove(app)}
                      className="h-8 rounded-xl border-border/60 text-xs font-semibold gap-1.5"
                    >
                      {isLoading ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Check className="size-3.5" />
                      )}
                      <span>{t('actions.approve')}</span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Decline Confirmation Dialog */}
      <Dialog open={Boolean(rejectModalApp)} onOpenChange={(open) => !open && setRejectModalApp(null)}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<AlertCircle />}
            title={t('actions.confirmRejectTitle')}
            description={t('actions.confirmRejectDesc', { venue: rejectModalApp?.venueName ?? '' })}
            onClose={() => setRejectModalApp(null)}
          />

          <form onSubmit={handleConfirmReject} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <DialogBody>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="rejectionReason" className="text-xs font-semibold text-foreground">
                  {t('actions.rejectionReasonLabel')}
                </Label>
                <Textarea
                  id="rejectionReason"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder={t('actions.rejectionReasonPlaceholder')}
                  rows={3}
                />
              </div>
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectModalApp(null)}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                variant="default"
              >
                <span>{t('actions.reject')}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
        </>
      )}

      {adminSection === 'feature_flags' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-bold text-foreground">
              {t('featureFlags.title')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t('featureFlags.subtitle')}
            </p>
          </div>

          {featureFlags.length === 0 ? (
            <EmptyState
              icon={<Sliders />}
              title={t('featureFlags.empty')}
            />
          ) : (
            <div className="flex flex-col divide-y divide-border/40 rounded-2xl border border-border/40 bg-card/15 overflow-hidden">
              {featureFlags.map((flag) => {
                const isUpdating = updatingFlagKey === flag.id;
                return (
                  <div
                    key={flag.id}
                    className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-card/30 transition-colors"
                  >
                    <div className="flex flex-col gap-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-base font-bold text-foreground">
                          {flag.name}
                        </span>
                        <code className="text-[11px] font-mono text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-md border border-border/40">
                          {flag.id}
                        </code>
                        {flag.enabled ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                            <CheckCircle2 className="size-3" />
                            <span>{t('featureFlags.enabled')}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-muted/40 text-muted-foreground border border-border/60">
                            <span>{t('featureFlags.disabled')}</span>
                          </span>
                        )}
                      </div>

                      {flag.description && (
                        <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
                          {flag.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-start sm:self-auto">
                      <Button
                        variant={flag.enabled ? 'default' : 'outline'}
                        size="sm"
                        disabled={isUpdating}
                        onClick={() => handleToggleFlag(flag.id, !flag.enabled)}
                        className={cn(
                          'h-9 px-4 rounded-xl font-semibold gap-2 transition-all',
                          flag.enabled
                            ? 'bg-primary-solid text-primary-foreground hover:bg-primary-solid/90'
                            : 'border-border/60 text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {isUpdating ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" />
                            <span>{t('featureFlags.updating')}</span>
                          </>
                        ) : flag.enabled ? (
                          <>
                            <Check className="size-4" />
                            <span>{t('featureFlags.enabled')}</span>
                          </>
                        ) : (
                          <>
                            <X className="size-4" />
                            <span>{t('featureFlags.disabled')}</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {adminSection === 'subscriptions' && (
        <UserTiersTab
          initialUsers={userTiers}
          onTierUpdated={(updated) => {
            setUserTiers((prev) => prev.map((u) => (u.userId === updated.userId ? updated : u)));
          }}
          showFeedback={setFeedback}
        />
      )}

      {/* Floating Feedback Toast (Zero Layout Shift & Center Positioned) */}
      {feedback && (
        <div className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-50 flex justify-center pointer-events-none px-4">
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto w-full max-w-md p-3.5 rounded-2xl bg-card/95 backdrop-blur-xl border border-border/70 shadow-2xl flex items-center justify-between gap-3 animate-in fade-in-0 slide-in-from-bottom-5 duration-200"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
              ) : (
                <AlertCircle className="size-4 text-destructive shrink-0" />
              )}
              <p className="text-xs font-medium text-foreground truncate">
                {feedback.message}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setFeedback(null)}
              className="size-7 rounded-lg text-muted-foreground hover:text-foreground shrink-0"
              aria-label={tCommon('close')}
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
