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
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { TooltipGuide } from '@/components/ui/tooltip';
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

  // Resilient translation lookup guarding against missing keys or raw namespace path output
  const tr = (
    key: string,
    fallbackPl: string,
    fallbackEn: string,
    values?: Record<string, string | number>
  ) => {
    try {
      const res = t(key, values);
      if (!res || res === key || res.includes('registrationFields.') || res.startsWith('Tournament.')) {
        return isPl ? fallbackPl : fallbackEn;
      }
      return res;
    } catch {
      return isPl ? fallbackPl : fallbackEn;
    }
  };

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
    <div className="flex flex-col gap-5 col-span-full pt-6 mt-2 border-t border-border/70">
      {/* Hidden input for server actions receiving formData */}
      <input type="hidden" name="registration_fields" value={JSON.stringify(fields)} />

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Label className="flex items-center gap-2 text-sm font-bold">
            <ListPlus className="size-5 text-muted-foreground shrink-0" />
            <span>
              {tr('registrationFields.title', 'Dodatkowe pola rejestracji graczy', 'Custom Player Registration Fields')}
            </span>
          </Label>
          <Badge variant="outline" className="text-xs font-mono rounded-lg border-border/70 ml-auto shrink-0">
            {tr(
              'registrationFields.countBadge',
              `${fields.length} pól`,
              `${fields.length} fields`,
              { count: fields.length }
            )}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {tr(
            'registrationFields.desc',
            'Określ dane, które gracze muszą lub mogą podać podczas dołączania do turnieju (np. data urodzenia, wiek, numer telefonu, rozmiar koszulki, klub).',
            'Specify data players must or can provide when joining the tournament (e.g. date of birth, age, phone number, t-shirt size, club).'
          )}
        </p>
      </div>

      {/* 1-Click Presets */}
      <div className="flex flex-col gap-2.5 p-3.5 sm:p-4 rounded-2xl bg-muted/20 border border-border/40">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-muted-foreground" />
          <span>{tr('registrationFields.presetsTitle', 'Gotowe szablony (1-klik)', '1-Click Presets')}</span>
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
          {REGISTRATION_FIELD_PRESETS.map((preset, idx) => {
            const isAlreadyAdded = fields.some((f) => f.id === preset.id);
            const label = isPl ? preset.defaultLabelPl : preset.defaultLabelEn;
            const isLastOdd = idx === REGISTRATION_FIELD_PRESETS.length - 1;

            return (
              <Button
                key={preset.id}
                type="button"
                variant={isAlreadyAdded ? 'secondary' : 'outline'}
                size="sm"
                disabled={isAlreadyAdded}
                onClick={() => addPreset(preset)}
                className={`min-h-8 h-auto py-1.5 px-3 rounded-xl text-xs gap-1.5 transition-all font-medium flex items-center justify-center text-center leading-tight w-full whitespace-normal ${
                  isLastOdd ? 'col-span-2' : ''
                } ${
                  isAlreadyAdded
                    ? 'opacity-40 border-border/40 bg-muted/20'
                    : 'border-border/50 bg-card/40 hover:border-primary/50 hover:bg-primary/5'
                }`}
              >
                <span className="shrink-0 flex items-center">{TYPE_ICONS[preset.type]}</span>
                <span className="line-clamp-2 text-center leading-tight">{label}</span>
                {!isAlreadyAdded && <Plus className="size-3.5 text-primary ml-0.5 shrink-0" />}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Configured Fields List */}
      <div className="flex flex-col gap-3.5 mt-1">
        {fields.length === 0 ? (
          <div className="p-6 border border-dashed border-border/50 rounded-2xl bg-card/15 text-center flex flex-col items-center justify-center gap-2">
            <Users className="size-8 text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground max-w-sm">
              {tr(
                'registrationFields.empty',
                'Brak skonfigurowanych pól rejestracji. Gracze podają tylko swój pseudonim.',
                'No custom registration fields configured. Players only enter their nickname.'
              )}
            </p>
          </div>
        ) : (
          fields.map((field, index) => (
            <div
              key={field.id}
              className="p-4 sm:p-5 rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] hover:border-border/80 transition-all flex flex-col gap-4 shadow-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 items-end">
                {/* Field Label Input */}
                <div className="sm:col-span-6 flex flex-col gap-1.5">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Text className="size-3.5 text-muted-foreground" />
                    <span>{tr('registrationFields.labelTitle', 'Nazwa pola', 'Field Label')}</span>
                  </Label>
                  <Input
                    value={field.label}
                    onChange={(e) => updateField(index, { label: e.target.value })}
                    placeholder={tr(
                      'registrationFields.labelPlaceholder',
                      'Nazwa pola (np. Klub lub Rozmiar koszulki)',
                      'Field label (e.g. Club or T-shirt size)'
                    )}
                    className="h-10 text-base sm:text-sm rounded-xl bg-card border-border/70 hover:border-border text-foreground shadow-xs focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors"
                  />
                </div>

                {/* Field Type Select */}
                <div className="sm:col-span-5 flex flex-col gap-1.5">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    {TYPE_ICONS[field.type]}
                    <span>{tr('registrationFields.typeTitle', 'Typ danych', 'Data Type')}</span>
                  </Label>
                  <select
                    value={field.type}
                    onChange={(e) =>
                      updateField(index, { type: e.target.value as RegistrationFieldType })
                    }
                    className="flex h-10 w-full rounded-xl border border-border/70 hover:border-border bg-card shadow-xs px-3 py-1.5 text-base sm:text-sm text-foreground outline-none focus:outline-none focus-visible:outline-none focus:border-primary focus-visible:border-primary focus:ring-1 focus:ring-primary/40 focus-visible:ring-1 focus-visible:ring-primary/40 focus:ring-offset-0 focus-visible:ring-offset-0 transition-colors cursor-pointer"
                  >
                    <option value="text">{tr('registrationFields.types.text', 'Tekst', 'Text')}</option>
                    <option value="number">{tr('registrationFields.types.number', 'Liczba', 'Number')}</option>
                    <option value="date">{tr('registrationFields.types.date', 'Data', 'Date')}</option>
                    <option value="tel">{tr('registrationFields.types.tel', 'Telefon', 'Phone')}</option>
                    <option value="email">{tr('registrationFields.types.email', 'E-mail', 'Email')}</option>
                    <option value="select">{tr('registrationFields.types.select', 'Lista wyboru', 'Select dropdown')}</option>
                    <option value="checkbox">{tr('registrationFields.types.checkbox', 'Pole wyboru (Zgoda)', 'Checkbox (Consent)')}</option>
                  </select>
                </div>

                {/* Delete Button */}
                <div className="sm:col-span-1 flex items-center justify-end pb-0.5">
                  <TooltipGuide content={tr('registrationFields.removeField', 'Usuń pole', 'Remove field')}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeField(index)}
                      aria-label={tr('registrationFields.removeField', 'Usuń pole', 'Remove field')}
                      className="size-9 rounded-xl text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 shrink-0"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </TooltipGuide>
                </div>
              </div>

              {/* Supporting Options row (Required toggle, Placeholder) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                {/* Required toggle */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateField(index, { required: !field.required });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      updateField(index, { required: !field.required });
                    }
                  }}
                  className="flex items-center gap-2.5 cursor-pointer select-none py-1 outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 rounded-lg"
                >
                  <Checkbox
                    id={`field-required-${field.id}`}
                    checked={field.required}
                    onCheckedChange={(checked) =>
                      updateField(index, { required: Boolean(checked) })
                    }
                    onClick={(e) => e.stopPropagation()}
                    tabIndex={-1}
                  />
                  <span className={field.required ? 'font-semibold text-primary' : 'text-muted-foreground'}>
                    {tr('registrationFields.requiredToggle', 'Wymagane przy zapisie', 'Required on registration')}
                  </span>
                </div>

                {/* Placeholder input (for text/number/tel/email/date) */}
                {field.type !== 'checkbox' && (
                  <div className="flex items-center gap-2 sm:max-w-xs w-full">
                    <span className="text-[11px] text-muted-foreground shrink-0 hidden sm:inline">
                      {isPl ? 'Podpowiedź:' : 'Hint:'}
                    </span>
                    <Input
                      value={field.placeholder || ''}
                      onChange={(e) => updateField(index, { placeholder: e.target.value })}
                      placeholder={tr(
                        'registrationFields.placeholderHint',
                        'Tekst podpowiedzi (opcjonalny)...',
                        'Placeholder hint (optional)...'
                      )}
                      className="h-9 text-base sm:text-xs rounded-xl bg-card border-border/70 hover:border-border text-foreground shadow-xs focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors w-full"
                    />
                  </div>
                )}
              </div>

              {/* Comma-separated options for select */}
              {field.type === 'select' && (
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground font-medium">
                    {tr(
                      'registrationFields.selectOptionsHelp',
                      'Opcje listy rozwijanej (oddzielone przecinkami)',
                      'Dropdown select options (separated by commas)'
                    )}
                  </Label>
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
                    placeholder={tr(
                      'registrationFields.selectOptionsPlaceholder',
                      'np. S, M, L, XL, 2XL',
                      'e.g. S, M, L, XL, 2XL'
                    )}
                    className="h-9 text-base sm:text-xs font-mono rounded-xl bg-card border-border/70 hover:border-border text-foreground shadow-xs focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors"
                  />
                </div>
              )}
            </div>
          ))
        )}

        {/* Add custom field button */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addCustomField}
          className="rounded-xl gap-2 text-xs font-semibold h-10 px-4 self-start border-dashed border-border/70 hover:border-primary/60 hover:bg-primary/5 mt-2 transition-all enabled:active:scale-[0.97]"
        >
          <Plus className="size-4 text-primary" />
          <span>{tr('registrationFields.addCustomField', 'Dodaj własne pole', 'Add custom field')}</span>
        </Button>
      </div>
    </div>
  );
}
