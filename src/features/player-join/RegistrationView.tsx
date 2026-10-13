'use client';

import type { FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, UserPlus, Loader2, AlertCircle, UserX, Lock, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
      <div className="flex flex-col gap-2 text-center p-7 rounded-3xl border border-border/70 bg-card/50 backdrop-blur-md shadow-lg">
        <span className="text-[11px] uppercase tracking-widest text-primary font-extrabold">
          {t('pubTournament')}
        </span>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
          {tournament.name}
        </h1>

        <div className="flex items-center justify-center gap-2 flex-wrap pt-2">
          <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border/70 bg-muted/20">
            {modeLabel}
          </Badge>
          <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border/70 bg-muted/20">
            {t('matchLength', { count: tournament.legs_to_win })}
          </Badge>
          <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border/70 bg-muted/20">
            {t('boards', { count: tournament.boards_count })}
          </Badge>
        </div>
      </div>

      {/* Check-In Card */}
      <Card className="border border-border/70 bg-card/50 backdrop-blur-md shadow-xl rounded-3xl">
        <CardHeader className="p-7 pb-4">
          <div className="flex items-center justify-between mb-1">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-primary" />
              <span>{t('pageTitle')}</span>
            </CardTitle>
            <Badge 
              variant="outline" 
              className={`font-mono text-xs px-2.5 py-0.5 rounded-lg ${
                isCapacityFull 
                  ? 'border-amber-500/30 text-amber-400 bg-amber-500/10' 
                  : 'border-border/70 bg-muted/20'
              }`}
            >
              {players.length} / {tournament.max_players}
            </Badge>
          </div>
          <CardDescription className="text-xs">
            {isOpen 
              ? t('slotsLeft', { count: remainingSlots, max: tournament.max_players })
              : t('statusClosed')
            }
          </CardDescription>
        </CardHeader>

        <CardContent className="p-6 pt-2">
          {removedNotice && (
            <div className="p-3.5 mb-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center justify-between gap-2.5">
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
            <div className="p-6 rounded-xl border border-dashed border-border/70 bg-muted/20 text-center flex flex-col items-center gap-2">
              <AlertCircle className="w-6 h-6 text-muted-foreground" />
              <p className="text-xs text-muted-foreground font-medium">
                {isInProgress ? t('statusInProgress') : t('statusClosed')}
              </p>
            </div>
          ) : isCapacityFull ? (
            <div className="p-6 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/10 text-center flex flex-col items-center gap-2">
              <AlertCircle className="w-6 h-6 text-amber-400" />
              <p className="text-xs text-amber-400 font-medium">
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
                  className="h-12 text-base rounded-xl bg-background/50"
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
                    className="h-12 text-base rounded-xl bg-background/50 font-mono"
                  />
                  <span className="text-[11px] text-muted-foreground leading-normal">
                    {t('tournamentPasswordHelp')}
                  </span>
                </div>
              )}

              {/* Dynamic Custom Registration Fields */}
              {registrationFields.length > 0 && (
                <div className="flex flex-col gap-3.5 pt-2 border-t border-border/50">
                  <span className="text-xs font-bold text-foreground">
                    {t('additionalInfoTitle') || 'Dodatkowe informacje'}
                  </span>

                  {registrationFields.map((field) => {
                    const value = registrationData[field.id] ?? '';

                    if (field.type === 'checkbox') {
                      return (
                        <label
                          key={field.id}
                          className="flex items-start gap-3 p-3.5 rounded-2xl border border-border/60 bg-muted/20 hover:bg-muted/30 cursor-pointer transition-colors"
                        >
                          <Checkbox
                            id={`field-${field.id}`}
                            checked={Boolean(value)}
                            onCheckedChange={(checked) =>
                              onRegistrationFieldChange?.(field.id, Boolean(checked))
                            }
                            disabled={isJoining}
                            className="mt-0.5"
                          />
                          <div className="flex flex-col gap-0.5 select-none">
                            <span className="text-xs font-semibold text-foreground">
                              {field.label}{' '}
                              {field.required ? (
                                <span className="text-destructive">*</span>
                              ) : (
                                <span className="text-[11px] font-normal text-muted-foreground">
                                  ({t('optional') || 'opcjonalne'})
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
                                  ({t('optional') || 'opcjonalne'})
                                </span>
                              )}
                            </span>
                          </label>
                          <select
                            id={`field-${field.id}`}
                            value={String(value)}
                            onChange={(e) => onRegistrationFieldChange?.(field.id, e.target.value)}
                            disabled={isJoining}
                            className="flex h-12 w-full rounded-xl border border-input bg-background/50 px-3.5 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <option value="">
                              -- {field.placeholder || t('selectOption') || 'Wybierz opcję'} --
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
                                ({t('optional') || 'opcjonalne'})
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
                          className="h-12 text-sm rounded-xl bg-background/50"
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
                className="rounded-xl h-12 text-sm font-bold shadow-md shadow-primary/20 gap-2 mt-2"
              >
                {isJoining ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t('joining')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('joinBtn')}</span>
                    <ArrowRight className="w-4 h-4" />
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
        </CardContent>
      </Card>

      {/* Registered Players Teaser List */}
      {players.length > 0 && (
        <Card className="border border-border/70 bg-card/60 backdrop-blur-sm">
          <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              {t('otherPlayers')} ({players.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <div className="flex flex-wrap gap-2">
              {players.map((p, idx) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-muted/30 border border-border/50 text-xs font-medium"
                >
                  <span className="text-[10px] text-muted-foreground font-mono">#{idx + 1}</span>
                  <span>{p.nickname}</span>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
