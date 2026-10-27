'use client';

import { Input } from '@/components/ui/input';
import type { Translator } from './model';

type IdentityField = 'firstName' | 'lastName' | 'nickname';

interface Props {
  t: Translator;
  firstName: string;
  lastName: string;
  nickname: string;
  disabled?: boolean;
  onChange: (field: IdentityField, value: string) => void;
}

const inputClass = 'h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70';

export function PlayerIdentityFields({ t, firstName, lastName, nickname, disabled, onChange }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="first-name" className="text-xs font-semibold text-foreground">
            {t('firstNameLabel')} <span className="text-destructive">*</span>
          </label>
          <Input
            id="first-name"
            value={firstName}
            onChange={(e) => onChange('firstName', e.target.value)}
            placeholder={t('firstNamePlaceholder')}
            autoComplete="given-name"
            maxLength={30}
            required
            autoFocus
            disabled={disabled}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="last-name" className="text-xs font-semibold text-foreground">
            {t('lastNameLabel')} <span className="text-destructive">*</span>
          </label>
          <Input
            id="last-name"
            value={lastName}
            onChange={(e) => onChange('lastName', e.target.value)}
            placeholder={t('lastNamePlaceholder')}
            autoComplete="family-name"
            maxLength={30}
            required
            disabled={disabled}
            className={inputClass}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="nickname" className="text-xs font-semibold text-foreground">
          {t('nicknameOptionalLabel')}
        </label>
        <Input
          id="nickname"
          value={nickname}
          onChange={(e) => onChange('nickname', e.target.value)}
          placeholder={t('nicknameHandlePlaceholder')}
          maxLength={30}
          disabled={disabled}
          className={inputClass}
        />
        <span className="text-[11px] text-muted-foreground leading-normal">{t('nicknameHandleHelp')}</span>
      </div>
    </div>
  );
}
