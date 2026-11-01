import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

function getNestedKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  let keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys = keys.concat(getNestedKeys(value as Record<string, unknown>, fullPath));
    } else {
      keys.push(fullPath);
    }
  }
  return keys;
}

function getValueByPath(obj: Record<string, unknown>, pathStr: string): unknown {
  const parts = pathStr.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (!current || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function extractPlaceholders(text: string): string[] {
  // Collapse ICU plural blocks: {count, plural, one {...} few {...} ...} into just {count}
  const clean = text.replace(/\{([a-zA-Z0-9_]+),\s*plural,[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, '{$1}');
  const matches = clean.match(/\{([a-zA-Z0-9_]+)\}/g);
  if (!matches) return [];
  return Array.from(new Set(matches.map((m) => m.slice(1, -1)))).sort();
}

describe('i18n Translation & Parameter Parity', () => {
  const root = process.cwd();
  const enRaw = fs.readFileSync(path.join(root, 'messages/en.json'), 'utf-8');
  const plRaw = fs.readFileSync(path.join(root, 'messages/pl.json'), 'utf-8');

  const en = JSON.parse(enRaw);
  const pl = JSON.parse(plRaw);

  const enKeys = getNestedKeys(en).sort();
  const plKeys = getNestedKeys(pl).sort();

  it('maintains 100% key parity between en.json and pl.json', () => {
    const missingInPl = enKeys.filter((k) => !plKeys.includes(k));
    const missingInEn = plKeys.filter((k) => !enKeys.includes(k));

    expect(
      missingInPl,
      `Keys present in en.json but missing in pl.json: ${missingInPl.join(', ')}`
    ).toEqual([]);

    expect(
      missingInEn,
      `Keys present in pl.json but missing in en.json: ${missingInEn.join(', ')}`
    ).toEqual([]);
  });

  it('ensures placeholder parameter parity across all corresponding keys', () => {
    const mismatches: { key: string; enParams: string[]; plParams: string[] }[] = [];

    for (const key of enKeys) {
      const enVal = getValueByPath(en, key);
      const plVal = getValueByPath(pl, key);

      if (typeof enVal === 'string' && typeof plVal === 'string') {
        const enParams = extractPlaceholders(enVal);
        const plParams = extractPlaceholders(plVal);

        if (enParams.join(',') !== plParams.join(',')) {
          mismatches.push({ key, enParams, plParams });
        }
      }
    }

    expect(
      mismatches,
      `Placeholder parameter mismatches found: ${JSON.stringify(mismatches, null, 2)}`
    ).toEqual([]);
  });
});
