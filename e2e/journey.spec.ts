import { expect, test, type Page } from '@playwright/test';

const next = (page: Page) => page.getByRole('button', { name: 'Aage badhein' }).click();
const answer = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();
const title = (page: Page) => page.getByRole('heading', { level: 1 });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
});

test('new patient goes through the whole journey', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Naya marij/ }).click();

  await expect(title(page)).toHaveText('Kya aapke paas ABHA hai?');
  await expect(page.getByText('Step 1 / 11')).toBeVisible();

  // No ABHA → ABHA module → help desk route
  await answer(page, 'Nahi');
  await expect(title(page)).toHaveText('ABHA kaise banayein?');
  await answer(page, 'ABHA help desk jaayein');
  await expect(title(page)).toHaveText('ABHA help desk jaayein');
  await next(page);

  // Scan & Share module (app name comes from hospital settings)
  await expect(title(page)).toHaveText('Aarogya Setu app kholein');
  await next(page);
  await next(page);
  await next(page);
  await expect(title(page)).toHaveText('Token number dekhein');
  await next(page);

  await expect(title(page)).toHaveText('Registration counter pe jaayein');
  await expect(page.getByText('Kamra 1 · Ground floor (G)').first()).toBeVisible();
  // Step buttons name the next stop, so click them by their text.
  await answer(page, 'Parchi mil gayi — ab Vitals Room');
  await expect(title(page)).toHaveText('Ab Vitals Room jaayein');
  await expect(page.getByText(/Vitals Room \(BP/).first()).toBeVisible();
  // The route starts at Registration (where the patient just was), not at the main entrance.
  await expect(page.getByText(/Counter se nikal kar corridor mein baayein mudein/)).toBeVisible();
  await answer(page, 'Vitals ho gaya — ab doctor ke paas');
  await expect(title(page)).toHaveText('Doctor se milein');
  await answer(page, 'Doctor se mil liye — aage badhein');

  // Tests prescribed → Payment module (cash) → X-ray
  await expect(title(page)).toHaveText('Kya doctor ne test karwane ko kaha hai?');
  await answer(page, 'Haan');
  await expect(title(page)).toHaveText('Test ka paisa kaise denge?');
  await answer(page, 'Cash');
  await expect(title(page)).toHaveText('Billing counter pe cash dein');
  await next(page);
  await expect(title(page)).toHaveText('Kaunsa test karwana hai?');
  await answer(page, 'X-ray');
  await expect(page.getByText('Kamra 40 · Ground floor (G)').first()).toBeVisible();
  await answer(page, 'Test ho gaya — aage badhein');

  // Medicines → pharmacy → done
  await expect(title(page)).toHaveText('Kya doctor ne dawai di hai?');
  await answer(page, 'Haan');
  await expect(title(page)).toHaveText('Dawai counter pe jaayein');
  await answer(page, 'Dawai mil gayi');
  await expect(title(page)).toHaveText('Aapka kaam ho gaya');
  await expect(page.getByRole('link', { name: /Help desk/ })).toBeVisible();
});

test('Back goes to the previous screen and reload resumes', async ({ page }) => {
  await page.goto('/journey');
  await answer(page, 'Haan');
  await expect(title(page)).toHaveText('Aarogya Setu app kholein');
  await expect(page).toHaveURL(/\/journey\/scan-share\/open-app$/);

  await page.getByRole('button', { name: 'Peeche' }).click();
  await expect(title(page)).toHaveText('Kya aapke paas ABHA hai?');

  await answer(page, 'Haan');
  await next(page);
  await page.reload();
  await expect(title(page)).toHaveText('Scan & Share QR scan karein');
  await page.getByRole('button', { name: 'Peeche' }).click();
  await expect(title(page)).toHaveText('Aarogya Setu app kholein');
});

test('a counter QR code opens the journey mid-way', async ({ page }) => {
  await page.goto('/journey/new-patient/tests');
  await expect(title(page)).toHaveText('Kya doctor ne test karwane ko kaha hai?');
  await answer(page, 'Nahi');
  await expect(title(page)).toHaveText('Kya doctor ne dawai di hai?');
});

test('"you are here" QR sets the route start for journey steps', async ({ page }) => {
  await page.goto('/?loc=room-1'); // QR printed at Registration & Enquiry
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/journey/new-patient/test-type');
  await answer(page, 'X-ray');
  await expect(
    page.getByText('Counter se nikal kar corridor mein daayein mudein.', { exact: false }),
  ).toBeVisible();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.locator('.map-pin-target')).toBeVisible();
});

test('map page shows the floor plan with pins', async ({ page }) => {
  await page.goto('/map');
  await expect(page.getByRole('tab', { name: /Ground floor/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('.leaflet-image-layer')).toBeVisible();
  expect(await page.locator('.map-pin').count()).toBeGreaterThan(20);
  await page.getByRole('tab', { name: /Pehli manzil/ }).click();
  await expect(page.getByText(/naksha abhi nahi hai/)).toBeVisible();
});
