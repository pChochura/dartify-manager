import { type Page, expect } from '@playwright/test';

export interface CreateTournamentOptions {
  name: string;
  maxPlayers?: number;
}

export class TournamentWizardPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/dashboard/tournaments/new');
    await this.page.waitForSelector('#name', { state: 'visible' });
  }

  async fillTournamentName(name: string) {
    const input = this.page.locator('#name');
    await input.fill(name);
  }

  async selectDoublesFormat() {
    const doublesBtn = this.page.locator('button:has-text("Doubles"), button:has-text("Debel")').first();
    await doublesBtn.waitFor({ state: 'visible', timeout: 5000 });
    await doublesBtn.click();
  }

  async selectGroupStageFormat() {
    const groupsBtn = this.page
      .getByRole('button', { name: /(Group Stage|Faza grupowa)/i })
      .first();
    await groupsBtn.waitFor({ state: 'visible', timeout: 5000 });
    await groupsBtn.click();
  }

  async selectMaxPlayers(count: number) {
    const btn = this.page.getByRole('button', { name: String(count), exact: true });
    await btn.waitFor({ state: 'visible', timeout: 5000 });
    await btn.click();
  }

  async selectLegsToWin(legs: number) {
    const legsBtn = this.page.locator('div.grid-cols-5 button').filter({ hasText: new RegExp(`^${legs}$`) }).first();
    await legsBtn.waitFor({ state: 'visible', timeout: 5000 });
    await legsBtn.click();
  }

  async submit() {
    const submitBtn = this.page.locator('button[type="submit"]');
    await submitBtn.click();
    // Wait until navigated to the tournament detail page: /dashboard/tournaments/[id]
    await this.page.waitForURL(/\/dashboard\/tournaments\/[a-f0-9-]+$/, { timeout: 15_000 });
  }

  async createTournament(options: CreateTournamentOptions): Promise<string> {
    await this.goto();
    await this.fillTournamentName(options.name);
    await this.submit();

    // Extract tournament ID from URL
    const url = this.page.url();
    const parts = url.split('/');
    const id = parts[parts.length - 1];
    return id;
  }
}
