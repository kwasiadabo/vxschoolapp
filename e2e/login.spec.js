import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testSchool = JSON.parse(readFileSync(path.join(__dirname, 'fixtures/testSchoolData.json'), 'utf8'));

test('generic /login: valid credentials land on the admin dashboard', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('Email').fill(testSchool.adminEmail);
  await page.getByLabel('Password', { exact: true }).fill(testSchool.adminPassword);
  await page.getByRole('button', { name: /sign in/i }).click();

  await expect(page).toHaveURL(/\/admin\/dashboard/);
});

test('generic /login: wrong password shows an error and stays on the login page', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('Email').fill(testSchool.adminEmail);
  await page.getByLabel('Password', { exact: true }).fill('DefinitelyWrongPassword1!');
  await page.getByRole('button', { name: /sign in/i }).click();

  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText(/login failed|invalid email or password/i)).toBeVisible();
});
