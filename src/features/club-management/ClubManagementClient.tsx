'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  Shield,
  CheckCircle2,
  UserX,
  Loader2,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ImageUploadField } from '@/components/ui/image-upload-field';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabsBadge } from '@/components/ui/tabs';
import { useTabQueryState } from '@/hooks/useTabQueryState';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/EmptyState';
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

  const [currentClub, setCurrentClub] = useState(club);
  const [localMembers, setLocalMembers] = useState(members);

  useEffect(() => {
    setCurrentClub(club);
  }, [club]);

  useEffect(() => {
    setLocalMembers(members);
  }, [members]);

  const [activeTab, setActiveTab] = useTabQueryState<'members' | 'requests' | 'settings'>({
    defaultValue: 'members',
    validTabs: ['members', 'requests', 'settings'],
  });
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
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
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
    const memberTarget = localMembers.find((m) => m.membershipId === membershipId);
    setMemberToRemove(null);
    setRemovingId(membershipId);
    setError(null);

    // Optimistically remove member immediately
    setLocalMembers((prev) => prev.filter((m) => m.membershipId !== membershipId));

    try {
      const res = await removeClubMemberAction(currentClub.id, membershipId, currentClub.slug);
      if (res?.error) {
        if (memberTarget) {
          setLocalMembers((prev) => [...prev, memberTarget]);
        }
        setError(res.error);
      }
    } catch {
      if (memberTarget) {
        setLocalMembers((prev) => [...prev, memberTarget]);
      }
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
    if (logoFile) {
      formData.append('logoFile', logoFile);
    }
    if (removeLogo) {
      formData.append('removeLogo', 'true');
    } else if (logoUrl) {
      formData.append('logoUrl', logoUrl);
    }
    formData.append('requiresApproval', String(requiresApproval));

    try {
      const res = await updateClubAction(club.id, formData);
      if (res?.error) {
        setSettingsError(res.error);
      } else {
        setCurrentClub((prev) => ({
          ...prev,
          name,
          city: city || null,
          address: address || null,
          website: website || null,
          requiresApproval,
        }));
        setSettingsSuccess(true);
        setTimeout(() => setSettingsSuccess(false), 3500);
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
        router.replace('/dashboard/clubs');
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
          {currentClub.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentClub.logoUrl}
              alt={currentClub.name}
              className="size-14 rounded-2xl object-cover bg-muted/20 border border-border/40 shrink-0"
            />
          ) : (
            <div className="size-14 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center font-extrabold text-xl text-foreground shrink-0">
              {currentClub.name.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="flex flex-col min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground truncate">
              {currentClub.name}
            </h1>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {currentClub.city && <span>{currentClub.city} • </span>}
              <span className="font-mono">{t('membersCount', { count: localMembers.length })}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button asChild variant="outline" className="h-9 rounded-xl text-xs font-semibold gap-1.5 border-border/50">
            <Link href={`/clubs/${currentClub.slug}`} target="_blank">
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

      {/* Tier 1 Underline Navigation Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'members' | 'requests' | 'settings')}
        className="flex flex-col gap-6 w-full"
      >
        <TabsList variant="line">
          <TabsTrigger value="members">
            <Users className="size-4" />
            <span>{t('tabs.members')}</span>
            <TabsBadge>{localMembers.length}</TabsBadge>
          </TabsTrigger>

          <TabsTrigger value="requests">
            <Clock className="size-4" />
            <span>{t('tabs.requests')}</span>
            {pendingRequests.length > 0 && (
              <TabsBadge className="bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold">
                {pendingRequests.length}
              </TabsBadge>
            )}
          </TabsTrigger>

          <TabsTrigger value="settings">
            <Settings className="size-4" />
            <span>{t('tabs.settings')}</span>
          </TabsTrigger>
        </TabsList>

        {/* Members Tab */}
        <TabsContent value="members" className="outline-none mt-0">
          {localMembers.length === 0 ? (
            <EmptyState
              icon={<Users />}
              title={t('membership.emptyMembersTitle')}
              description={t('membership.emptyMembersDesc')}
            />
          ) : (
            <div className="flex flex-col divide-y divide-border/40 rounded-2xl bg-card border border-border/40 overflow-hidden shadow-xs">
              {localMembers.map((m) => {
                const name = m.fullName || m.nickname || 'Dart Player';
                const initial = name.charAt(0).toUpperCase();
                const isRemoving = removingId === m.membershipId;

                return (
                  <div
                    key={m.membershipId}
                    className="flex items-center justify-between p-3.5 sm:p-4 gap-3 sm:gap-4 hover:bg-muted/10 transition-colors"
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
                      variant="outline"
                      size="sm"
                      disabled={isRemoving}
                      onClick={() => setMemberToRemove({ id: m.membershipId, name })}
                      className="h-8 rounded-xl px-2.5 text-xs text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/10 border-border/50 shrink-0"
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
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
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

                    {/* Logo Image Upload */}
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <ImageUploadField
                        id="club-logo-settings"
                        label={t('form.logoUrlLabel')}
                        value={club.logoUrl}
                        aspectRatio="square"
                        disabled={savingSettings}
                        onChange={(file, preview) => {
                          setLogoFile(file);
                          setLogoUrl(preview ?? '');
                          setRemoveLogo(preview === null);
                        }}
                        onRemove={() => {
                          setLogoFile(null);
                          setLogoUrl('');
                          setRemoveLogo(true);
                        }}
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="club-desc" className="text-xs font-semibold text-foreground">
                      {t('form.descriptionLabel')}
                    </Label>
                    <Textarea
                      id="club-desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t('form.descriptionPlaceholder')}
                      rows={3}
                    />
                  </div>

                  {/* Requires Approval toggle card */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setRequiresApproval(!requiresApproval)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setRequiresApproval(!requiresApproval);
                      }
                    }}
                    className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-border/40 bg-card/50 hover:bg-muted/20 hover:border-border/60 transition-colors cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-3">
                      <Shield className="size-4 text-primary shrink-0" />
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs sm:text-sm font-semibold text-foreground">
                          {t('form.requiresApprovalLabel')}
                        </span>
                        <span className="text-[11px] sm:text-xs text-muted-foreground leading-relaxed">
                          {t('form.requiresApprovalDesc')}
                        </span>
                      </div>
                    </div>
                    <Checkbox
                      checked={requiresApproval}
                      onCheckedChange={(checked) => setRequiresApproval(Boolean(checked))}
                      className="size-5 rounded-full shrink-0"
                      aria-label={t('form.requiresApprovalLabel')}
                    />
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
        <DialogContent size="sm">
          <DialogHeader
            icon={<UserX />}
            title={t('membership.removeMemberConfirmTitle')}
            description={
              memberToRemove
                ? t('membership.removeMemberConfirmDesc', {
                    name: memberToRemove.name,
                    club: club.name,
                  })
                : undefined
            }
            onClose={() => setMemberToRemove(null)}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={Boolean(removingId)}
              onClick={() => setMemberToRemove(null)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="default"
              disabled={Boolean(removingId)}
              onClick={() => memberToRemove && handleConfirmRemoveMember(memberToRemove.id)}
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
        <DialogContent size="sm">
          <DialogHeader
            icon={<Trash2 />}
            title={t('deleteClubConfirmTitle')}
            description={t('deleteClubConfirmDesc', { name: club.name })}
            onClose={() => setShowDeleteDialog(false)}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setShowDeleteDialog(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="default"
              disabled={deleting}
              onClick={handleDeleteClub}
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
