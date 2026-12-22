import { expect, test } from '@playwright/test';

const SCRATCH_DIR =
  'C:/Users/Lenovo/.gemini/antigravity/brain/73e1df33-a335-44b2-ac27-87eacfb6d894/scratch';

test.describe('Phase 4 Offline PWA Sync & Thermal/A4/Sticker Printing', () => {
  test('creates bill and payment offline, prints thermal/A4/stickers with QR, then syncs on reconnect', async ({
    page,
    context
  }) => {
    test.setTimeout(75_000);
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page.getByLabel('Email').fill('owner@qualitydrycleaners.in');
    await page.getByLabel('Password').fill('Owner@1234');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.locator('.lang-switch').getByRole('button', { name: 'EN' }).click();
    await expect(page.locator('.desk-bill')).toBeVisible();

    // Wait a moment for Dexie snapshot cache to persist
    await page.waitForTimeout(400);

    // 1. Go offline at the counter
    await context.setOffline(true);
    await expect(page.locator('.sync-badge')).toContainText('Offline');

    await page.getByPlaceholder('Customer name').fill('Offline Customer');
    await page.getByPlaceholder('Phone no.').fill('9822055443');
    await page.locator('.garment-tile', { hasText: 'Shirt' }).first().click();
    await page.locator('.garment-tile', { hasText: 'Trousers' }).first().click();
    await page.getByRole('button', { name: 'Generate bill' }).click();

    await expect(page.getByRole('heading', { name: 'Bill created!' })).toBeVisible();
    await expect(page.locator('.receipt-box')).toContainText('OFF-');
    await expect(page.locator('.sync-badge')).toContainText('Offline (1)');

    // 2. Open Print modal and inspect 58mm, 80mm, A4, Stickers with QR
    await page.locator('.modal-box').getByRole('button', { name: 'Print' }).click();
    await expect(page.locator('#qdc-print-sheet')).toBeVisible();
    await expect(page.locator('#qdc-print-sheet img[alt^="QR "]').first()).toBeVisible();

    await page.getByRole('button', { name: '58mm' }).click();
    await expect(page.locator('.print-58mm')).toBeVisible();

    await page.getByRole('button', { name: 'A4 Invoice' }).click();
    await expect(page.locator('.print-a4')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/phase4-print-a4.png` });

    await page.getByRole('button', { name: 'Stickers' }).click();
    await expect(page.locator('.sticker-card')).toHaveCount(2);
    await page.screenshot({ path: `${SCRATCH_DIR}/phase4-print-stickers.png` });

    await page.locator('.print-modal-box .close-btn').click();
    await page.locator('.modal-box').getByRole('button', { name: 'New bill', exact: true }).click();

    // 3. Record offline payment in Orders
    await page.locator('.bottom-nav button').nth(1).click();
    await page.locator('.order-tile', { hasText: 'Offline Customer' }).first().click();
    await page.getByRole('button', { name: 'Cash' }).click();
    await expect(page.locator('.pay-state')).toContainText('Paid');
    await expect(page.locator('.sync-badge')).toContainText('Offline (2)');
    await page.locator('.modal-box .close-btn').click();

    // 4. Restore internet -> auto-sync reconciles OFF-XXXX to server bill number
    await context.setOffline(false);
    await expect(page.locator('.sync-badge')).toHaveCount(0, { timeout: 15_000 });

    // Verify reconciled order exists in Orders and survives full page reload from PostgreSQL
    await page.reload();
    await page.locator('.bottom-nav button').nth(0).click();
    await page.getByPlaceholder('Search bill no. or name...').fill('Offline Customer');
    const row = page.locator('.dash-row', { hasText: 'Offline Customer' }).first();
    await expect(row).toBeVisible();
    const rowText = await row.innerText();
    expect(rowText).not.toContain('OFF-');
    expect(rowText).toContain('₹180');

    expect(pageErrors).toEqual([]);
  });
});
