'use client';

import React, { useState, useEffect } from 'react';
import { Loader2, AlertCircle, Check } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { resolveTeamDisplayName } from '@/domain/match/doubles-rotation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import type { StoredPlayer } from './usePlayerLobby';
import type { TournamentRow } from '@/types/rows';
import type { Translator } from './model';

interface Props {
  storedPlayer: StoredPlayer;
  tournament: TournamentRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    newNickname: string,
    registrationData?: Record<string, string | number | boolean>,
    extra?: {
      teamName?: string;
      teamPlayer1Name?: string;
      teamPlayer2Name?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  t: Translator;
}

export function EditRegistrationDialog({
  storedPlayer,
  tournament,
  open,
  onOpenChange,
  onSave,
  t,
}: Props) {
  const isDoubles = tournament.team_format === 'doubles';
  const registrationFields = parseRegistrationFieldsJson(tournament.registration_fields);

  const [nickname, setNickname] = useState(storedPlayer.nickname);
  const [teamName, setTeamName] = useState(storedPlayer.team_name || '');
  const [teamPlayer1Name, setTeamPlayer1Name] = useState(storedPlayer.team_player1_name || '');
  const [teamPlayer2Name, setTeamPlayer2Name] = useState(storedPlayer.team_player2_name || '');
  const [fieldsData, setFieldsData] = useState<Record<string, string | number | boolean>>(
    (storedPlayer.registration_data as Record<string, string | number | boolean>) || {}
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNickname(storedPlayer.nickname);
      setTeamName(storedPlayer.team_name || '');
      setTeamPlayer1Name(storedPlayer.team_player1_name || storedPlayer.nickname || '');
      setTeamPlayer2Name(storedPlayer.team_player2_name || '');
      setFieldsData(
        (storedPlayer.registration_data as Record<string, string | number | boolean>) || {}
      );
      setError(null);
    }
  }, [open, storedPlayer]);

  const handleFieldChange = (fieldId: string, value: string | number | boolean) => {
    setFieldsData((prev) => ({ ...prev, [fieldId]: value }));
  };

  const hasMissingRequiredField = registrationFields.some((f) => {
    if (!f.required) return false;
    const val = fieldsData[f.id];
    if (f.type === 'checkbox') return val !== true;
    return val === undefined || val === null || String(val).trim() === '';
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsSaving(true);
    setError(null);

    try {
      if (isDoubles && !storedPlayer.is_unpaired) {
        const p1 = teamPlayer1Name.trim();
        const p2 = teamPlayer2Name.trim();
        if (!p1 || !p2) {
          setError(t('errors.tooShort') || 'Names are required');
          setIsSaving(false);
          return;
        }
        const effectiveNickname = resolveTeamDisplayName(teamName, p1, p2);
        const res = await onSave(effectiveNickname, fieldsData, {
          teamName: teamName.trim() || undefined,
          teamPlayer1Name: p1,
          teamPlayer2Name: p2,
        });
        if (!res.ok) {
          setError(res.error || 'Failed to update registration.');
        } else {
          onOpenChange(false);
        }
      } else {
        if (!nickname.trim()) return;
        const res = await onSave(nickname.trim(), fieldsData, {
          teamPlayer1Name: nickname.trim(),
        });
        if (!res.ok) {
          setError(res.error || 'Failed to update registration.');
        } else {
          onOpenChange(false);
        }
      }
    } catch {
      setError('An unexpected error occurred.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              {t('editRegistration.title')}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t('editRegistration.subtitle')}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="flex-1 min-h-0 overflow-y-auto p-5 flex flex-col gap-4">
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive text-xs">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {isDoubles && !storedPlayer.is_unpaired ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-team-name" className="text-xs font-semibold text-foreground">
                    {t('teamNameLabel') || 'Nazwa drużyny (opcjonalnie)'}
                  </label>
                  <Input
                    id="edit-team-name"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    disabled={isSaving}
                    placeholder={t('teamNamePlaceholder') || 'np. Orły'}
                    maxLength={30}
                    className="h-10 text-xs rounded-xl bg-background/50 border-border/70"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="edit-player1" className="text-xs font-semibold text-foreground">
                      {t('player1NameLabel') || 'Gracz 1 (prowadzący)'} <span className="text-destructive">*</span>
                    </label>
                    <Input
                      id="edit-player1"
                      value={teamPlayer1Name}
                      onChange={(e) => setTeamPlayer1Name(e.target.value)}
                      disabled={isSaving}
                      maxLength={30}
                      required
                      className="h-10 text-xs rounded-xl bg-background/50 border-border/70"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="edit-player2" className="text-xs font-semibold text-foreground">
                      {t('player2NameLabel') || 'Gracz 2 (drugi)'} <span className="text-destructive">*</span>
                    </label>
                    <Input
                      id="edit-player2"
                      value={teamPlayer2Name}
                      onChange={(e) => setTeamPlayer2Name(e.target.value)}
                      disabled={isSaving}
                      maxLength={30}
                      required
                      className="h-10 text-xs rounded-xl bg-background/50 border-border/70"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="edit-nickname" className="text-xs font-semibold text-foreground">
                  {t('nicknameLabel')} <span className="text-destructive">*</span>
                </label>
                <Input
                  id="edit-nickname"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  disabled={isSaving}
                  maxLength={30}
                  required
                  className="h-10 text-xs rounded-xl bg-background/50 border-border/70"
                />
              </div>
            )}

            {/* Dynamic custom fields */}
            {registrationFields.length > 0 && (
              <div className="flex flex-col gap-3 pt-2 border-t border-border/40">
                <span className="text-xs font-bold text-foreground">
                  {t('additionalInfoTitle')}
                </span>

                {registrationFields.map((field) => {
                  const value = fieldsData[field.id] ?? '';

                  if (field.type === 'checkbox') {
                    return (
                      <div
                        key={field.id}
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isSaving) handleFieldChange(field.id, !value);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                            if (!isSaving) handleFieldChange(field.id, !value);
                          }
                        }}
                        className="flex items-center gap-3 p-3 rounded-xl border border-border/60 bg-muted/15 hover:bg-muted/25 cursor-pointer transition-colors outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/40"
                      >
                        <Checkbox
                          id={`edit-field-${field.id}`}
                          checked={Boolean(value)}
                          onCheckedChange={(checked) =>
                            handleFieldChange(field.id, Boolean(checked))
                          }
                          onClick={(e) => e.stopPropagation()}
                          disabled={isSaving}
                          className="rounded-full shrink-0"
                          tabIndex={-1}
                        />
                        <div className="flex flex-col select-none min-w-0">
                          <span className="text-xs font-semibold text-foreground leading-snug">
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
                            <span className="text-[11px] text-muted-foreground leading-normal pt-0.5">
                              {field.description}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  }

                  if (field.type === 'select') {
                    return (
                      <div key={field.id} className="flex flex-col gap-1.5">
                        <label
                          htmlFor={`edit-field-${field.id}`}
                          className="text-xs font-semibold text-foreground"
                        >
                          {field.label}{' '}
                          {field.required ? (
                            <span className="text-destructive">*</span>
                          ) : (
                            <span className="text-[11px] font-normal text-muted-foreground">
                              ({t('optional')})
                            </span>
                          )}
                        </label>
                        <select
                          id={`edit-field-${field.id}`}
                          value={String(value)}
                          onChange={(e) => handleFieldChange(field.id, e.target.value)}
                          disabled={isSaving}
                          className="flex h-10 w-full rounded-xl border border-border/70 bg-background/50 px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                        >
                          <option value="">-- {field.placeholder || t('selectOption')} --</option>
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
                      <label
                        htmlFor={`edit-field-${field.id}`}
                        className="text-xs font-semibold text-foreground"
                      >
                        {field.label}{' '}
                        {field.required ? (
                          <span className="text-destructive">*</span>
                        ) : (
                          <span className="text-[11px] font-normal text-muted-foreground">
                            ({t('optional')})
                          </span>
                        )}
                      </label>
                      <Input
                        id={`edit-field-${field.id}`}
                        type={field.type === 'number' ? 'number' : 'text'}
                        value={String(value)}
                        placeholder={field.placeholder || ''}
                        onChange={(e) =>
                          handleFieldChange(
                            field.id,
                            field.type === 'number' ? Number(e.target.value) : e.target.value
                          )
                        }
                        disabled={isSaving}
                        className="h-10 text-xs rounded-xl bg-background/50 border-border/70"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </DialogBody>

          <DialogFooter className="flex items-center justify-end gap-2.5 sm:gap-3 px-5 py-3.5 border-t border-border/40 bg-muted/10 shrink-0">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60 transition-colors"
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              disabled={isSaving || !nickname.trim() || hasMissingRequiredField}
              className="h-9 px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {isSaving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Check className="size-3.5" />
              )}
              <span>{t('editRegistration.saveBtn')}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
