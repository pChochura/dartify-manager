import { describe, expect, it } from 'vitest';
import {
  parseRegistrationFieldsJson,
  validatePlayerRegistrationData,
  type RegistrationFieldDefinition,
} from './registration-fields';

describe('registration-fields domain', () => {
  it('parses valid JSON into registration field definitions', () => {
    const raw = JSON.stringify([
      { id: 'birth_date', label: 'Date of birth', type: 'date', required: true },
      { id: 'age', label: 'Age', type: 'number', required: false, placeholder: '25' },
      { id: 'size', label: 'Size', type: 'select', required: true, options: ['S', 'M', 'L'] },
    ]);
    const fields = parseRegistrationFieldsJson(raw);
    expect(fields).toHaveLength(3);
    expect(fields[0]).toEqual({
      id: 'birth_date',
      label: 'Date of birth',
      type: 'date',
      required: true,
    });
    expect(fields[2].options).toEqual(['S', 'M', 'L']);
  });

  it('filters out invalid or empty entries in JSON', () => {
    const raw = JSON.stringify([
      { id: '', label: 'No ID', type: 'text' },
      { id: 'bad_type', label: 'Bad Type', type: 'unsupported' },
      null,
      { id: 'valid', label: 'Valid', type: 'text', required: true },
    ]);
    const fields = parseRegistrationFieldsJson(raw);
    expect(fields).toHaveLength(1);
    expect(fields[0].id).toBe('valid');
  });

  it('validates player registration data when all required fields are provided', () => {
    const fields: RegistrationFieldDefinition[] = [
      { id: 'birth_date', label: 'Birth date', type: 'date', required: true },
      { id: 'age', label: 'Age', type: 'number', required: false },
      { id: 'terms', label: 'Terms', type: 'checkbox', required: true },
    ];

    const result = validatePlayerRegistrationData(fields, {
      birth_date: '1995-05-15',
      age: '30',
      terms: true,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual({
        birth_date: '1995-05-15',
        age: 30,
        terms: true,
      });
    }
  });

  it('fails when a required field is missing', () => {
    const fields: RegistrationFieldDefinition[] = [
      { id: 'birth_date', label: 'Birth date', type: 'date', required: true },
    ];

    const result = validatePlayerRegistrationData(fields, {});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain('is required');
    }
  });

  it('fails when a required checkbox is not accepted', () => {
    const fields: RegistrationFieldDefinition[] = [
      { id: 'terms', label: 'Regulations', type: 'checkbox', required: true },
    ];

    const result = validatePlayerRegistrationData(fields, { terms: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain('must be accepted');
    }
  });

  it('fails when number field is not a number', () => {
    const fields: RegistrationFieldDefinition[] = [
      { id: 'age', label: 'Age', type: 'number', required: false },
    ];

    const result = validatePlayerRegistrationData(fields, { age: 'not-a-number' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain('must be a valid number');
    }
  });

  it('validates select options', () => {
    const fields: RegistrationFieldDefinition[] = [
      { id: 'size', label: 'T-Shirt', type: 'select', required: true, options: ['S', 'M', 'L'] },
    ];

    const invalid = validatePlayerRegistrationData(fields, { size: 'XL' });
    expect(invalid.ok).toBe(false);

    const valid = validatePlayerRegistrationData(fields, { size: 'M' });
    expect(valid.ok).toBe(true);
  });
});
