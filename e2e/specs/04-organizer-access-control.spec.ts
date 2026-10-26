import { test, expect } from '@playwright/test';
import { seedTestPlayer, TEST_ORGANIZER } from '../fixtures/seed';

test.describe('Organizer Access Control Guardrails', () => {
  test('redirects unauthenticated visitor to login when attempting to create a tournament', async ({ browser }) => {
    // Isolated context with zero stored auth
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();

    await page.goto('/dashboard/tournaments/new');

    // Expected: redirected to /auth/login with redirect or next parameter
    await expect(page).toHaveURL(/\/auth\/login\?(redirect|next)=.*tournaments%2Fnew/);
    await expect(page.locator('#email')).toBeVisible();

    await context.close();
  });

  test('redirects player-role user to /player?notice=organizer_required when attempting to create a tournament', async ({ browser }) => {
    const playerCreds = await seedTestPlayer('player-guard@dartify.test', 'Password123!', 'Guarded Player');

    // Fresh browser context without organizer session
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();

    // Log in as player
    await page.goto('/auth/login');
    await page.locator('#email').fill(playerCreds.email);
    await page.locator('#password').fill(playerCreds.password);
    await page.locator('button[type="submit"]').click();

    // Wait until logged in
    await page.waitForURL((url) => !url.pathname.includes('/auth/login'), { timeout: 15_000 });

    // Attempt to access tournament creation wizard
    await page.goto('/dashboard/tournaments/new');

    // Expected: redirect to /player?notice=organizer_required
    await expect(page).toHaveURL(/\/player\?notice=organizer_required/);

    await context.close();
  });

  test('allows approved organizer to access tournament creation wizard', async ({ page }) => {
    // Default context has organizer session from auth.setup.ts
    await page.goto('/dashboard/tournaments/new');

    // Expected: access granted, form is visible
    await expect(page).toHaveURL('/dashboard/tournaments/new');
    await expect(page.locator('#name')).toBeVisible();
  });
});
