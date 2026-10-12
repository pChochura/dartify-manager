'use client';

import React from 'react';
import {
  Calendar,
  CheckSquare,
  ChevronDown,
  Hash,
  ListPlus,
  Mail,
  Phone,
  Plus,
  Sparkles,
  Text,
  Trash2,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  REGISTRATION_FIELD_PRESETS,
  type RegistrationFieldDefinition,
  type RegistrationFieldPreset,
  type RegistrationFieldType,
} from '@/domain/tournament/registration-fields';

interface Props {
  fields: RegistrationFieldDefinition[];
  onChange: (fields: RegistrationFieldDefinition[]) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
  locale?: string;
}

const TYPE_ICONS: Record<RegistrationFieldType, React.ReactNode> = {
  text: <Text className="size-3.5 text-muted-foreground" />,
  number: <Hash className="size-3.5 text-muted-foreground" />,
  date: <Calendar className="size-3.5 text-muted-foreground" />,
  tel: <Phone className="size-3.5 text-muted-foreground" />,
  email: <Mail className="size-3.5 text-muted-foreground" />,
  select: <ChevronDown className="size-3.5 text-muted-foreground" />,
  checkbox: <CheckSquare className="size-3.5 text-muted-foreground" />,
};

export function RegistrationFieldsEditor({ fields, onChange, t, locale = 'pl' }: Props) {
  const isPl = locale.startsWith('pl');

  const addPreset = (preset: RegistrationFieldPreset) => {
    // Prevent duplicate preset by ID
    if (fields.some((f) => f.id === preset.id)) return;

    const newField: RegistrationFieldDefinition = {
      id: preset.id,
      label: isPl ? preset.defaultLabelPl : preset.defaultLabelEn,
      type: preset.type,
      required: preset.required,
      placeholder: isPl ? preset.placeholderPl : preset.placeholderEn,
      options: preset.options ? [...preset.options] : undefined,
    };

    onChange([...fields, newField]);
  };

  const addCustomField = () => {
    const id = `custom_${Date.now()}`;
    const newField: RegistrationFieldDefinition = {
      id,
      label: '',
      type: 'text',
      required: false,
    };
    onChange([...fields, newField]);
  };

  const updateField = (index: number, updates: Partial<RegistrationFieldDefinition>) => {
    const updated = [...fields];
    updated[index] = { ...updated[index], ...updates };
    onChange(updated);
  };

  const removeField = (index: number) => {
    onChange(fields.filter((_, i) => i !== index));
  };

  return (
    <div className="flex flex-col gap-4 col-span-full pt-4 border-t border-border/70">
      {/* Hidden input for server actions receiving formData */}
      <input type="hidden" name="registration_fields" value={JSON.stringify(fields)} />

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Label className="flex items-center gap-2 text-sm font-bold">
            <ListPlus className="size-4 text-primary" />
            <span>{t('registrationFields.title')}</span>
          </Label>
          <Badge variant="outline" className="text-xs font-mono rounded-lg border-border/70">
            {t('registrationFields.countBadge', { count: fields.length })}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t('registrationFields.desc')}
        </p>
      </div>

      {/* 1-Click Presets */}
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Sparkles className="size-3 text-amber-400" />
          <span>{t('registrationFields.presetsTitle')}</span>
        </span>
        <div className="flex flex-wrap gap-1.5">
          {REGISTRATION_FIELD_PRESETS.map((preset) => {
            const isAlreadyAdded = fields.some((f) => f.id === preset.id);
            const label = isPl ? preset.defaultLabelPl : preset.defaultLabelEn;

            return (
              <Button
                key={preset.id}
                type="button"
                variant={isAlreadyAdded ? 'secondary' : 'outline'}
                size="sm"
                disabled={isAlreadyAdded}
                onClick={() => addPreset(preset)}
                className={`h-7 px-2.5 rounded-lg text-xs gap-1.5 transition-all ${
                  isAlreadyAdded
                    ? 'opacity-40 border-border/40'
                    : 'border-border/70 hover:border-primary/50 hover:bg-primary/5'
                }`}
              >
                {TYPE_ICONS[preset.type]}
                <span>{label}</span>
                {!isAlreadyAdded && <Plus className="size-3 text-primary ml-0.5" />}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Configured Fields List */}
      <div className="flex flex-col gap-2.5 mt-1">
        {fields.length === 0 ? (
          <div className="p-5 border border-dashed border-border/60 rounded-2xl bg-card/20 text-center flex flex-col items-center gap-1.5">
            <Users className="size-6 text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground">
              {t('registrationFields.empty')}
            </p>
          </div>
        ) : (
          fields.map((field, index) => (
            <div
              key={field.id}
              className="p-3 sm:p-3.5 rounded-2xl border border-border/60 bg-muted/20 hover:border-border/90 transition-all flex flex-col gap-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center">
                {/* Field Label Input */}
                <div className="sm:col-span-6 flex flex-col gap-1">
                  <Input
                    value={field.label}
                    onChange={(e) => updateField(index, { label: e.target.value })}
                    placeholder={t('registrationFields.labelPlaceholder')}
                    className="h-9 text-xs sm:text-sm rounded-xl bg-background/50"
                  />
                </div>

                {/* Field Type Select */}
                <div className="sm:col-span-4 flex items-center gap-1.5">
                  <select
                    value={field.type}
                    onChange={(e) =>
                      updateField(index, { type: e.target.value as RegistrationFieldType })
                    }
                    className="flex h-9 w-full rounded-xl border border-input bg-background/50 px-2.5 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="text">{t('registrationFields.types.text')}</option>
                    <option value="number">{t('registrationFields.types.number')}</option>
                    <option value="date">{t('registrationFields.types.date')}</option>
                    <option value="tel">{t('registrationFields.types.tel')}</option>
                    <option value="email">{t('registrationFields.types.email')}</option>
                    <option value="select">{t('registrationFields.types.select')}</option>
                    <option value="checkbox">{t('registrationFields.types.checkbox')}</option>
                  </select>
                </div>

                {/* Delete Button */}
                <div className="sm:col-span-2 flex items-center justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeField(index)}
                    title={t('registrationFields.removeField')}
                    className="h-8 w-8 rounded-lg text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>

              {/* Supporting Options row (Required toggle, Placeholder, Select Options) */}
              <div className="flex items-center gap-4 flex-wrap pt-1 border-t border-border/40 text-xs">
                {/* Required toggle */}
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(e) => updateField(index, { required: e.target.checked })}
                    className="rounded border-border text-primary focus:ring-primary size-3.5 cursor-pointer"
                  />
                  <span className={field.required ? 'font-bold text-primary' : 'text-muted-foreground'}>
                    {t('registrationFields.requiredToggle')}
                  </span>
                </label>

                {/* Placeholder input */}
                {field.type !== 'checkbox' && (
                  <div className="flex-1 min-w-[140px]">
                    <Input
                      value={field.placeholder || ''}
                      onChange={(e) => updateField(index, { placeholder: e.target.value })}
                      placeholder={t('registrationFields.placeholderHint')}
                      className="h-7 text-xs rounded-lg bg-background/30"
                    />
                  </div>
                )}

                {/* Comma-separated options for select */}
                {field.type === 'select' && (
                  <div className="w-full flex flex-col gap-1 pt-1">
                    <span className="text-[11px] text-muted-foreground">
                      {t('registrationFields.selectOptionsHelp')}
                    </span>
                    <Input
                      value={(field.options || []).join(', ')}
                      onChange={(e) =>
                        updateField(index, {
                          options: e.target.value
                            .split(',')
                            .map((o) => o.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="np. S, M, L, XL, 2XL"
                      className="h-8 text-xs font-mono rounded-lg bg-background/40"
                    />
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {/* Add custom field button */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addCustomField}
          className="rounded-xl gap-1.5 text-xs h-9 self-start border-dashed border-border/80 hover:border-primary/60 hover:bg-primary/5 mt-1"
        >
          <Plus className="size-3.5 text-primary" />
          <span>{t('registrationFields.addCustomField')}</span>
        </Button>
      </div>
    </div>
  );
}
