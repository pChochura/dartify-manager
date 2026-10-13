'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserX,
  CreditCard,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import { resolveCheckInStatus, type PlayerCheckInStatus } from '@/domain/tournament/roster';
import type { RosterPlayer, Translator } from './model';

interface Props {
  t: Translator;
  player: RosterPlayer | null;
  registrationFields: RegistrationFieldDefinition[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSaving: boolean;
  error: string | null;
  onSave: (
    playerId: string,
    data: {
      nickname?: string;
      registrationData?: Record<string, string | number | boolean>;
      feePaid?: boolean;
      checkInStatus?: string;
    }
  ) => Promise<boolean>;
}

export function PlayerDetailsDialog({
  t,
  player,
  registrationFields,
  open,
  onOpenChange,
  isSaving,
  error,
  onSave,
}: Props) {
  const [nickname, setNickname] = useState('');
  const [checkInStatus, setCheckInStatus] = useState<PlayerCheckInStatus>('registered');
  const [feePaid, setFeePaid] = useState(false);
  const [regData, setRegData] = useState<Record<string, string | number | boolean>>({});

  useEffect(() => {
    if (player) {
      setNickname(player.nickname);
      setCheckInStatus(resolveCheckInStatus(player));
      setFeePaid(Boolean(player.fee_paid));
      setRegData(
        player.registration_data && typeof player.registration_data === 'object' && !Array.isArray(player.registration_data)
          ? { ...(player.registration_data as Record<string, string | number | boolean>) }
          : {}
      );
    }
  }, [player]);

  if (!player) return null;

  const handleFieldChange = (fieldId: string, value: string | number | boolean) => {
    setRegData((prev) => ({ ...prev, [fieldId]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(player.id, {
      nickname: nickname.trim(),
      checkInStatus,
      feePaid,
      registrationData: regData,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg w-full max-h-[90vh] overflow-y-auto stylized-scrollbar min-w-0">
        <DialogHeader className="min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <DialogTitle className="flex items-center gap-2 text-base font-bold min-w-0">
              <User className="w-5 h-5 text-primary shrink-0" />
              <span className="truncate">{t('playerDetails.title') || 'Szczegóły zawodnika'}</span>
            </DialogTitle>
            <div className="flex items-center gap-1.5">
              {player.user_id ? (
                <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20 gap-1">
                  <ShieldCheck className="size-3" />
                  <span>{t('playerDetails.accountLinked') || 'Konto użytkownika'}</span>
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] bg-muted/40 text-muted-foreground border-border/70">
                  {t('playerDetails.guestPlayer') || 'Gość'}
                </Badge>
              )}
            </div>
          </div>
          <DialogDescription className="text-xs">
            {t('playerDetails.desc') || 'Zarządzaj statusem obecności, opłatą i danymi rejestracyjnymi gracza.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="flex flex-col gap-4 py-2 min-w-0">
          {/* Nickname & Seed */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <Label className="text-xs font-semibold">{t('playerDetails.nicknameLabel') || 'Pseudonim'}</Label>
              <Input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                required
                className="h-10 text-base sm:text-sm font-semibold rounded-xl bg-background/50 border-border/70"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-semibold">{t('playerDetails.seedLabel') || 'Rozstawienie'}</Label>
              <div className="h-9 px-3 rounded-xl border border-border/60 bg-muted/20 flex items-center text-xs font-mono font-bold text-muted-foreground">
                #{player.seed_number || 1}
              </div>
            </div>
          </div>

          {/* Status Selection */}
          <div className="flex flex-col gap-2">
            <Label className="text-xs font-semibold">{t('playerDetails.checkInStatus') || 'Status obecności'}</Label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setCheckInStatus('confirmed')}
                className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${
                  checkInStatus === 'confirmed'
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400 shadow-xs'
                    : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40'
                }`}
              >
                <CheckCircle2 className="size-4 text-emerald-400" />
                <span>{t('checkIn.confirmed') || 'Potwierdzony'}</span>
              </button>

              <button
                type="button"
                onClick={() => setCheckInStatus('registered')}
                className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${
                  checkInStatus === 'registered'
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-400 shadow-xs'
                    : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40'
                }`}
              >
                <Clock className="size-4 text-amber-400" />
                <span>{t('checkIn.registered') || 'Oczekujący'}</span>
              </button>

              <button
                type="button"
                onClick={() => setCheckInStatus('absent')}
                className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${
                  checkInStatus === 'absent'
                    ? 'border-destructive/50 bg-destructive/15 text-destructive shadow-xs'
                    : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40'
                }`}
              >
                <UserX className="size-4 text-destructive" />
                <span>{t('checkIn.absent') || 'Nieobecny'}</span>
              </button>
            </div>
          </div>

          {/* Fee Paid Toggle */}
          <label className="flex items-center justify-between p-3.5 rounded-2xl border border-border/60 bg-muted/20 hover:bg-muted/30 cursor-pointer transition-colors">
            <div className="flex items-center gap-2.5 select-none">
              <CreditCard className="size-4 text-emerald-400" />
              <div className="flex flex-col">
                <span className="text-xs font-semibold">{t('playerDetails.feePaidLabel') || 'Wpisowe opłacone'}</span>
                <span className="text-[11px] text-muted-foreground">
                  {feePaid
                    ? t('feeStatusPaid') || 'Opłata startowa została uiszczona'
                    : t('feeStatusUnpaid') || 'Brak wpłaty wpisowego'}
                </span>
              </div>
            </div>
            <Checkbox
              checked={feePaid}
              onCheckedChange={(checked) => setFeePaid(Boolean(checked))}
            />
          </label>

          {/* Dynamic Registration Fields */}
          {registrationFields.length > 0 && (
            <div className="flex flex-col gap-2.5 pt-2 border-t border-border/60">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t('additionalInfoTitle') || 'Dane rejestracyjne'}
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
                          className="h-10 px-3 rounded-xl border border-border/70 bg-background text-base sm:text-sm"
                        >
                          <option value="">-- {field.placeholder || t('selectOption') || 'Wybierz'} --</option>
                          {field.options?.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'checkbox' ? (
                        <label className="flex items-center gap-2.5 h-10 px-3.5 rounded-xl border border-border/70 bg-background text-sm cursor-pointer hover:border-border transition-colors">
                          <Checkbox
                            checked={Boolean(val)}
                            onCheckedChange={(checked) => handleFieldChange(field.id, Boolean(checked))}
                          />
                          <span>{field.placeholder || field.label}</span>
                        </label>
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
                          className="h-10 text-base sm:text-sm rounded-xl bg-background/50 border-border/70"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Timestamps Info */}
          <div className="flex flex-col gap-1 pt-2 border-t border-border/60 text-[11px] text-muted-foreground">
            {player.created_at && (
              <div className="flex items-center justify-between">
                <span>{t('playerDetails.registeredAt') || 'Data rejestracji:'}</span>
                <span className="font-mono">{new Date(player.created_at).toLocaleString()}</span>
              </div>
            )}
            {player.checked_in_at && (
              <div className="flex items-center justify-between">
                <span>{t('playerDetails.checkedInAt') || 'Potwierdzono obecność:'}</span>
                <span className="font-mono text-emerald-400">{new Date(player.checked_in_at).toLocaleString()}</span>
              </div>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
              {error}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 mt-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
              className="h-9 sm:h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {t('playersManagement.cancel') || 'Anuluj'}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSaving || !nickname.trim()}
              className="h-9 sm:h-10 px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs enabled:active:scale-[0.96]"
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
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
