import { type Page, expect } from '@playwright/test';

export class TournamentRosterPage {
  constructor(private page: Page) {}

  async gotoRoster(tournamentId: string) {
    await this.page.goto(`/dashboard/tournaments/${tournamentId}?tab=roster`);
    await this.page.waitForLoadState('domcontentloaded');
  }

  async addPlayer(nickname: string) {
    // SingleAddForm input
    const input = this.page.locator('form input[placeholder*="gracza"], form input[placeholder*="player"], form input[maxlength="30"]').first();
    await input.waitFor({ state: 'visible' });
    await input.fill(nickname);
    await input.press('Enter');
    // Wait for player to appear in the list
    await expect(this.page.getByText(nickname, { exact: true }).first()).toBeVisible({ timeout: 5000 });
  }

  async addDoublesPair(player1: string, player2: string, teamName?: string) {
    const inputs = this.page.locator('form input');
    await inputs.nth(0).waitFor({ state: 'visible' });
    await inputs.nth(0).fill(player1);
    await inputs.nth(1).fill(player2);
    if (teamName) {
      await inputs.nth(2).fill(teamName);
    }
    const addBtn = this.page.locator('form button[type="submit"]');
    await addBtn.click();
    await expect(this.page.getByText(player1).first()).toBeVisible({ timeout: 5000 });
  }

  async addPlayers(nicknames: string[]) {
    for (const name of nicknames) {
      await this.addPlayer(name);
    }
  }

  async confirmAllAttendance() {
    // Refresh page so Server Component passes the fresh players list to the draft context
    await this.page.reload();
    await this.page.waitForLoadState('domcontentloaded');

    // The "Potwierdź (N)" / "Confirm (N)" bulk check-in button
    const confirmBtn = this.page.locator(
      'button:has-text("Potwierdź ("), button:has-text("Confirm ("), button[title*="wszystkich"], button[title*="all"]'
    ).first();
    if (await confirmBtn.isVisible({ timeout: 4000 }).catch(() => false)) {
      await confirmBtn.click();
      await this.page.waitForTimeout(500);
      await this.page.reload();
    }
  }

  async startTournament() {
    // Click the main "Rozpocznij turniej" / "Start Tournament" button in the status header
    const startBtn = this.page.locator('button:has-text("Rozpocznij turniej"), button:has-text("Start Tournament")');
    await startBtn.waitFor({ state: 'visible', timeout: 5000 });
    await startBtn.click();

    // Confirm dialog opens - submit button in dialog footer
    const dialogConfirmBtn = this.page.locator(
      '[role="dialog"] button:has-text("Confirm & Start"), [role="dialog"] button:has-text("Zatwierdź pary"), [role="dialog"] button:has-text("wystartuj turniej")'
    ).last();
    await dialogConfirmBtn.waitFor({ state: 'visible', timeout: 5000 });
    await dialogConfirmBtn.click();

    // Verify tournament is now in progress (start button turns into cancel/reset button)
    await expect(
      this.page.locator('button:has-text("Cancel & Reopen Setup"), button:has-text("Anuluj i wznów edycję")').first()
    ).toBeVisible({ timeout: 15_000 });
  }

  async getFirstMatchHref(tournamentId: string): Promise<string> {
    // Navigate to organizer tab (Board Monitor) where board matches are displayed
    await this.page.goto(`/dashboard/tournaments/${tournamentId}?tab=organizer`);
    await this.page.reload();
    await this.page.waitForLoadState('domcontentloaded');

    const matchLink = this.page.locator('a[href*="/match/"]').first();
    await matchLink.waitFor({ state: 'visible', timeout: 10_000 });
    const href = await matchLink.getAttribute('href');
    if (!href) throw new Error('No active match link found');
    return href;
  }
}
