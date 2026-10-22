'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Users,
  Clock,
  Settings,
  ExternalLink,
  Trash2,
  AlertCircle,
  Building2,
  MapPin,
  Globe,
  ImageIcon,
  Shield,
  CheckCircle2,
  UserX,
  Loader2,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import {
  removeClubMemberAction,
  deleteClubAction,
  updateClubAction,
} from '@/app/clubs/actions';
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
  const searchParams = useSearchParams();

  const initialTab =
    (searchParams?.get('tab') as 'members' | 'requests' | 'settings') || 'members';
  const [activeTab, setActiveTab] = useState<'members' | 'requests' | 'settings'>(initialTab);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<{ id: string; name: string } | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Settings tab form states
  const [name, setName] = useState(club.name);
  const [slug, setSlug] = useState(club.slug);
  const [description, setDescription] = useState(club.description ?? '');
  const [city, setCity] = useState(club.city ?? '');
  const [address, setAddress] = useState(club.address ?? '');
  const [website, setWebsite] = useState(club.website ?? '');
  const [logoUrl, setLogoUrl] = useState(club.logoUrl ?? '');
  const [requiresApproval, setRequiresApproval] = useState(club.requiresApproval);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const handleConfirmRemoveMember = async (membershipId: string) => {
    setRemovingId(membershipId);
    setError(null);
    try {
      const res = await removeClubMemberAction(club.id, membershipId, club.slug);
      if (res?.error) {
        setError(res.error);
      } else {
        setMemberToRemove(null);
      }
    } catch {
      setError('unexpectedError');
    } finally {
      setRemovingId(null);
    }
  };

  const handleUpdateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsError(null);
    setSettingsSuccess(false);

    const formData = new FormData();
    formData.append('name', name);
    if (slug) formData.append('slug', slug);
    if (description) formData.append('description', description);
    if (city) formData.append('city', city);
    if (address) formData.append('address', address);
    if (website) formData.append('website', website);
    if (logoUrl) formData.append('logoUrl', logoUrl);
    formData.append('requiresApproval', String(requiresApproval));

    try {
      const res = await updateClubAction(club.id, formData);
      if (res?.error) {
        setSettingsError(res.error);
      } else {
        setSettingsSuccess(true);
        setTimeout(() => setSettingsSuccess(false), 3500);
        router.refresh();
      }
    } catch {
      setSettingsError('unexpectedError');
    } finally {
      setSavingSettings(false);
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
    <div className="flex flex-col gap-6 w-full">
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
        <div className="flex items-center justify-between border-b border-border/40 pb-4 min-w-0">
          <TabsList className="bg-transparent border-0 p-0 h-auto gap-1.5 max-w-full overflow-x-auto no-scrollbar justify-start">
            <TabsTrigger
              value="members"
              className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-8 px-3 gap-1.5 border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/60"
            >
              <Users className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
              <span>{t('tabs.members')}</span>
              <span className="font-mono text-[11px] text-muted-foreground/70 group-data-[state=active]:text-primary group-data-[state=active]:font-bold">
                ({members.length})
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="requests"
              className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-8 px-3 gap-1.5 border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/60"
            >
              <Clock className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
              <span>{t('tabs.requests')}</span>
              {pendingRequests.length > 0 && (
                <span className="font-mono text-[11px] text-amber-700 dark:text-amber-300 font-bold">
                  ({pendingRequests.length})
                </span>
              )}
            </TabsTrigger>

            <TabsTrigger
              value="settings"
              className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-8 px-3 gap-1.5 border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/60"
            >
              <Settings className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
              <span>{t('tabs.settings')}</span>
            </TabsTrigger>
          </TabsList>
        </div>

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
                      onClick={() => setMemberToRemove({ id: m.membershipId, name })}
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
          <div className="flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0 sm:min-h-9">
              <div className="flex items-center gap-2 shrink-0">
                <Settings className="size-5 text-muted-foreground" />
                <h2 className="text-lg font-bold text-foreground">
                  {t('tabs.settings')}
                </h2>
              </div>
              <p className="text-xs text-muted-foreground sm:text-right">
                {t('subtitle')}
              </p>
            </div>

            {settingsError && (
              <div className="flex items-center gap-2 p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs font-semibold">
                <AlertCircle className="size-4 shrink-0" />
                <span>{isKnownClubError(settingsError) ? t(`errors.${settingsError}`) : settingsError}</span>
              </div>
            )}

            {settingsSuccess && (
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-400 font-semibold">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>{t('form.updateSuccess')}</span>
              </div>
            )}

            <div className="rounded-2xl border border-border/50 bg-card/15 backdrop-blur-[2px] p-6 sm:p-8 flex flex-col gap-8 shadow-xs">
              <form onSubmit={handleUpdateClub} className="flex flex-col gap-8">
                {/* Section 1: Overview */}
                <div className="flex flex-col gap-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t('form.nameLabel')} &amp; {t('tabs.settings')}
                  </span>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Club Name */}
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="club-name" className="text-xs font-semibold text-foreground">
                        {t('form.nameLabel')} <span className="text-destructive">*</span>
                      </Label>
                      <div className="relative">
                        <Building2 className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <Input
                          id="club-name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={t('form.namePlaceholder')}
                          required
                          className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-sm"
                        />
                      </div>
                    </div>

                    {/* Slug */}
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="club-slug" className="text-xs font-semibold text-foreground">
                        {t('form.slugLabel')}
                      </Label>
                      <Input
                        id="club-slug"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value.toLowerCase())}
                        placeholder={t('form.slugPlaceholder')}
                        className="h-11 rounded-xl bg-background/35 border-border/70 text-sm font-mono"
                      />
                    </div>

                    {/* City */}
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="club-city" className="text-xs font-semibold text-foreground">
                        {t('form.cityLabel')}
                      </Label>
                      <div className="relative">
                        <MapPin className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <Input
                          id="club-city"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder={t('form.cityPlaceholder')}
                          className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-sm"
                        />
                      </div>
                    </div>

                    {/* Address */}
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="club-address" className="text-xs font-semibold text-foreground">
                        {t('form.addressLabel')}
                      </Label>
                      <Input
                        id="club-address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder={t('form.addressPlaceholder')}
                        className="h-11 rounded-xl bg-background/35 border-border/70 text-sm"
                      />
                    </div>

                    {/* Website */}
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="club-website" className="text-xs font-semibold text-foreground">
                        {t('form.websiteLabel')}
                      </Label>
                      <div className="relative">
                        <Globe className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <Input
                          id="club-website"
                          type="url"
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          placeholder={t('form.websitePlaceholder')}
                          className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-sm"
                        />
                      </div>
                    </div>

                    {/* Logo URL */}
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="club-logo" className="text-xs font-semibold text-foreground">
                        {t('form.logoUrlLabel')}
                      </Label>
                      <div className="relative">
                        <ImageIcon className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <Input
                          id="club-logo"
                          type="url"
                          value={logoUrl}
                          onChange={(e) => setLogoUrl(e.target.value)}
                          placeholder={t('form.logoUrlPlaceholder')}
                          className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="club-desc" className="text-xs font-semibold text-foreground">
                      {t('form.descriptionLabel')}
                    </Label>
                    <textarea
                      id="club-desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t('form.descriptionPlaceholder')}
                      rows={3}
                      className="w-full p-3 rounded-xl bg-background/35 border border-border/70 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                    />
                  </div>

                  {/* Requires Approval toggle pill */}
                  <div className="flex items-center justify-between p-4 rounded-xl border border-border/40 bg-background/20 gap-4">
                    <div className="flex items-center gap-3">
                      <Shield className="size-5 text-primary shrink-0" />
                      <div className="flex flex-col">
                        <span className="text-xs font-semibold text-foreground">
                          {t('form.requiresApprovalLabel')}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {t('form.requiresApprovalDesc')}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={requiresApproval}
                      onClick={() => setRequiresApproval(!requiresApproval)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        requiresApproval ? 'bg-primary' : 'bg-muted'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block size-5 transform rounded-full bg-background shadow-lg ring-0 transition duration-200 ease-in-out ${
                          requiresApproval ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end">
                  <Button
                    type="submit"
                    disabled={savingSettings || !name.trim()}
                    className="h-10 rounded-xl px-6 text-sm font-bold shadow-xs enabled:active:scale-[0.96]"
                  >
                    {savingSettings ? t('form.savingBtn') : t('form.saveBtn')}
                  </Button>
                </div>
              </form>

              {/* Danger Zone: Delete Club */}
              <div className="flex flex-col gap-4 border-t border-border/40 pt-6">
                <span className="text-xs font-bold uppercase tracking-wider text-destructive">
                  {t('deleteClub')}
                </span>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs text-muted-foreground max-w-md leading-relaxed">
                    {t('deleteClubConfirmDesc', { name: club.name })}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={deleting}
                    onClick={() => setShowDeleteDialog(true)}
                    className="h-9 rounded-xl font-bold text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30 shrink-0"
                  >
                    <Trash2 className="size-3.5 mr-1.5" />
                    <span>{t('deleteClubConfirmAction')}</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Remove Member Confirmation Dialog */}
      <Dialog open={Boolean(memberToRemove)} onOpenChange={(open) => !open && setMemberToRemove(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setMemberToRemove(null)}>
            <DialogTitle className="flex items-center gap-2.5 text-destructive">
              <UserX className="size-5 text-destructive shrink-0" />
              <span>{t('membership.removeMemberConfirmTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {memberToRemove
                ? t('membership.removeMemberConfirmDesc', {
                    name: memberToRemove.name,
                    club: club.name,
                  })
                : null}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={Boolean(removingId)}
              onClick={() => setMemberToRemove(null)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={Boolean(removingId)}
              onClick={() => memberToRemove && handleConfirmRemoveMember(memberToRemove.id)}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {removingId ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('membership.removeMemberBtn')}</span>
                </>
              ) : (
                <>
                  <UserX className="size-4" />
                  <span>{t('membership.removeMemberConfirmAction')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
