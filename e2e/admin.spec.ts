import { expect, test } from '@playwright/test';

const email = process.env.SEED_ADMIN_EMAIL;
const password = process.env.SEED_ADMIN_PASSWORD;

test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });
test.skip(!email || !password, 'Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env');

test('admin can log in and open every main page', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/admin/');
  await page.getByLabel('Email').fill(email!);
  await page.getByLabel('Password').fill(password!);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  await page.getByRole('link', { name: 'Rooms & places' }).click();
  await expect(page.getByRole('cell', { name: 'Pharmacy' }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Journey editor' }).click();
  await expect(page.getByRole('button', { name: 'Save flow' })).toBeEnabled();

  await page.getByRole('link', { name: 'Map editor' }).click();
  await expect(page.locator('.leaflet-image-layer')).toBeVisible();

  await page.getByRole('link', { name: 'QR codes' }).click();
  await expect(page.getByText('Download PNG').first()).toBeVisible();

  await page.getByRole('link', { name: 'Hospital settings' }).click();
  await expect(page.getByRole('button', { name: 'Save settings' })).toBeVisible();

  await page.getByRole('link', { name: 'Audit log' }).click();
  await expect(page.getByRole('cell', { name: /login AdminUser/ }).first()).toBeVisible();

  expect(errors).toEqual([]);
});

test('editing a notice shows on the patient home screen', async ({ page, browser }) => {
  await page.goto('/admin/');
  await page.getByLabel('Email').fill(email!);
  await page.getByLabel('Password').fill(password!);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('link', { name: 'Notices' }).click();
  await page.getByRole('button', { name: '+ Add' }).click();
  const text = `Test soochna ${Date.now()}`;
  await page.getByLabel('Text (Hinglish)').fill(text);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('cell', { name: text })).toBeVisible();

  const patient = await browser.newPage();
  await patient.goto('/');
  await expect(patient.getByText(text)).toBeVisible({ timeout: 70_000 }); // public cache: max 60 s

  // clean up
  page.once('dialog', (d) => void d.accept());
  await page
    .getByRole('row', { name: new RegExp(text) })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByRole('cell', { name: text })).toHaveCount(0);
});
