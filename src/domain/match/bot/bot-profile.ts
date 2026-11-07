export interface BotProfile {
  level: number;
  nameKey: string;
  defaultName: string;
  targetAverage: number;
  standardDeviation: number;
  doubleRate: number; // 0.0 to 1.0 (probability of hitting double when on a finish)
  cricketMpr: number; // Marks per round in Cricket (1.0 to 5.0)
}

export const BOT_DIFFICULTY_LEVELS: readonly BotProfile[] = [
  {
    level: 1,
    nameKey: 'bot.level1',
    defaultName: 'DartBot (Rookie)',
    targetAverage: 32,
    standardDeviation: 15,
    doubleRate: 0.10,
    cricketMpr: 1.2,
  },
  {
    level: 2,
    nameKey: 'bot.level2',
    defaultName: 'DartBot (Amateur)',
    targetAverage: 42,
    standardDeviation: 17,
    doubleRate: 0.16,
    cricketMpr: 1.6,
  },
  {
    level: 3,
    nameKey: 'bot.level3',
    defaultName: 'DartBot (Pub League)',
    targetAverage: 52,
    standardDeviation: 18,
    doubleRate: 0.22,
    cricketMpr: 2.1,
  },
  {
    level: 4,
    nameKey: 'bot.level4',
    defaultName: 'DartBot (Club Regular)',
    targetAverage: 62,
    standardDeviation: 19,
    doubleRate: 0.28,
    cricketMpr: 2.6,
  },
  {
    level: 5,
    nameKey: 'bot.level5',
    defaultName: 'DartBot (Advanced)',
    targetAverage: 72,
    standardDeviation: 19,
    doubleRate: 0.35,
    cricketMpr: 3.2,
  },
  {
    level: 6,
    nameKey: 'bot.level6',
    defaultName: 'DartBot (Master)',
    targetAverage: 82,
    standardDeviation: 18,
    doubleRate: 0.42,
    cricketMpr: 3.8,
  },
  {
    level: 7,
    nameKey: 'bot.level7',
    defaultName: 'DartBot (PDC Pro)',
    targetAverage: 95,
    standardDeviation: 16,
    doubleRate: 0.52,
    cricketMpr: 4.4,
  },
] as const;

export const DEFAULT_BOT_LEVEL = 3;

export function getBotProfile(level: number): BotProfile {
  const profile = BOT_DIFFICULTY_LEVELS.find((p) => p.level === level);
  if (profile) return profile;
  if (level < 1) return BOT_DIFFICULTY_LEVELS[0];
  return BOT_DIFFICULTY_LEVELS[BOT_DIFFICULTY_LEVELS.length - 1];
}

export function isBotPlayerId(playerId: string | null | undefined): boolean {
  if (!playerId) return false;
  return playerId.startsWith('bot:') || playerId === 'dartbot';
}

export function createBotPlayerId(level: number): string {
  return `bot:${level}`;
}

export function parseBotLevelFromId(playerId: string): number {
  if (playerId.startsWith('bot:')) {
    const parsed = parseInt(playerId.replace('bot:', ''), 10);
    return isNaN(parsed) ? DEFAULT_BOT_LEVEL : parsed;
  }
  return DEFAULT_BOT_LEVEL;
}
