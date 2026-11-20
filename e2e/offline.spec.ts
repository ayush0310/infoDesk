import { expect, test } from '@playwright/test';

test('works offline after the first visit (PWA)', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Reload once so the service worker controls the page, then open the journey to cache it.
  await page.reload();
  await page.goto('/journey/new-patient/registration');
  await expect(page.locator('.leaflet-image-layer')).toBeVisible();

  await context.setOffline(true);
  await page.goto('/journey/new-patient/vitals');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ab Vitals Room jaayein');
  await expect(page.getByText(/Internet nahi hai/)).toBeVisible();

  await page.goto('/journey/new-patient/registration');
  await expect(page.locator('.leaflet-image-layer')).toBeVisible(); // floor plan from cache
  await context.setOffline(false);
});
