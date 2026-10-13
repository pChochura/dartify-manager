'use client';

import type { FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, UserPlus, Loader2, AlertCircle, UserX, Lock, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import type { Translator } from './model';
import type { PlayerRow, TournamentRow } from '@/types/rows';

interface Props {
  t: Translator;
  tournament: TournamentRow;
  players: PlayerRow[];
  modeLabel: string;
  nickname: string;
  password?: string;
  requiresPassword?: boolean;
  registrationData?: Record<string, string | number | boolean>;
  isJoining: boolean;
  joinError: string | null;
  isOpen: boolean;
  isInProgress: boolean;
  isCapacityFull: boolean;
  remainingSlots: number;
  removedNotice: string | null;
  currentUser?: { id: string; nickname?: string | null } | null;
  onNicknameChange: (value: string) => void;
  onPasswordChange?: (value: string) => void;
  onRegistrationFieldChange?: (fieldId: string, value: string | number | boolean) => void;
  onSubmit: () => void;
  onDismissRemovedNotice: () => void;
}

/** Check-in screen shown to players who have not joined yet. */
export function RegistrationView({
  t,
  tournament,
  players,
  modeLabel,
  nickname,
  password = '',
  requiresPassword = false,
  registrationData = {},
  isJoining,
  joinError,
  isOpen,
  isInProgress,
  isCapacityFull,
  remainingSlots,
  removedNotice,
  currentUser,
  onNicknameChange,
  onPasswordChange,
  onRegistrationFieldChange,
  onSubmit,
  onDismissRemovedNotice,
}: Props) {
  const registrationFields = parseRegistrationFieldsJson(tournament.registration_fields);
  const hasMissingRequiredField = registrationFields.some((f) => {
    if (!f.required) return false;
    const val = registrationData[f.id];
    if (f.type === 'checkbox') return val !== true;
    return val === undefined || val === null || String(val).trim() === '';
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Tournament Header Summary */}
      <div className="flex flex-col gap-2.5 text-center p-6 sm:p-7 rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs">
        <span className="text-[11px] uppercase tracking-widest text-primary font-bold">
          {t('pubTournament')}
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {tournament.name}
        </h1>

        <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
          <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border/60 bg-muted/20 text-foreground">
            {modeLabel}
          </Badge>
          <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border/60 bg-muted/20 text-foreground">
            {t('matchLength', { count: tournament.legs_to_win })}
          </Badge>
          <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border/60 bg-muted/20 text-foreground">
            {t('boards', { count: tournament.boards_count })}
          </Badge>
        </div>
      </div>

      {/* Check-In Card */}
      <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
        <div className="p-6 pb-4 sm:p-7 sm:pb-4 border-b border-border/40 bg-card/10 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold flex items-center gap-2 text-foreground">
              <UserPlus className="w-4 h-4 text-primary shrink-0" />
              <span>{t('pageTitle')}</span>
            </h2>
            <Badge 
              variant="outline" 
              className={`font-mono text-xs px-2.5 py-0.5 rounded-lg ${
                isCapacityFull 
                  ? 'border-destructive/30 text-destructive bg-destructive/10' 
                  : 'border-border/60 bg-muted/20 text-muted-foreground'
              }`}
            >
              {players.length} / {tournament.max_players}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {isOpen 
              ? t('slotsLeft', { count: remainingSlots, max: tournament.max_players })
              : t('statusClosed')
            }
          </p>
        </div>

        <div className="p-6 sm:p-7 flex flex-col gap-4">
          {removedNotice && (
            <div className="p-3.5 mb-2 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <UserX className="w-4 h-4 shrink-0" />
                <span className="leading-relaxed">
                  {t('removedByOrganizerDesc', { name: removedNotice })}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onDismissRemovedNotice()}
                className="h-7 text-xs px-2 text-destructive hover:bg-destructive/20 shrink-0 rounded-lg"
              >
                ✕
              </Button>
            </div>
          )}
          {!isOpen ? (
            <div className="p-6 rounded-xl border border-dashed border-border/60 bg-muted/20 text-center flex flex-col items-center gap-2">
              <AlertCircle className="w-6 h-6 text-muted-foreground" />
              <p className="text-xs text-muted-foreground font-medium">
                {isInProgress ? t('statusInProgress') : t('statusClosed')}
              </p>
            </div>
          ) : isCapacityFull ? (
            <div className="p-6 rounded-xl border border-dashed border-destructive/30 bg-destructive/10 text-center flex flex-col items-center gap-2">
              <AlertCircle className="w-6 h-6 text-destructive" />
              <p className="text-xs text-destructive font-medium">
                {t('capacityFull', { max: tournament.max_players })}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {currentUser ? (
                <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <User className="size-4 text-primary shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-bold text-foreground">
                        {t('loggedInAs', { name: currentUser.nickname || t('account') })}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {t('statsLinkedNotice')}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-col gap-2">
                <label htmlFor="nickname" className="text-xs font-semibold text-foreground">
                  {t('nicknameLabel')} <span className="text-destructive">*</span>
                </label>
                <Input
                  id="nickname"
                  value={nickname}
                  onChange={(e) => onNicknameChange(e.target.value)}
                  placeholder={t('nicknamePlaceholder')}
                  maxLength={30}
                  autoFocus
                  disabled={isJoining}
                  className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70"
                />
                <span className="text-[11px] text-muted-foreground leading-normal">
                  {t('nicknameHelp')}
                </span>
              </div>

              {requiresPassword && (
                <div className="flex flex-col gap-2">
                  <label htmlFor="tournament-password" className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-primary" />
                    <span>{t('tournamentPasswordLabel')}</span>
                    <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="tournament-password"
                    type="password"
                    value={password}
                    onChange={(e) => onPasswordChange?.(e.target.value)}
                    placeholder={t('tournamentPasswordPlaceholder')}
                    maxLength={64}
                    disabled={isJoining}
                    className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70 font-mono"
                  />
                  <span className="text-[11px] text-muted-foreground leading-normal">
                    {t('tournamentPasswordHelp')}
                  </span>
                </div>
              )}

              {/* Dynamic Custom Registration Fields */}
              {registrationFields.length > 0 && (
                <div className="flex flex-col gap-3.5 pt-2 border-t border-border/40">
                  <span className="text-xs font-bold text-foreground">
                    {t('additionalInfoTitle')}
                  </span>

                  {registrationFields.map((field) => {
                    const value = registrationData[field.id] ?? '';

                    if (field.type === 'checkbox') {
                      return (
                        <label
                          key={field.id}
                          className="flex items-start gap-3 p-3.5 rounded-xl border border-border/60 bg-muted/15 hover:bg-muted/25 cursor-pointer transition-colors"
                        >
                          <Checkbox
                            id={`field-${field.id}`}
                            checked={Boolean(value)}
                            onCheckedChange={(checked) =>
                              onRegistrationFieldChange?.(field.id, Boolean(checked))
                            }
                            disabled={isJoining}
                            className="mt-0.5 rounded-full"
                          />
                          <div className="flex flex-col gap-0.5 select-none">
                            <span className="text-xs font-semibold text-foreground">
                              {field.label}{' '}
                              {field.required ? (
                                <span className="text-destructive">*</span>
                              ) : (
                                <span className="text-[11px] font-normal text-muted-foreground">
                                  ({t('optional')})
                                </span>
                              )}
                            </span>
                            {field.description && (
                              <span className="text-[11px] text-muted-foreground leading-normal">
                                {field.description}
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    }

                    if (field.type === 'select') {
                      return (
                        <div key={field.id} className="flex flex-col gap-1.5">
                          <label htmlFor={`field-${field.id}`} className="text-xs font-semibold text-foreground flex items-center justify-between">
                            <span>
                              {field.label}{' '}
                              {field.required ? (
                                <span className="text-destructive">*</span>
                              ) : (
                                <span className="text-[11px] font-normal text-muted-foreground">
                                  ({t('optional')})
                                </span>
                              )}
                            </span>
                          </label>
                          <select
                            id={`field-${field.id}`}
                            value={String(value)}
                            onChange={(e) => onRegistrationFieldChange?.(field.id, e.target.value)}
                            disabled={isJoining}
                            className="flex h-11 w-full rounded-xl border border-border/70 bg-background/40 px-3.5 py-2 text-base sm:text-sm text-foreground outline-none focus:outline-none focus-visible:outline-none focus:border-primary focus-visible:border-primary focus:ring-1 focus:ring-primary/40 focus-visible:ring-1 focus-visible:ring-primary/40 focus:ring-offset-0 focus-visible:ring-offset-0"
                          >
                            <option value="">
                              -- {field.placeholder || t('selectOption')} --
                            </option>
                            {(field.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    }

                    return (
                      <div key={field.id} className="flex flex-col gap-1.5">
                        <label htmlFor={`field-${field.id}`} className="text-xs font-semibold text-foreground flex items-center justify-between">
                          <span>
                            {field.label}{' '}
                            {field.required ? (
                              <span className="text-destructive">*</span>
                            ) : (
                              <span className="text-[11px] font-normal text-muted-foreground">
                                ({t('optional')})
                              </span>
                            )}
                          </span>
                        </label>
                        <Input
                          id={`field-${field.id}`}
                          type={field.type}
                          value={String(value)}
                          onChange={(e) => onRegistrationFieldChange?.(field.id, e.target.value)}
                          placeholder={field.placeholder}
                          disabled={isJoining}
                          className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70"
                        />
                        {field.description && (
                          <span className="text-[11px] text-muted-foreground leading-normal">
                            {field.description}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {joinError && (
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{joinError}</span>
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={
                  isJoining ||
                  nickname.trim().length < 2 ||
                  (requiresPassword && password.trim().length === 0) ||
                  hasMissingRequiredField
                }
                className="rounded-xl h-11 text-sm font-bold bg-primary hover:bg-primary/90 text-white shadow-sm gap-2 mt-2"
              >
                {isJoining ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t('joining')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('joinBtn')}</span>
                    <ArrowRight className="w-4 h-4 rtl:-scale-x-100" />
                  </>
                )}
              </Button>

              {!currentUser && (
                <div className="pt-1 text-center text-xs text-muted-foreground">
                  <span>{t('guestNotice')} </span>
                  <Link
                    href={`/auth/login?next=/join/${tournament.public_slug}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    {t('signInLink')}
                  </Link>
                </div>
              )}
            </form>
          )}
        </div>
      </div>

      {/* Registered Players Teaser List */}
      {players.length > 0 && (
        <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="px-6 py-3.5 border-b border-border/40 bg-card/10 flex items-center justify-between">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              {t('otherPlayers')} ({players.length})
            </h3>
          </div>
          <div className="p-5 flex flex-wrap gap-2">
            {players.map((p, idx) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-muted/20 border border-border/40 text-xs font-medium text-foreground"
              >
                <span className="text-[10px] text-muted-foreground font-mono">#{idx + 1}</span>
                <span>{p.nickname}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
