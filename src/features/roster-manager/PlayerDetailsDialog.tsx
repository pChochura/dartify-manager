'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  Phone,
  User,
  UserX,
  Banknote,
  ExternalLink,
  ArrowLeftRight,
  RotateCcw,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import { resolveCheckInStatus, type PlayerCheckInStatus } from '@/domain/tournament/roster';
import type { RosterPlayer, Translator } from './model';
import { SubstitutePlayerDialog } from './SubstitutePlayerDialog';

interface Props {
  t: Translator;
  player: RosterPlayer | null;
  registrationFields: RegistrationFieldDefinition[];
  requiresFee?: boolean;
  entryFeeAmount?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSaving: boolean;
  error: string | null;
  isOpen?: boolean;
  tournamentStatus?: string;
  onRestore?: (playerId: string) => Promise<void>;
  isRestoring?: boolean;
  onSubstitute?: (oldPlayerId: string, newNickname: string) => Promise<boolean>;
  onOpenSubstitute?: (player: RosterPlayer) => void;
  isSubstituting?: boolean;
  substituteError?: string | null;
  isDoubles?: boolean;
  onSave: (
    playerId: string,
    data: {
      nickname?: string;
      registrationData?: Record<string, string | number | boolean>;
      feePaid?: boolean;
      checkInStatus?: string;
      seedNumber?: number | null;
      teamName?: string | null;
      teamPlayer1Name?: string | null;
      teamPlayer2Name?: string | null;
      isUnpaired?: boolean | null;
    }
  ) => Promise<boolean>;
}

export function PlayerDetailsDialog({
  t,
  player,
  registrationFields,
  requiresFee = true,
  entryFeeAmount,
  open,
  onOpenChange,
  isSaving,
  error,
  isOpen = false,
  tournamentStatus,
  onRestore,
  isRestoring = false,
  onSubstitute,
  onOpenSubstitute,
  isSubstituting = false,
  substituteError,
  isDoubles = false,
  onSave,
}: Props) {
  const [nickname, setNickname] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamPlayer1Name, setTeamPlayer1Name] = useState('');
  const [teamPlayer2Name, setTeamPlayer2Name] = useState('');
  const [seedNumber, setSeedNumber] = useState<number | null>(null);
  const [checkInStatus, setCheckInStatus] = useState<PlayerCheckInStatus>('registered');
  const [feePaid, setFeePaid] = useState(false);
  const [regData, setRegData] = useState<Record<string, string | number | boolean>>({});
  const [showSubstituteModal, setShowSubstituteModal] = useState(false);

  const isArchived = Boolean(player?.deleted_at);

  useEffect(() => {
    if (player) {
      setNickname(player.nickname);
      setTeamName(player.team_name || '');
      setTeamPlayer1Name(player.team_player1_name || player.nickname || '');
      setTeamPlayer2Name(player.team_player2_name || '');
      setSeedNumber(player.seed_number ?? null);
      setCheckInStatus(resolveCheckInStatus(player));
      setFeePaid(Boolean(player.fee_paid));
      setRegData(
        player.registration_data && typeof player.registration_data === 'object' && !Array.isArray(player.registration_data)
          ? { ...(player.registration_data as Record<string, string | number | boolean>) }
          : {}
      );
      setShowSubstituteModal(false);
    }
  }, [player]);

  if (!player) return null;

  const handleFieldChange = (fieldId: string, value: string | number | boolean) => {
    setRegData((prev) => ({ ...prev, [fieldId]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isArchived) return;
    await onSave(player.id, {
      nickname: nickname.trim(),
      checkInStatus,
      feePaid,
      registrationData: regData,
      seedNumber,
      teamName: isDoubles ? teamName.trim() || null : undefined,
      teamPlayer1Name: isDoubles ? teamPlayer1Name.trim() || null : undefined,
      teamPlayer2Name: isDoubles ? teamPlayer2Name.trim() || null : undefined,
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        {/* Divided Header */}
        <DialogHeader onClose={() => onOpenChange(false)}>
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <User className="size-5 text-muted-foreground shrink-0" />
            <DialogTitle>
              {t('playerDetails.title') || 'Szczegóły zawodnika'}
            </DialogTitle>
            <Link
              href={`/player/${player.user_id || player.id}`}
              target="_blank"
              rel="noopener noreferrer"
              title={t('playerDetails.viewProfile') || 'Zobacz profil'}
              className="inline-flex items-center gap-1 hover:opacity-80 transition-opacity"
            >
              <Badge variant="outline" className="text-[10px] font-mono rounded-md border-border/50 bg-muted/30 shrink-0 hover:border-primary/50 cursor-pointer">
                <span>{player.user_id ? t('playerDetails.accountLinked') || 'Konto użytkownika' : t('playerDetails.guestPlayer') || 'Gość'}</span>
                <ExternalLink className="size-2.5 ml-1 text-muted-foreground" />
              </Badge>
            </Link>
            {isArchived && (
              <Badge variant="outline" className="text-[10px] font-mono rounded-md border-destructive/40 bg-destructive/10 text-destructive shrink-0">
                {t('roster.archivedBadge') || 'Usunięty'}
              </Badge>
            )}
          </div>
          <DialogDescription>
            {t('playerDetails.desc') || 'Zarządzaj statusem obecności, opłatą i danymi rejestracyjnymi gracza.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
          <DialogBody>
            {/* Archived Notice Banner */}
            {isArchived && (
              <div className="p-3 rounded-xl bg-destructive/5 border border-destructive/20 text-xs text-muted-foreground flex items-center justify-between gap-3">
                <span>{t('playerDetails.archivedPlayerNotice') || 'Ten gracz został usunięty z listy.'}</span>
                {onRestore && isOpen && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isRestoring}
                    onClick={async () => {
                      await onRestore(player.id);
                      onOpenChange(false);
                    }}
                    className="h-7 px-2.5 rounded-lg text-xs font-semibold gap-1.5 shrink-0"
                  >
                    {isRestoring ? <Loader2 className="size-3 animate-spin" /> : <RotateCcw className="size-3" />}
                    <span>{t('playerDetails.restorePlayer') || 'Przywróć'}</span>
                  </Button>
                )}
              </div>
            )}

            {/* Nickname, Team & Seed */}
            {isDoubles && !player.is_unpaired ? (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label htmlFor="player-team-name" className="text-xs font-semibold text-foreground">
                      {t('teamNameLabel') || 'Nazwa drużyny (opcjonalnie)'}
                    </Label>
                    <Input
                      id="player-team-name"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder={t('teamNamePlaceholder') || 'np. Orły'}
                      className="h-10 text-sm font-semibold rounded-xl bg-background/60"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="player-seed" className="text-xs font-semibold text-foreground">
                      {t('playerDetails.seedLabel') || 'Rozstawienie'}
                    </Label>
                    <div className="relative flex items-center">
                      <Input
                        id="player-seed"
                        type="number"
                        min="1"
                        max="128"
                        value={seedNumber ?? ''}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setSeedNumber(Number.isNaN(val) ? null : Math.max(1, Math.min(128, val)));
                        }}
                        placeholder="—"
                        className="h-10 text-sm font-mono font-bold rounded-xl bg-background/60 text-center"
                      />
                      {seedNumber !== null && (
                        <button
                          type="button"
                          onClick={() => setSeedNumber(null)}
                          className="absolute right-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                          title={t('playerDetails.clearSeed') || 'Wyczyść'}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="player-p1" className="text-xs font-semibold text-foreground">
                      {t('player1NameLabel') || 'Gracz 1 (prowadzący)'} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="player-p1"
                      value={teamPlayer1Name}
                      onChange={(e) => setTeamPlayer1Name(e.target.value)}
                      required
                      className="h-10 text-sm font-semibold rounded-xl bg-background/60"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="player-p2" className="text-xs font-semibold text-foreground">
                      {t('player2NameLabel') || 'Gracz 2 (drugi)'} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="player-p2"
                      value={teamPlayer2Name}
                      onChange={(e) => setTeamPlayer2Name(e.target.value)}
                      required
                      className="h-10 text-sm font-semibold rounded-xl bg-background/60"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 flex flex-col gap-1.5">
                  <Label htmlFor="player-nickname" className="text-xs font-semibold text-foreground">
                    {t('playerDetails.nicknameLabel') || 'Pseudonim'}
                  </Label>
                  <Input
                    id="player-nickname"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    required
                    className="h-10 text-sm font-semibold rounded-xl bg-background/60"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="player-seed" className="text-xs font-semibold text-foreground">
                    {t('playerDetails.seedLabel') || 'Rozstawienie'}
                  </Label>
                  <div className="relative flex items-center">
                    <Input
                      id="player-seed"
                      type="number"
                      min="1"
                      max="128"
                      value={seedNumber ?? ''}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setSeedNumber(Number.isNaN(val) ? null : Math.max(1, Math.min(128, val)));
                      }}
                      placeholder="—"
                      className="h-10 text-sm font-mono font-bold rounded-xl bg-background/60 text-center"
                    />
                    {seedNumber !== null && (
                      <button
                        type="button"
                        onClick={() => setSeedNumber(null)}
                        className="absolute right-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                        title={t('playerDetails.clearSeed') || 'Wyczyść'}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Status Selection - Unboxed Elevated Pill Switcher */}
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-semibold text-foreground">
                {t('playerDetails.checkInStatus') || 'Status obecności'}
              </Label>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-muted/20 border border-border/40">
                <button
                  type="button"
                  onClick={() => setCheckInStatus('confirmed')}
                  className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all enabled:active:scale-[0.96] ${
                    checkInStatus === 'confirmed'
                      ? 'bg-card text-emerald-400 font-semibold shadow-xs border border-emerald-500/30'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  }`}
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>{t('checkIn.confirmed') || 'Potwierdzony'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCheckInStatus('registered')}
                  className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all enabled:active:scale-[0.96] ${
                    checkInStatus === 'registered'
                      ? 'bg-card text-amber-400 font-semibold shadow-xs border border-amber-500/30'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  }`}
                >
                  <Clock className="size-3.5" />
                  <span>{t('checkIn.registered') || 'Oczekujący'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCheckInStatus('absent')}
                  className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all enabled:active:scale-[0.96] ${
                    checkInStatus === 'absent'
                      ? 'bg-card text-destructive font-semibold shadow-xs border border-destructive/30'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  }`}
                >
                  <UserX className="size-3.5" />
                  <span>{t('checkIn.absent') || 'Nieobecny'}</span>
                </button>
              </div>
            </div>

            {/* Fee Paid Toggle */}
            {requiresFee && (
              <div
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isArchived) setFeePaid(!feePaid);
                }}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!isArchived) setFeePaid(!feePaid);
                  }
                }}
                className="flex items-center justify-between p-3 rounded-xl border border-border/40 bg-muted/10 hover:bg-muted/20 cursor-pointer transition-colors outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/40"
              >
                <div className="flex items-center gap-2.5 select-none">
                  <Banknote className="size-3.5 text-muted-foreground shrink-0" />
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground">{t('playerDetails.feePaidLabel') || 'Wpisowe opłacone'}</span>
                      {entryFeeAmount?.trim() && (
                        <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded bg-muted/40 text-muted-foreground border border-border/40">
                          {entryFeeAmount.trim()}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {feePaid
                        ? t('feeStatusPaid') || 'Opłacone'
                        : t('feeStatusUnpaid') || 'Brak wpłaty'}
                    </span>
                  </div>
                </div>
                <Checkbox
                  checked={feePaid}
                  onCheckedChange={(checked) => setFeePaid(Boolean(checked))}
                  onClick={(e) => e.stopPropagation()}
                  className="rounded-full size-5"
                  tabIndex={-1}
                />
              </div>
            )}

            {/* Dynamic Registration Fields */}
            {registrationFields.length > 0 && (
              <div className="flex flex-col gap-2.5 pt-3 border-t border-border/40">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t('playerDetails.additionalInfoTitle') || 'Dane rejestracyjne'}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {registrationFields.map((field) => {
                    const val = regData[field.id] ?? '';

                    return (
                      <div key={field.id} className="flex flex-col gap-1.5">
                        <Label className="text-xs font-medium flex items-center justify-between">
                          <span>{field.label}</span>
                          {field.type === 'tel' && val && (
                            <a
                              href={`tel:${val}`}
                              className="text-primary hover:underline flex items-center gap-1 text-[11px]"
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Phone className="size-3" />
                              <span>{t('playerDetails.call') || 'Zadzwoń'}</span>
                            </a>
                          )}
                          {field.type === 'email' && val && (
                            <a
                              href={`mailto:${val}`}
                              className="text-primary hover:underline flex items-center gap-1 text-[11px]"
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Mail className="size-3" />
                              <span>{t('playerDetails.sendEmail') || 'Napisz'}</span>
                            </a>
                          )}
                        </Label>

                        {field.type === 'select' ? (
                          <select
                            value={String(val)}
                            onChange={(e) => handleFieldChange(field.id, e.target.value)}
                            className="h-10 px-3 rounded-xl border border-border/60 bg-background text-sm"
                          >
                            <option value="">-- {field.placeholder || t('selectOption') || 'Wybierz'} --</option>
                            {field.options?.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : field.type === 'checkbox' ? (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isArchived) handleFieldChange(field.id, !val);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === ' ' || e.key === 'Enter') {
                                e.preventDefault();
                                e.stopPropagation();
                                if (!isArchived) handleFieldChange(field.id, !val);
                              }
                            }}
                            className="flex items-center gap-2.5 h-10 px-3.5 rounded-xl border border-border/60 bg-background/50 text-sm cursor-pointer hover:border-border transition-colors outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/40"
                          >
                            <Checkbox
                              checked={Boolean(val)}
                              onCheckedChange={(checked) => handleFieldChange(field.id, Boolean(checked))}
                              onClick={(e) => e.stopPropagation()}
                              className="rounded-full size-5"
                              tabIndex={-1}
                            />
                            <span className="text-xs text-foreground font-medium select-none">{field.placeholder || field.label}</span>
                          </div>
                        ) : (
                          <Input
                            type={field.type}
                            value={String(val)}
                            onChange={(e) =>
                              handleFieldChange(
                                field.id,
                                field.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value
                              )
                            }
                            placeholder={field.placeholder}
                            className="h-10 text-sm rounded-xl bg-background/60"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Timestamps Info */}
            <div className="flex flex-col gap-1 pt-2 border-t border-border/40 text-[11px] text-muted-foreground font-mono">
              {player.created_at && (
                <div className="flex items-center justify-between">
                  <span>{t('playerDetails.registeredAt') || 'Data rejestracji:'}</span>
                  <span>{new Date(player.created_at).toLocaleString()}</span>
                </div>
              )}
              {player.checked_in_at && (
                <div className="flex items-center justify-between">
                  <span>{t('playerDetails.checkedInAt') || 'Potwierdzono obecność:'}</span>
                  <span className="text-emerald-400">{new Date(player.checked_in_at).toLocaleString()}</span>
                </div>
              )}
            </div>

            {/* Live Tournament Player Substitution */}
            {!isArchived && tournamentStatus === 'in_progress' && (onOpenSubstitute || onSubstitute) && (
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/40">
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <ArrowLeftRight className="size-3.5 text-primary shrink-0" />
                    <span>{t('roster.substituteTitle') || 'Zastępstwo gracza'}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {t('roster.substituteDesc')}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (onOpenSubstitute) {
                      onOpenChange(false);
                      onOpenSubstitute(player);
                    } else {
                      setShowSubstituteModal(true);
                    }
                  }}
                  className="h-8 px-3 rounded-xl border-border/60 hover:bg-card hover:border-border text-foreground text-xs font-semibold shrink-0 gap-1.5 cursor-pointer enabled:active:scale-[0.96]"
                >
                  <ArrowLeftRight className="size-3.5" />
                  <span>{t('roster.substituteBtn') || 'Zastąp gracza'}</span>
                </Button>
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                {error}
              </div>
            )}
          </DialogBody>

          {/* Divided Footer */}
          <DialogFooter>
            {isArchived ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="h-9 px-5 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
              >
                {t('playerDetails.close') || t('close') || 'Zamknij'}
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSaving}
                  onClick={() => onOpenChange(false)}
                  className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
                >
                  {t('playersManagement.cancel') || 'Anuluj'}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSaving || !nickname.trim()}
                  className="h-9 px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs enabled:active:scale-[0.96]"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>{t('saving') || 'Zapisywanie...'}</span>
                    </>
                  ) : (
                    <span>{t('saveChanges') || 'Zapisz zmiany'}</span>
                  )}
                </Button>
              </>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    {onSubstitute && (
      <SubstitutePlayerDialog
        open={showSubstituteModal}
        onOpenChange={setShowSubstituteModal}
        player={player}
        onSubstitute={async (oldId, newName) => {
          const success = await onSubstitute(oldId, newName);
          if (success) {
            onOpenChange(false);
          }
          return success;
        }}
        isSubstituting={isSubstituting}
        error={substituteError}
      />
    )}
    </>
  );
}
