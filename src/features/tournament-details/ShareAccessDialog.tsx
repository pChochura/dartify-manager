'use client';

import React, { useState, useRef, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { QRCodeSVG } from 'qrcode.react';
import {
  KeyRound,
  Copy,
  Check,
  ExternalLink,
  Download,
  Eye,
  EyeOff,
  RotateCcw,
  Lock,
  Loader2,
  AlertTriangle,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { TournamentVisibilityBadgeToggle } from '@/features/tournament-details/TournamentVisibilityBadgeToggle';
import { useShareOrigin } from '@/features/sharing/useShareOrigin';
import { downloadTournamentPoster } from '@/lib/browser/tournament-poster';
import { updateTournamentPasswordAction } from '@/app/dashboard/tournaments/actions';
import {
  createTournamentAuthToken,
  generateTournamentPassword,
  isValidTournamentPassword,
} from '@/domain/tournament/password';
import { rememberTournamentDevice } from '@/lib/browser/tournament-auth-storage';

export interface ShareAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournamentId: string;
  tournamentName: string;
  tournamentPassword?: string | null;
  publicSlug?: string | null;
  isPrivate?: boolean;
}

export function ShareAccessDialog({
  open,
  onOpenChange,
  tournamentId,
  tournamentName,
  tournamentPassword,
  publicSlug,
  isPrivate = false,
}: ShareAccessDialogProps) {
  const t = useTranslations('Tournament.shareAccessDialog');
  const tQr = useTranslations('Tournament.qrCode');
  const tPasswordBox = useTranslations('Tournament.passwordBox');
  const tCommon = useTranslations('Common');

  const { effectiveOrigin } = useShareOrigin();
  const qrContainerRef = useRef<HTMLDivElement>(null);

  const [password, setPassword] = useState<string>(tournamentPassword || '');
  const [revealedPassword, setRevealedPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [copiedJoin, setCopiedJoin] = useState(false);
  const [copiedBracket, setCopiedBracket] = useState(false);

  // Password change modal state
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const slug = publicSlug || tournamentId;
  const joinUrl = effectiveOrigin ? `${effectiveOrigin}/join/${slug}` : `/join/${slug}`;
  const bracketUrl = effectiveOrigin ? `${effectiveOrigin}/tournaments/${slug}` : `/tournaments/${slug}`;

  const handleCopy = async (text: string, type: 'join' | 'bracket') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'join') {
        setCopiedJoin(true);
        setTimeout(() => setCopiedJoin(false), 2000);
      } else {
        setCopiedBracket(true);
        setTimeout(() => setCopiedBracket(false), 2000);
      }
    } catch {
      // ignore
    }
  };

  const handleCopyPassword = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadPoster = () => {
    const qrSvg = qrContainerRef.current?.querySelector('svg');
    if (!qrSvg) return;

    downloadTournamentPoster({
      slug,
      joinUrl,
      qrSvg,
      labels: {
        officialTitle: tQr('posterOfficialTitle'),
        tournamentName,
        scanInstruction: tQr('posterScanInstruction'),
        nicknameInstruction: tQr('posterNicknameInstruction'),
      },
    });
  };

  const handleOpenPasswordDialog = () => {
    setNewPasswordInput(password || generateTournamentPassword());
    setPasswordError(null);
    setIsPasswordDialogOpen(true);
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = newPasswordInput.trim().toUpperCase();

    if (!isValidTournamentPassword(candidate)) {
      setPasswordError(tPasswordBox('invalidLengthError', { fallback: 'Password must be at least 2 characters.' }));
      return;
    }

    setPasswordError(null);
    startTransition(async () => {
      try {
        const res = await updateTournamentPasswordAction(tournamentId, candidate);
        if (res.success && res.newPassword) {
          setPassword(res.newPassword);
          const expectedToken = createTournamentAuthToken(tournamentId, res.newPassword);
          rememberTournamentDevice(tournamentId, expectedToken);
          setIsPasswordDialogOpen(false);
        } else {
          setPasswordError(res.error || tPasswordBox('updateError'));
        }
      } catch {
        setPasswordError(tPasswordBox('updateError'));
      }
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent size="lg" className="p-0 overflow-hidden">
          <DialogHeader
            icon={<KeyRound className="size-5 text-muted-foreground shrink-0" />}
            title={t('title')}
            description={tournamentName}
            onClose={() => onOpenChange(false)}
          />

          <DialogBody className="p-0 gap-0">
            <div className="grid grid-cols-1 md:grid-cols-12 overflow-y-auto max-h-[75dvh] stylized-scrollbar">
              {/* Left Column: Access Controls & Share Links */}
              <div className="md:col-span-7 flex flex-col divide-y divide-border/40 border-b md:border-b-0 md:border-r border-border/40">
                {/* Access & Security */}
                <div className="p-4 sm:p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('accessSectionTitle')}
                    </span>
                    <TournamentVisibilityBadgeToggle
                      tournamentId={tournamentId}
                      isPrivate={isPrivate}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <Lock className="size-3.5 text-muted-foreground" />
                        <span>{t('passwordLabel')}</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleOpenPasswordDialog}
                        className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                      >
                        {t('changePassword')}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-border/40 bg-muted/20">
                      <span className="font-mono font-bold text-sm tracking-wider text-foreground select-all">
                        {password ? (revealedPassword ? password : '••••••••') : '----'}
                      </span>
                      <div className="flex items-center gap-1">
                        {password && (
                          <IconButton
                            label={revealedPassword ? tCommon('dismiss') : tCommon('clear')}
                            size="sm"
                            onClick={() => setRevealedPassword(!revealedPassword)}
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                          >
                            {revealedPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                          </IconButton>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={!password}
                          onClick={handleCopyPassword}
                          className="h-8 px-2.5 text-xs font-semibold rounded-lg text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer"
                        >
                          {copiedPassword ? (
                            <>
                              <Check className="size-3.5 text-emerald-500" />
                              <span className="text-emerald-500 font-sans">{t('passwordCopied')}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" />
                              <span className="font-sans">{t('copyPassword')}</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-normal">
                      {t('passwordHelp')}
                    </p>
                  </div>
                </div>

                {/* Sharing Links */}
                <div className="p-4 sm:p-5 flex flex-col gap-4">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('linksSectionTitle')}
                  </span>

                  {/* Player Registration Link */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      {t('playerJoinLabel')}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <div className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-border/40 bg-muted/20 font-mono text-xs text-foreground truncate select-all h-9 flex items-center">
                        {joinUrl}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopy(joinUrl, 'join')}
                        className="h-9 px-3 text-xs font-semibold rounded-xl gap-1.5 shrink-0"
                      >
                        {copiedJoin ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                        <span>{copiedJoin ? t('copied') : t('copyLink')}</span>
                      </Button>
                      <a
                        href={joinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/30 shrink-0"
                        title={t('openLink')}
                      >
                        <ExternalLink className="size-4" />
                      </a>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-normal">
                      {t('playerJoinHelp')}
                    </p>
                  </div>

                  {/* Live Tournament Bracket Link */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      {t('publicBracketLabel')}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <div className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-border/40 bg-muted/20 font-mono text-xs text-foreground truncate select-all h-9 flex items-center">
                        {bracketUrl}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopy(bracketUrl, 'bracket')}
                        className="h-9 px-3 text-xs font-semibold rounded-xl gap-1.5 shrink-0"
                      >
                        {copiedBracket ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                        <span>{copiedBracket ? t('copied') : t('copyLink')}</span>
                      </Button>
                      <a
                        href={bracketUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/30 shrink-0"
                        title={t('openLink')}
                      >
                        <ExternalLink className="size-4" />
                      </a>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-normal">
                      {t('publicBracketHelp')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column: QR Code & Printable Flyer */}
              <div className="md:col-span-5 bg-muted/10 p-5 flex flex-col items-center justify-between text-center gap-5">
                <div className="flex flex-col items-center gap-1">
                  <span className="font-bold text-sm text-foreground">
                    {t('qrTitle')}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t('qrSubtitle')}
                  </span>
                </div>

                <div
                  ref={qrContainerRef}
                  className="p-3.5 bg-white rounded-2xl shadow-xs border border-border/40 flex items-center justify-center"
                >
                  <QRCodeSVG
                    value={joinUrl}
                    size={160}
                    level="H"
                    includeMargin={false}
                    bgColor="#ffffff"
                    fgColor="#09090b"
                  />
                </div>

                <div className="w-full flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDownloadPoster}
                    className="w-full h-9 rounded-xl font-semibold gap-1.5 text-xs bg-background/80 hover:bg-background border-border/60"
                  >
                    <Download className="size-3.5" />
                    <span>{t('downloadPoster')}</span>
                  </Button>
                  <span className="font-mono text-[11px] text-muted-foreground truncate select-all px-1">
                    {joinUrl}
                  </span>
                </div>
              </div>
            </div>
          </DialogBody>

          <DialogFooter className="px-5 py-3 border-t border-border/40 bg-muted/10 shrink-0 flex items-center justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Change Sub-Dialog */}
      <Dialog open={isPasswordDialogOpen} onOpenChange={(open) => !open && !isPending && setIsPasswordDialogOpen(false)}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<KeyRound />}
            title={tPasswordBox('changeDialogTitle')}
            onClose={() => setIsPasswordDialogOpen(false)}
          />

          <form onSubmit={handleSavePassword} className="flex flex-col flex-1 min-h-0">
            <DialogBody className="gap-3.5">
              <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-start gap-2.5 text-xs text-muted-foreground">
                <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-500" />
                <span className="leading-snug">
                  {tPasswordBox('revokeWarning')}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="share-access-new-password" className="text-xs font-semibold text-foreground">
                  {tPasswordBox('newPasswordLabel')}
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    id="share-access-new-password"
                    type="text"
                    autoFocus
                    disabled={isPending}
                    value={newPasswordInput}
                    onChange={(e) => {
                      setNewPasswordInput(e.target.value.toUpperCase());
                      if (passwordError) setPasswordError(null);
                    }}
                    placeholder="DART-XXXX"
                    className="font-mono font-bold tracking-wider uppercase h-10 rounded-xl text-sm"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => {
                      setNewPasswordInput(generateTournamentPassword());
                      if (passwordError) setPasswordError(null);
                    }}
                    className="h-10 px-3 rounded-xl border-border/50 text-xs font-semibold gap-1.5 shrink-0"
                    title={tPasswordBox('generateRandom')}
                  >
                    <RotateCcw className="size-3.5 text-muted-foreground" />
                    <span className="hidden sm:inline">{tPasswordBox('generateRandom')}</span>
                  </Button>
                </div>
              </div>

              {passwordError && (
                <p className="text-xs font-semibold text-destructive">{passwordError}</p>
              )}
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setIsPasswordDialogOpen(false)}
              >
                {tPasswordBox('cancelBtn')}
              </Button>

              <Button
                type="submit"
                variant="default"
                disabled={isPending || !newPasswordInput.trim()}
              >
                {isPending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>{tCommon('saving')}</span>
                  </>
                ) : (
                  <span>{tPasswordBox('saveBtn')}</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
