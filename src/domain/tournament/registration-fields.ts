import { err, ok, type Result } from '@/lib/result';

export type RegistrationFieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'tel'
  | 'email'
  | 'select'
  | 'checkbox';

export interface RegistrationFieldDefinition {
  id: string;
  label: string;
  type: RegistrationFieldType;
  required: boolean;
  placeholder?: string;
  description?: string;
  options?: string[];
}

export type RegistrationData = Record<string, string | number | boolean>;

export interface RegistrationFieldPreset {
  id: string;
  nameKey: string;
  defaultLabelEn: string;
  defaultLabelPl: string;
  type: RegistrationFieldType;
  required: boolean;
  placeholderEn?: string;
  placeholderPl?: string;
  options?: string[];
}

export const REGISTRATION_FIELD_PRESETS: RegistrationFieldPreset[] = [
  {
    id: 'birth_date',
    nameKey: 'birthDate',
    defaultLabelEn: 'Date of birth',
    defaultLabelPl: 'Data urodzenia',
    type: 'date',
    required: false,
  },
  {
    id: 'age',
    nameKey: 'age',
    defaultLabelEn: 'Age',
    defaultLabelPl: 'Wiek',
    type: 'number',
    required: false,
    placeholderEn: 'e.g. 28',
    placeholderPl: 'np. 28',
  },
  {
    id: 'phone',
    nameKey: 'phone',
    defaultLabelEn: 'Phone number',
    defaultLabelPl: 'Numer telefonu',
    type: 'tel',
    required: false,
    placeholderEn: 'e.g. +48 600 123 456',
    placeholderPl: 'np. +48 600 123 456',
  },
  {
    id: 'club',
    nameKey: 'club',
    defaultLabelEn: 'Club / Team',
    defaultLabelPl: 'Klub / Drużyna',
    type: 'text',
    required: false,
    placeholderEn: 'e.g. Darts Club Warsaw',
    placeholderPl: 'np. Warszawski Klub Darta',
  },
  {
    id: 'tshirt_size',
    nameKey: 'tshirtSize',
    defaultLabelEn: 'T-shirt size',
    defaultLabelPl: 'Rozmiar koszulki',
    type: 'select',
    required: false,
    options: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
  },
  {
    id: 'dart_setup',
    nameKey: 'dartSetup',
    defaultLabelEn: 'Dart weight / Setup',
    defaultLabelPl: 'Waga lotki / Setup',
    type: 'text',
    required: false,
    placeholderEn: 'e.g. 23g tungsten',
    placeholderPl: 'np. 23g wolfram',
  },
  {
    id: 'regulations_accepted',
    nameKey: 'regulations',
    defaultLabelEn: 'I accept tournament regulations',
    defaultLabelPl: 'Akceptuję regulamin turnieju',
    type: 'checkbox',
    required: true,
  },
];

const VALID_TYPES = new Set<RegistrationFieldType>([
  'text',
  'number',
  'date',
  'tel',
  'email',
  'select',
  'checkbox',
]);

export function parseRegistrationFieldsJson(json: unknown): RegistrationFieldDefinition[] {
  if (!json) return [];
  let parsed: unknown = json;
  if (typeof json === 'string') {
    try {
      parsed = JSON.parse(json);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(parsed)) return [];

  const results: RegistrationFieldDefinition[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const { id, label, type, required, placeholder, description, options } = item as Record<string, unknown>;
    if (typeof id !== 'string' || !id.trim()) continue;
    if (typeof label !== 'string' || !label.trim()) continue;
    if (typeof type !== 'string' || !VALID_TYPES.has(type as RegistrationFieldType)) continue;

    const def: RegistrationFieldDefinition = {
      id: id.trim(),
      label: label.trim(),
      type: type as RegistrationFieldType,
      required: Boolean(required),
    };

    if (typeof placeholder === 'string' && placeholder.trim()) def.placeholder = placeholder.trim();
    if (typeof description === 'string' && description.trim()) def.description = description.trim();
    if (Array.isArray(options)) {
      def.options = options.filter((opt): opt is string => typeof opt === 'string' && opt.trim().length > 0);
    }

    results.push(def);
  }

  return results;
}

export function validatePlayerRegistrationData(
  fields: RegistrationFieldDefinition[],
  data: unknown
): Result<RegistrationData> {
  const input = (data && typeof data === 'object' && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const cleanData: RegistrationData = {};

  for (const field of fields) {
    const rawValue = input[field.id];

    // Checkbox validation
    if (field.type === 'checkbox') {
      const boolVal = rawValue === true || rawValue === 'true' || rawValue === 'on';
      if (field.required && !boolVal) {
        return err('invalid_input', `Field "${field.label}" must be accepted.`);
      }
      cleanData[field.id] = boolVal;
      continue;
    }

    // Required check for text/number/date/select/tel/email
    const strVal = rawValue !== undefined && rawValue !== null ? String(rawValue).trim() : '';
    if (field.required && !strVal) {
      return err('invalid_input', `Field "${field.label}" is required.`);
    }

    if (!strVal) {
      continue;
    }

    if (field.type === 'number') {
      const num = Number(strVal);
      if (isNaN(num)) {
        return err('invalid_input', `Field "${field.label}" must be a valid number.`);
      }
      cleanData[field.id] = num;
      continue;
    }

    if (field.type === 'date') {
      const parsedDate = new Date(strVal);
      if (isNaN(parsedDate.getTime())) {
        return err('invalid_input', `Field "${field.label}" must be a valid date.`);
      }
      cleanData[field.id] = strVal;
      continue;
    }

    if (field.type === 'select') {
      if (field.options && field.options.length > 0 && !field.options.includes(strVal)) {
        return err('invalid_input', `Invalid option selected for "${field.label}".`);
      }
      cleanData[field.id] = strVal;
      continue;
    }

    cleanData[field.id] = strVal;
  }

  return ok(cleanData);
}
