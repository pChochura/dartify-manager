import { type Page, expect } from '@playwright/test';

export class PlayerJoinPage {
  constructor(private page: Page) {}

  async goto(slug: string) {
    await this.page.goto(`/join/${slug}`);
    await this.page.waitForSelector('#nickname', { state: 'visible' });
  }

  async registerPlayer(nickname: string, password?: string) {
    const nicknameInput = this.page.locator('#nickname');
    await nicknameInput.fill(nickname);

    if (password) {
      const passwordInput = this.page.locator('#tournament-password');
      if (await passwordInput.isVisible()) {
        await passwordInput.fill(password);
      }
    }

    const submitBtn = this.page.locator('form button[type="submit"]');
    await submitBtn.click();

    // Verify registration succeeds - lobby view appears
    await expect(this.page.locator(`text=${nickname}`).first()).toBeVisible({ timeout: 10_000 });
  }
}
