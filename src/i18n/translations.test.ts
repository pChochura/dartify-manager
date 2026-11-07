import { describe, it, expect } from 'vitest';
import { IntlMessageFormat } from 'intl-messageformat';
import enMessages from '../../messages/en.json';
import plMessages from '../../messages/pl.json';

function validateMessageTree(
  obj: Record<string, unknown>,
  locale: string,
  path = ''
): { path: string; error?: string; raw: string; formatted: string }[] {
  const issues: { path: string; error?: string; raw: string; formatted: string }[] = [];

  for (const [key, value] of Object.entries(obj)) {
    const currentPath = path ? `${path}.${key}` : key;
    if (typeof value === 'object' && value !== null) {
      issues.push(
        ...validateMessageTree(value as Record<string, unknown>, locale, currentPath)
      );
    } else if (typeof value === 'string') {
      const matches = Array.from(value.matchAll(/\{([a-zA-Z0-9_]+)/g));
      if (matches.length > 0) {
        const dummyParams: Record<string, string | number> = {};
        for (const m of matches) {
          const varName = m[1];
          if (varName === 'count' || varName.endsWith('Count') || varName === 'players' || varName === 'max') {
            dummyParams[varName] = 2;
          } else {
            dummyParams[varName] = 'TEST_VALUE';
          }
        }
        try {
          const mf = new IntlMessageFormat(value, locale);
          const formatted = mf.format(dummyParams) as string;
          if (formatted.includes('{') || formatted.includes('}')) {
            issues.push({
              path: currentPath,
              error: 'Formatted string still contains literal curly braces',
              raw: value,
              formatted,
            });
          }
        } catch (err) {
          issues.push({
            path: currentPath,
            error: (err as Error).message,
            raw: value,
            formatted: '',
          });
        }
      }
    }
  }

  return issues;
}

describe('i18n message interpolation', () => {
  it('correctly interpolates nicknameTaken in English and Polish', () => {
    const mfEn = new IntlMessageFormat(
      enMessages.Tournament.playersManagement.nicknameTaken,
      'en'
    );
    expect(mfEn.format({ name: 'DartMaster' })).toBe(
      'Player with nickname "DartMaster" is already registered in this tournament.'
    );

    const mfPl = new IntlMessageFormat(
      plMessages.Tournament.playersManagement.nicknameTaken,
      'pl'
    );
    expect(mfPl.format({ name: 'DartMaster' })).toBe(
      'Gracz o pseudonimie "DartMaster" jest już zapisany w tym turnieju.'
    );
  });

  it('correctly interpolates PlayerJoin taken error in English and Polish', () => {
    const mfEn = new IntlMessageFormat(enMessages.PlayerJoin.errors.taken, 'en');
    expect(mfEn.format({ name: 'DartMaster' })).toBe(
      'Nickname "DartMaster" is already taken. Please choose another one.'
    );

    const mfPl = new IntlMessageFormat(plMessages.PlayerJoin.errors.taken, 'pl');
    expect(mfPl.format({ name: 'DartMaster' })).toBe(
      'Pseudonim "DartMaster" jest już zajęty. Wybierz inny.'
    );
  });

  it('correctly translates winner in Tournament.bracket and MatchDetails in English and Polish', () => {
    expect(enMessages.Tournament.bracket.winner).toBe('Winner');
    expect(plMessages.Tournament.bracket.winner).toBe('Zwycięzca');
    expect(enMessages.MatchDetails.winner).toBe('Winner');
    expect(plMessages.MatchDetails.winner).toBe('Zwycięzca');
  });

  it('correctly translates Tournament.playerDetails.viewProfile and close in English and Polish', () => {
    expect(enMessages.Tournament.playerDetails.viewProfile).toBe('View profile');
    expect(plMessages.Tournament.playerDetails.viewProfile).toBe('Zobacz profil');
    expect(enMessages.Tournament.playerDetails.close).toBe('Close');
    expect(plMessages.Tournament.playerDetails.close).toBe('Zamknij');
    expect(enMessages.Tournament.close).toBe('Close');
    expect(plMessages.Tournament.close).toBe('Zamknij');
  });

  it('correctly translates PlayerJoin.cancel and Player.Join.cancel in English and Polish', () => {
    expect(enMessages.PlayerJoin.cancel).toBe('Cancel');
    expect(plMessages.PlayerJoin.cancel).toBe('Anuluj');
    expect(enMessages.Player.Join.cancel).toBe('Cancel');
    expect(plMessages.Player.Join.cancel).toBe('Anuluj');
    expect(enMessages.PlayerJoin.editRegistration.cancel).toBe('Cancel');
    expect(plMessages.PlayerJoin.editRegistration.cancel).toBe('Anuluj');
  });

  it('correctly translates TV and bracket stage keys with proper Slavic pluralization', () => {
    expect(enMessages.Tournament.bracket.recentResults).toBe('Recent Results');
    expect(plMessages.Tournament.bracket.recentResults).toBe('Ostatnie wyniki');
    expect(enMessages.Tournament.bracket.noMatchesInRound).toBe('No matches completed yet');
    expect(plMessages.Tournament.bracket.noMatchesInRound).toBe('Brak rozegranych meczów');
    expect(enMessages.TV.views.split).toBe('Split View');
    expect(plMessages.TV.views.split).toBe('Widok dzielony');

    const mfEnBoards = new IntlMessageFormat(enMessages.TV.boardsCount, 'en');
    expect(mfEnBoards.format({ count: 1 })).toBe('1 board');
    expect(mfEnBoards.format({ count: 4 })).toBe('4 boards');

    const mfPlBoards = new IntlMessageFormat(plMessages.TV.boardsCount, 'pl');
    expect(mfPlBoards.format({ count: 1 })).toBe('1 tarcza');
    expect(mfPlBoards.format({ count: 2 })).toBe('2 tarcze');
    expect(mfPlBoards.format({ count: 5 })).toBe('5 tarcz');

    const mfEnGroups = new IntlMessageFormat(enMessages.GroupStage.groupsCount, 'en');
    expect(mfEnGroups.format({ count: 1 })).toBe('1 group');
    expect(mfEnGroups.format({ count: 2 })).toBe('2 groups');

    const mfPlGroups = new IntlMessageFormat(plMessages.GroupStage.groupsCount, 'pl');
    expect(mfPlGroups.format({ count: 1 })).toBe('1 grupa');
    expect(mfPlGroups.format({ count: 2 })).toBe('2 grupy');
    expect(mfPlGroups.format({ count: 5 })).toBe('5 grup');

    const mfEnTurnsOne = new IntlMessageFormat(enMessages.Tournament.maxTurnsRoundsOne, 'en');
    const mfEnTurns = new IntlMessageFormat(enMessages.Tournament.maxTurnsRounds, 'en');
    expect(mfEnTurnsOne.format({ count: 1 })).toBe('1 round');
    expect(mfEnTurns.format({ count: 18 })).toBe('18 rounds');

    const mfPlTurnsOne = new IntlMessageFormat(plMessages.Tournament.maxTurnsRoundsOne, 'pl');
    const mfPlTurnsFew = new IntlMessageFormat(plMessages.Tournament.maxTurnsRoundsFew, 'pl');
    const mfPlTurns = new IntlMessageFormat(plMessages.Tournament.maxTurnsRounds, 'pl');
    expect(mfPlTurnsOne.format({ count: 1 })).toBe('1 kolejka');
    expect(mfPlTurnsFew.format({ count: 22 })).toBe('22 kolejki');
    expect(mfPlTurns.format({ count: 18 })).toBe('18 kolejek');
    expect(enMessages.Tournament.maxTurnsCustom).toBe('Custom');
    expect(plMessages.Tournament.maxTurnsCustom).toBe('Własna');
  });

  it('contains no uninterpolated placeholders across all English messages', () => {
    const issues = validateMessageTree(enMessages, 'en');
    expect(issues).toEqual([]);
  });

  it('contains no uninterpolated placeholders across all Polish messages', () => {
    const issues = validateMessageTree(plMessages, 'pl');
    expect(issues).toEqual([]);
  });

  it('enforces 100% translation key parity between English and Polish', () => {
    function getAllKeys(obj: Record<string, unknown>, prefix = ''): string[] {
      const keys: string[] = [];
      for (const [key, value] of Object.entries(obj)) {
        const fullPath = prefix ? `${prefix}.${key}` : key;
        if (typeof value === 'object' && value !== null) {
          keys.push(...getAllKeys(value as Record<string, unknown>, fullPath));
        } else {
          keys.push(fullPath);
        }
      }
      return keys.sort();
    }

    const enKeys = getAllKeys(enMessages);
    const plKeys = getAllKeys(plMessages);

    const missingInPl = enKeys.filter((k) => !plKeys.includes(k));
    const missingInEn = plKeys.filter((k) => !enKeys.includes(k));

    expect(missingInPl, 'Keys present in en.json but missing in pl.json').toEqual([]);
    expect(missingInEn, 'Keys present in pl.json but missing in en.json').toEqual([]);
  });

  it('correctly translates newly resolved keys with proper pluralization', () => {
    // Tournament.startDialog.groupPlayerCount
    const mfEnCount = new IntlMessageFormat(enMessages.Tournament.startDialog.groupPlayerCount, 'en');
    expect(mfEnCount.format({ count: 1 })).toBe('1 player');
    expect(mfEnCount.format({ count: 4 })).toBe('4 players');

    const mfPlCount = new IntlMessageFormat(plMessages.Tournament.startDialog.groupPlayerCount, 'pl');
    expect(mfPlCount.format({ count: 1 })).toBe('1 gracz');
    expect(mfPlCount.format({ count: 2 })).toBe('2 gracze');
    expect(mfPlCount.format({ count: 4 })).toBe('4 gracze');
    expect(mfPlCount.format({ count: 5 })).toBe('5 graczy');
    expect(mfPlCount.format({ count: 22 })).toBe('22 gracze');

    // Common keys
    expect(enMessages.Common.clear).toBe('Clear');
    expect(plMessages.Common.clear).toBe('Wyczyść');
    expect(enMessages.Common.saving).toBe('Saving...');
    expect(plMessages.Common.saving).toBe('Zapisywanie...');

    // Tournament.selectOption & clearSeed
    expect(enMessages.Tournament.selectOption).toBe('Select an option');
    expect(plMessages.Tournament.selectOption).toBe('Wybierz opcję');
    expect(enMessages.Tournament.playerDetails.clearSeed).toBe('Clear seed');
    expect(plMessages.Tournament.playerDetails.clearSeed).toBe('Wyczyść rozstawienie');

    // ScorerHub pairStation keys
    expect(enMessages.ScorerHub.refereeShort).toBe('Referee');
    expect(plMessages.ScorerHub.refereeShort).toBe('Sędzia');
    expect(enMessages.ScorerHub.pairStationCodePlaceholder).toBe('e.g. 4X8K');
    expect(plMessages.ScorerHub.pairStationCodePlaceholder).toBe('np. 4X8K');
    expect(enMessages.ScorerHub.pairStationFailed).toBe('Failed to pair station.');
    expect(plMessages.ScorerHub.pairStationFailed).toBe('Nie udało się sparować stacji.');
    expect(enMessages.ScorerHub.pairStationConnectionError).toBe('Connection error while pairing station.');
    expect(plMessages.ScorerHub.pairStationConnectionError).toBe('Błąd połączenia podczas parowania stacji.');

    // PlayerJoin & PlayerInPlay keys
    expect(enMessages.PlayerJoin.doublesRegModeIndividualsDesc).toContain('Individual registration:');
    expect(plMessages.PlayerJoin.doublesRegModeIndividualsDesc).toContain('Rejestracja indywidualna:');
    expect(enMessages.PlayerInPlay.refereeDutyBadge).toBe('Referee Duty');
    expect(plMessages.PlayerInPlay.refereeDutyBadge).toBe('Dyżur sędziowski');
    expect(enMessages.PlayerInPlay.refereeDuty).toBe('Officiate Match');
    expect(plMessages.PlayerInPlay.refereeDuty).toBe('Sędziuj mecz');
  });
});
