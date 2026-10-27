import { describe, expect, it } from 'vitest';
import { mergePlayerName, normalizeNickname, resolveProfileIdentity, splitFullName } from './identity';

describe('player identity', () => {
  it('merges name and surname', () => {
    expect(mergePlayerName(' Jan ', ' Kowalski ')).toBe('Jan Kowalski');
    expect(mergePlayerName('Jan', '')).toBe('Jan');
  });

  it('splits a full name at the first space', () => {
    expect(splitFullName('Jan van Dam')).toEqual({ firstName: 'Jan', lastName: 'van Dam' });
    expect(splitFullName('Jan')).toEqual({ firstName: 'Jan', lastName: '' });
    expect(splitFullName(null)).toEqual({ firstName: '', lastName: '' });
  });

  it('ignores a legacy nickname equal to the full name', () => {
    expect(resolveProfileIdentity({ fullName: 'Jan Kowalski', nickname: 'Jan Kowalski' })).toEqual({
      firstName: 'Jan',
      lastName: 'Kowalski',
      nickname: '',
    });
    expect(resolveProfileIdentity({ fullName: 'Jan Kowalski', nickname: 'Viper' }).nickname).toBe('Viper');
  });

  it('keeps the nickname when there is no full name', () => {
    expect(resolveProfileIdentity({ fullName: null, nickname: 'Viper' })).toEqual({
      firstName: '',
      lastName: '',
      nickname: 'Viper',
    });
  });

  it('strips a leading @ from nicknames', () => {
    expect(normalizeNickname('@Viper')).toBe('Viper');
  });
});
