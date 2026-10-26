import { test as setup, expect } from '@playwright/test';
import { seedTestUsers, TEST_ORGANIZER } from './seed';
import path from 'path';
import fs from 'fs';

const authFile = path.join(process.cwd(), 'playwright/.auth/organizer.json');

setup('authenticate as organizer', async ({ page }) => {
  // Ensure the database contains our test organizer
  await seedTestUsers();

  // Ensure output directory exists
  const authDir = path.dirname(authFile);
  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }

  // Navigate to login
  await page.goto('/auth/login');
  await page.waitForLoadState('domcontentloaded');

  // Fill in credentials
  const emailInput = page.locator('#email');
  await emailInput.waitFor({ state: 'visible' });
  await emailInput.fill(TEST_ORGANIZER.email);
  const passwordInput = page.locator('#password');
  await passwordInput.waitFor({ state: 'visible' });
  await passwordInput.fill(TEST_ORGANIZER.password);

  // Submit form
  await page.locator('button[type="submit"]').click();

  // Wait for redirect to dashboard
  await page.waitForURL((url) => url.pathname.startsWith('/dashboard'), { timeout: 15_000 });

  // Verify dashboard loaded
  await expect(page).toHaveURL(/\/dashboard/);

  // Save authenticated state
  await page.context().storageState({ path: authFile });
});
