import { test as baseTest, expect } from '@playwright/test';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';
import { TournamentRosterPage } from '../page-objects/TournamentRosterPage';
import { MatchScorerPage } from '../page-objects/MatchScorerPage';
import { PlayerJoinPage } from '../page-objects/PlayerJoinPage';

export interface TestFixtures {
  tournamentWizard: TournamentWizardPage;
  tournamentRoster: TournamentRosterPage;
  matchScorer: MatchScorerPage;
  playerJoin: PlayerJoinPage;
}

export const test = baseTest.extend<TestFixtures>({
  tournamentWizard: async ({ page }, use) => {
    await use(new TournamentWizardPage(page));
  },
  tournamentRoster: async ({ page }, use) => {
    await use(new TournamentRosterPage(page));
  },
  matchScorer: async ({ page }, use) => {
    await use(new MatchScorerPage(page));
  },
  playerJoin: async ({ page }, use) => {
    await use(new PlayerJoinPage(page));
  },
});

export { expect };
