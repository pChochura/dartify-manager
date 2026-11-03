'use client';

import React, { useState, useEffect } from 'react';
import { Loader2, AlertCircle, Check, User } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Select } from '@/components/ui/select';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { resolveTeamDisplayName } from '@/domain/match/doubles-rotation';
import { mergePlayerName, normalizeNickname, resolveProfileIdentity, splitFullName, type PlayerIdentity } from '@/domain/player/identity';
import { PlayerIdentityFields } from './PlayerIdentityFields';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import type { StoredPlayer } from './usePlayerLobby';
import type { TournamentRow } from '@/types/rows';
import type { Translator } from './model';

interface Props {
  storedPlayer: StoredPlayer;
  tournament: TournamentRow;
  currentUser?: { id: string; nickname?: string | null; fullName?: string | null } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    newNickname: string,
    registrationData?: Record<string, string | number | boolean>,
    extra?: {
      teamName?: string;
      teamPlayer1Name?: string;
      teamPlayer2Name?: string;
    },
    identity?: PlayerIdentity
  ) => Promise<{ ok: boolean; error?: string }>;
  t: Translator;
}

export function EditRegistrationDialog({
  storedPlayer,
  tournament,
  currentUser,
  open,
  onOpenChange,
  onSave,
  t,
}: Props) {
  const isDoubles = tournament.team_format === 'doubles';
  const isTeam = isDoubles && !storedPlayer.is_unpaired;
  const registrationFields = parseRegistrationFieldsJson(tournament.registration_fields);

  const profileIdentity = resolveProfileIdentity(currentUser);
  const split = splitFullName(storedPlayer.nickname);
  const isProfileMatch = Boolean(
    currentUser?.fullName && currentUser.fullName === storedPlayer.nickname
  );

  const [firstName, setFirstName] = useState(
    (isProfileMatch ? profileIdentity.firstName : split.firstName) || profileIdentity.firstName || ''
  );
  const [lastName, setLastName] = useState(
    (isProfileMatch ? profileIdentity.lastName : split.lastName) || profileIdentity.lastName || ''
  );
  const [nicknameHandle, setNicknameHandle] = useState(profileIdentity.nickname || '');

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
      const pid = resolveProfileIdentity(currentUser);
      const s = splitFullName(storedPlayer.nickname);
      const match = Boolean(
        currentUser?.fullName && currentUser.fullName === storedPlayer.nickname
      );
      setFirstName((match ? pid.firstName : s.firstName) || pid.firstName || '');
      setLastName((match ? pid.lastName : s.lastName) || pid.lastName || '');
      setNicknameHandle(pid.nickname || '');

      setTeamName(storedPlayer.team_name || '');
      setTeamPlayer1Name(storedPlayer.team_player1_name || storedPlayer.nickname || '');
      setTeamPlayer2Name(storedPlayer.team_player2_name || '');
      setFieldsData(
        (storedPlayer.registration_data as Record<string, string | number | boolean>) || {}
      );
      setError(null);
    }
  }, [open, storedPlayer, currentUser]);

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
      if (isTeam) {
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
        const first = firstName.trim();
        const last = lastName.trim();
        if (!first || !last) {
          setError(t('errors.nameRequired') || 'First and last name are required.');
          setIsSaving(false);
          return;
        }
        const effectiveNickname = mergePlayerName(first, last);
        if (effectiveNickname.length < 2) {
          setError(t('errors.tooShort') || 'Name is too short.');
          setIsSaving(false);
          return;
        }
        if (effectiveNickname.length > 30) {
          setError(t('errors.tooLong') || 'Name is too long.');
          setIsSaving(false);
          return;
        }

        const identity: PlayerIdentity = {
          firstName: first,
          lastName: last,
          nickname: normalizeNickname(nicknameHandle),
        };

        const res = await onSave(
          effectiveNickname,
          fieldsData,
          {
            teamPlayer1Name: effectiveNickname,
          },
          identity
        );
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
      <DialogContent size="md">
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <DialogHeader
            icon={<User className="size-5 text-muted-foreground shrink-0" />}
            title={t('editRegistration.title')}
            description={t('editRegistration.subtitle')}
            onClose={() => onOpenChange(false)}
          />

          <DialogBody className="gap-4">
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-control border border-destructive/40 bg-destructive/10 text-destructive text-xs">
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
                    className="h-10 text-xs"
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
                      className="h-10 text-xs"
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
                      className="h-10 text-xs"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <PlayerIdentityFields
                t={t}
                firstName={firstName}
                lastName={lastName}
                nickname={nicknameHandle}
                disabled={isSaving}
                idPrefix="edit-"
                inputClassName="h-10 text-xs sm:text-sm rounded-xl"
                autoFocus={false}
                onChange={(field, val) => {
                  if (field === 'firstName') setFirstName(val);
                  else if (field === 'lastName') setLastName(val);
                  else setNicknameHandle(val);
                  if (error) setError(null);
                }}
              />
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
                        className="flex items-center gap-3 p-3 rounded-control border border-border/60 bg-muted/15 hover:bg-muted/25 cursor-pointer transition-colors outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/40"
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
                        <Select
                          id={`edit-field-${field.id}`}
                          value={String(value)}
                          onChange={(e) => handleFieldChange(field.id, e.target.value)}
                          disabled={isSaving}
                          className="text-xs"
                        >
                          <option value="">-- {field.placeholder || t('selectOption')} --</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </Select>
                      </div>
                    );
                  }

                  if (field.type === 'date') {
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
                        <DateTimePicker
                          id={`edit-field-${field.id}`}
                          mode="date"
                          value={value ? String(value) : ''}
                          placeholder={field.placeholder || ''}
                          onChange={(val) => handleFieldChange(field.id, val)}
                          disabled={isSaving}
                          className="h-10 text-xs sm:text-sm rounded-xl"
                        />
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
                        className="h-10 text-xs"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={
                isSaving ||
                (isTeam
                  ? !teamPlayer1Name.trim() || !teamPlayer2Name.trim()
                  : !firstName.trim() || !lastName.trim()) ||
                hasMissingRequiredField
              }
              className="gap-1.5"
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
