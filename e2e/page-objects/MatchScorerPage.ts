import { type Page, expect } from '@playwright/test';

export class MatchScorerPage {
  constructor(private page: Page) {}

  async goto(matchHref: string) {
    await this.page.goto(matchHref);
    await this.page.waitForLoadState('domcontentloaded');

    // If Intent Guard screen is shown (pre-match confirmation), confirm and enter scorer
    const enterMatchBtn = this.page.locator(
      'button:has-text("przejdź"), button:has-text("Enter Scorer"), button:has-text("Start Match"), button:has-text("Rozpocznij")'
    ).first();
    if (await enterMatchBtn.isVisible({ timeout: 4000 }).catch(() => false)) {
      await enterMatchBtn.click();
    }

    await this.page.waitForSelector('main', { state: 'visible', timeout: 10_000 });
  }

  async enterScoreViaKeyboard(score: string) {
    await this.page.keyboard.type(score);
    await this.page.keyboard.press('Enter');
    // Short wait for score submission transition
    await this.page.waitForTimeout(300);
  }

  async enterScoreViaKeypad(score: string) {
    for (const char of score) {
      const button = this.page.locator(`section button:text-is("${char}")`).first();
      await button.click();
    }
    const submitBtn = this.page.locator('button[title*="Enter"], button:has-text("Zatwierdź"), button:has-text("Submit")').first();
    await submitBtn.click();
    await this.page.waitForTimeout(300);
  }

  async undoLastThrow() {
    await this.page.keyboard.press('u');
    await this.page.waitForTimeout(300);
  }

  async finalizeAndReturnToDashboard() {
    // Look for return / finalize button
    const returnBtn = this.page.locator('button:has-text("Powrót"), button:has-text("Return")').first();
    await returnBtn.waitFor({ state: 'visible', timeout: 5000 });
    await returnBtn.click();
  }
}
