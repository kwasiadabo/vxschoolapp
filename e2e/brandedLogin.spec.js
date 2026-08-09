import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testSchool = JSON.parse(readFileSync(path.join(__dirname, 'fixtures/testSchoolData.json'), 'utf8'));

test('branded login page shows the school\'s own name instead of generic branding, and logs in successfully', async ({ page }) => {
  await page.goto(`/s/${testSchool.schoolCode}/login`);

  // The school's real name (fetched from the backend's public branding
  // endpoint) should appear somewhere on the page, replacing the generic
  // "VX School" wordmark — proves the branding is live data, not a static
  // page. Cosmetic-only, per this session's design decision: the login
  // form itself works exactly the same as the generic /login page.
  await expect(page.getByText(testSchool.schoolName).first()).toBeVisible();
  await expect(page.getByText('VX School', { exact: true })).toHaveCount(0);

  await page.getByLabel('Email').fill(testSchool.adminEmail);
  await page.getByLabel('Password', { exact: true }).fill(testSchool.adminPassword);
  await page.getByRole('button', { name: /sign in/i }).click();

  await expect(page).toHaveURL(/\/admin\/dashboard/);
});

test('an unknown school code falls back to generic branding rather than blocking login', async ({ page }) => {
  await page.goto('/s/ZZZ-DOES-NOT-EXIST/login');
  await expect(page.getByText('VX School').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
});
