'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Users,
  Clock,
  Settings,
  Edit3,
  ExternalLink,
  Trash2,
  AlertCircle,
  ArrowLeft,
  UserX,
  Loader2,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { PendingRequestsTab } from './PendingRequestsTab';
import type { Club, ClubMemberView } from '@/domain/club/types';
import { isKnownClubError } from '@/domain/club/validation';
import { removeClubMemberAction, deleteClubAction } from '@/app/clubs/actions';
import { useLocale, useTranslations } from 'next-intl';

interface ClubManagementClientProps {
  club: Club;
  members: ClubMemberView[];
  pendingRequests: ClubMemberView[];
}

export function ClubManagementClient({
  club,
  members,
  pendingRequests,
}: ClubManagementClientProps) {
  const t = useTranslations('Clubs');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'members' | 'requests' | 'settings'>('members');
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const handleRemoveMember = async (membershipId: string, memberName: string) => {
    if (!confirm(`${t('membership.removeMemberBtn')} ${memberName}?`)) return;
    setRemovingId(membershipId);
    setError(null);
    try {
      const res = await removeClubMemberAction(club.id, membershipId, club.slug);
      if (res?.error) {
        setError(res.error);
      }
    } catch {
      setError('unexpectedError');
    } finally {
      setRemovingId(null);
    }
  };

  const handleDeleteClub = async () => {
    setDeleting(true);
    setError(null);
    try {
      const res = await deleteClubAction(club.id);
      if (res?.error) {
        setError(res.error);
        setDeleting(false);
      } else {
        setShowDeleteDialog(false);
        router.push('/dashboard/clubs');
      }
    } catch {
      setError('unexpectedError');
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl w-full mx-auto">
      {/* Back button */}
      <div>
        <Link
          href="/dashboard/clubs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          <span>{t('backToClubs')}</span>
        </Link>
      </div>

      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-6 rounded-3xl bg-card border border-border/40 shadow-xs gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {club.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={club.logoUrl}
              alt={club.name}
              className="size-14 rounded-2xl object-cover bg-muted/20 border border-border/40 shrink-0"
            />
          ) : (
            <div className="size-14 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center font-extrabold text-xl text-foreground shrink-0">
              {club.name.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="flex flex-col min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground truncate">
              {club.name}
            </h1>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {club.city && <span>{club.city} • </span>}
              <span className="font-mono">{t('membersCount', { count: members.length })}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button asChild variant="outline" className="h-9 rounded-xl text-xs font-semibold gap-1.5 border-border/50">
            <Link href={`/clubs/${club.slug}`} target="_blank">
              <ExternalLink className="size-3.5" />
              <span>{t('viewClub')}</span>
            </Link>
          </Button>

          <Button asChild className="h-9 rounded-xl text-xs font-bold gap-1.5 shadow-xs">
            <Link href={`/dashboard/clubs/${club.id}/edit`}>
              <Edit3 className="size-3.5" />
              <span>{t('editClub')}</span>
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs font-semibold">
          <AlertCircle className="size-4 shrink-0" />
          <span>{isKnownClubError(error) ? t(`errors.${error}`) : error}</span>
        </div>
      )}

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'members' | 'requests' | 'settings')}
        className="flex flex-col gap-6 w-full"
      >
        <TabsList className="bg-transparent border-0 p-0 gap-2 mb-6 flex-wrap h-auto">
          <TabsTrigger
            value="members"
            className="h-9 px-4 rounded-xl text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border data-[state=active]:border-border/50 text-muted-foreground hover:text-foreground"
          >
            <Users className="size-3.5 mr-1.5" />
            <span>{t('tabs.members')}</span>
            <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-muted/40 font-mono text-[10px]">
              {members.length}
            </span>
          </TabsTrigger>

          <TabsTrigger
            value="requests"
            className="h-9 px-4 rounded-xl text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border data-[state=active]:border-border/50 text-muted-foreground hover:text-foreground"
          >
            <Clock className="size-3.5 mr-1.5" />
            <span>{t('tabs.requests')}</span>
            {pendingRequests.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold">
                {pendingRequests.length}
              </span>
            )}
          </TabsTrigger>

          <TabsTrigger
            value="settings"
            className="h-9 px-4 rounded-xl text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border data-[state=active]:border-border/50 text-muted-foreground hover:text-foreground"
          >
            <Settings className="size-3.5 mr-1.5" />
            <span>{t('tabs.settings')}</span>
          </TabsTrigger>
        </TabsList>

        {/* Members Tab */}
        <TabsContent value="members" className="outline-none mt-0">
          {members.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-border/60 bg-muted/10 gap-3">
              <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center">
                <Users className="size-6 text-muted-foreground" />
              </div>
              <div className="flex flex-col gap-1 max-w-sm">
                <h3 className="font-bold text-base text-foreground">
                  {t('membership.emptyMembersTitle')}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t('membership.emptyMembersDesc')}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border/40 rounded-2xl bg-card border border-border/40 overflow-hidden shadow-xs">
              {members.map((m) => {
                const name = m.fullName || m.nickname || 'Dart Player';
                const initial = name.charAt(0).toUpperCase();
                const isRemoving = removingId === m.membershipId;

                return (
                  <div
                    key={m.membershipId}
                    className="flex items-center justify-between p-4 gap-4 hover:bg-muted/10 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {m.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.avatarUrl}
                          alt={name}
                          className="size-10 rounded-full object-cover border border-border/40 shrink-0"
                        />
                      ) : (
                        <div className="size-10 rounded-full bg-muted/40 border border-border/40 flex items-center justify-center text-sm font-bold text-foreground shrink-0">
                          {initial}
                        </div>
                      )}

                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            href={`/player/${m.userId}`}
                            className="font-bold text-sm text-foreground hover:text-primary transition-colors truncate"
                          >
                            {name}
                          </Link>
                          {m.nickname && m.nickname !== m.fullName && (
                            <span className="text-xs text-muted-foreground font-mono">
                              @{m.nickname}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {m.decidedAt
                            ? dateFormatter.format(new Date(m.decidedAt))
                            : dateFormatter.format(new Date(m.requestedAt))}
                        </span>
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isRemoving}
                      onClick={() => handleRemoveMember(m.membershipId, name)}
                      className="h-8 rounded-xl px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive shrink-0"
                    >
                      <UserX className="size-3.5 mr-1" />
                      <span>{t('membership.removeMemberBtn')}</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Requests Tab */}
        <TabsContent value="requests" className="outline-none mt-0">
          <PendingRequestsTab
            clubId={club.id}
            clubSlug={club.slug}
            requests={pendingRequests}
          />
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="outline-none mt-0">
          <div className="flex flex-col gap-6 p-6 rounded-3xl bg-card border border-border/40 shadow-xs max-w-xl">
            <div className="flex flex-col gap-1">
              <h3 className="font-bold text-base text-foreground">{t('deleteClub')}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('deleteClubConfirmDesc', { name: club.name })}
              </p>
            </div>

            <div>
              <Button
                variant="outline"
                disabled={deleting}
                onClick={() => setShowDeleteDialog(true)}
                className="h-9 rounded-xl font-bold text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
              >
                <Trash2 className="size-3.5 mr-1.5" />
                <span>{t('deleteClubConfirmAction')}</span>
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Delete Club Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setShowDeleteDialog(false)}>
            <DialogTitle className="flex items-center gap-2.5 text-destructive">
              <Trash2 className="size-5 text-destructive shrink-0" />
              <span>{t('deleteClubConfirmTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('deleteClubConfirmDesc', { name: club.name })}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={() => setShowDeleteDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={handleDeleteClub}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {deleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('deleteClubConfirmAction')}</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  <span>{t('deleteClubConfirmAction')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
