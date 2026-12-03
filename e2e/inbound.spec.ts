import { expect, test, type Page } from '@playwright/test';

const pad = (n: number) => String(n).padStart(2, '0');

/** The first day from tomorrow that is not a Friday, as YYYY-MM-DD. */
function nextOpenDay(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  if (d.getDay() === 5) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function openInbound(page: Page, id: string) {
  await page.getByRole('link', { name: id }).click();
  await expect(page.getByRole('heading', { level: 1, name: id })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Inbounds' })).toBeVisible();
});

test('a merchant accepts a short count and the stock goes live', async ({ page }) => {
  await expect(page.getByText('2 inbounds need your review before stock goes live.')).toBeVisible();
  await page.getByRole('button', { name: 'Review now' }).click();
  await expect(page.getByRole('button', { name: /Needs your review/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('tbody tr')).toHaveCount(2);

  await openInbound(page, 'IB-6820606AC05C');
  const review = page.getByRole('region', { name: 'The count does not match your booking' });
  await expect(review).toContainText('12 short');
  await expect(review).toContainText('4 damaged');
  await expect(review).toContainText('584 sellable units will go live');

  await page.getByRole('button', { name: 'Accept count' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Count accepted' })).toBeVisible();
  await expect(page.getByText('584 sellable units added to your stock.')).toBeVisible();
  await expect(page.locator('.badge').first()).toHaveText('Received');

  // Back on the list the review filter is still on, with one inbound left.
  await page.getByRole('button', { name: 'All inbounds' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: /^All/ }).click();
  await expect(
    page.getByText('One inbound needs your review before stock goes live.'),
  ).toBeVisible();
});

test('a recount needs a reason, and the warehouse records what it finds', async ({ page }) => {
  await openInbound(page, 'IB-6820606AC05C');
  await page.getByRole('button', { name: 'Ask for a recount' }).click();
  const reason = page.getByLabel('What should the team check?');
  await expect(reason).toBeFocused();

  await page.getByRole('button', { name: 'Send recount request' }).click();
  await expect(page.getByText('Tell the team what to check.')).toBeVisible();

  await reason.fill('Supplier packing list shows 240 boxes.');
  await page.getByRole('button', { name: 'Send recount request' }).click();
  await expect(page.getByText('The warehouse team is recounting.')).toBeVisible();
  await expect(
    page.getByRole('list').getByText('Supplier packing list shows 240 boxes.'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Record next step' }).click();
  // Six boxes turn up; four are still damaged, so it comes back for review.
  await expect(page.getByText('6 short')).toBeVisible();
  await expect(page.getByText('Recounted', { exact: true })).toBeVisible();
});

test('booking checks the slot and temperature, then the inbound runs to review', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'New inbound' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New inbound' })).toBeFocused();

  await page.getByRole('button', { name: 'Book inbound' }).click();
  await expect(page.getByText('Fix the highlighted fields to book.')).toBeVisible();
  await expect(page.getByLabel('Warehouse')).toBeFocused();

  await page.getByLabel('Warehouse').selectOption({ label: 'Riyadh, Al Sulay' });
  await page.getByLabel('Supplier').selectOption({ label: 'Jazan Highland Coffee' });
  await page.getByLabel('SKU').selectOption({ label: 'Khawlani coffee beans, 1 kg (Dry)' });
  await page.getByLabel('Units').fill('250');

  // A second SKU from the chiller cannot share the truck.
  await page.getByRole('button', { name: 'Add another SKU' }).click();
  await page
    .locator('select')
    .nth(3)
    .selectOption({ label: 'Fresh laban 1 L, crate of 12 (Chilled)' });
  await page.locator('input[inputmode="numeric"]').nth(1).fill('48');
  await expect(page.getByText(/One truck carries one temperature class/)).toBeVisible();
  await page.getByRole('button', { name: 'Remove line 2' }).click();

  await page.getByLabel('Arrival date').fill(nextOpenDay());
  await page.getByRole('radio', { name: /12:00/ }).check();

  const summary = page.getByRole('complementary', { name: 'Booking summary' });
  await expect(summary).toContainText('Dry');
  await expect(summary).toContainText('250');

  await page.getByRole('button', { name: 'Book inbound' }).click();
  const heading = page.getByRole('heading', { level: 1, name: /^IB-[0-9A-F]{12}$/ });
  await expect(heading).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /booked for/ })).toBeVisible();
  await expect(page.locator('.badge').first()).toHaveText('Scheduled');

  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Record next step' }).click();
  // The warehouse finds 5% of the last line missing: 13 of 250.
  await expect(page.getByText('13 short')).toBeVisible();
  await expect(page.locator('.badge').first()).toHaveText('Needs your review');
});

test('the portal switches to Arabic, right to left', async ({ page }) => {
  await page.getByRole('button', { name: 'Switch to Arabic' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1, name: 'الواردات' })).toBeVisible();
  await expect(page.getByText('واردات تحتاج مراجعتك')).toContainText('٢');

  await openInbound(page, 'IB-6820606AC05C');
  await expect(page.getByText('ناقص ١٢')).toBeVisible();

  // The choice survives a reload.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
});

for (const lang of ['en', 'ar']) {
  test(`no sideways scroll in ${lang}`, async ({ page }) => {
    // 360px is the narrowest common phone; the device presets are wider and hid a table overflow.
    await page.setViewportSize({ width: 360, height: 760 });
    for (const path of ['/', '/#IB-6820606AC05C', '/#new']) {
      await page.goto(`/?lang=${lang}${path.slice(1)}`);
      await expect(page.locator('h1')).toBeVisible();
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}
