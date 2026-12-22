import { expect, test } from '@playwright/test';

const SCRATCH_DIR =
  'C:/Users/Lenovo/.gemini/antigravity/brain/73e1df33-a335-44b2-ac27-87eacfb6d894/scratch';

test.describe('Phase 2 Full POS Flows (Laptop, Tablet, Phone)', () => {
  test('exercises billing, labels, orders, dashboard, settings, i18n, and responsive layouts', async ({
    page
  }) => {
    test.setTimeout(60_000);
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // 1. Sign in
    await page.getByLabel('Email').fill('owner@qualitydrycleaners.in');
    await page.getByLabel('Password').fill('Owner@1234');
    await page.getByRole('button', { name: 'Sign in' }).click();

    // Ensure English baseline and verify exact 5-tab navigation order
    await page.locator('.lang-switch').getByRole('button', { name: 'EN' }).click();
    const navButtons = page.locator('.bottom-nav button');
    await expect(navButtons).toHaveCount(5);
    await expect(navButtons.nth(0)).toContainText('Dashboard');
    await expect(navButtons.nth(1)).toContainText('Orders');
    await expect(navButtons.nth(2)).toContainText('New bill');
    await expect(navButtons.nth(3)).toContainText('Labels');
    await expect(navButtons.nth(4)).toContainText('Settings');

    // 2. Language switch check (Marathi -> Hindi -> English)
    await page.locator('.lang-switch').getByRole('button', { name: 'मराठी' }).click();
    await expect(navButtons.nth(2)).toContainText('नवीन बिल');
    await page.locator('.lang-switch').getByRole('button', { name: 'हिंदी' }).click();
    await expect(navButtons.nth(2)).toContainText('नया बिल');
    await page.locator('.lang-switch').getByRole('button', { name: 'EN' }).click();
    await expect(navButtons.nth(2)).toContainText('New bill');

    // 3. Laptop New Bill flow with live .desk-bill side panel
    await expect(page.locator('.desk-bill')).toBeVisible();
    await page.getByPlaceholder('Customer name').fill('Vikram Sawant');
    await page.getByPlaceholder('Phone no.').fill('9822099887');

    // Tap Shirt (Dry cleaning ₹90)
    await page.locator('.garment-tile', { hasText: 'Shirt' }).first().click();
    await expect(page.locator('.desk-lines')).toContainText('Shirt');

    // Add Custom item
    await page.getByRole('button', { name: '+ Custom item' }).click();
    await page.getByPlaceholder('e.g. Heavy Saree').fill('Silk Shawl');
    await page.getByPlaceholder('150').fill('160');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.locator('.desk-lines')).toContainText('Silk Shawl');

    // Toggle Express (+50% on ₹250 = ₹125 -> ₹375) and Discount ₹25 -> ₹350
    await page.getByRole('button', { name: /Express/ }).click();
    await page.getByRole('spinbutton', { name: 'Discount (₹)' }).fill('25');
    await expect(page.locator('.desk-bill-foot')).toContainText('₹350');

    await page.screenshot({ path: `${SCRATCH_DIR}/phase2-laptop-billing.png` });

    // Generate bill
    await page.getByRole('button', { name: 'Generate bill' }).click();
    await expect(page.getByRole('heading', { name: 'Bill created!' })).toBeVisible({
      timeout: 12_000
    });
    const receiptText = await page.locator('.receipt-box').innerText();
    expect(receiptText).toContain('Vikram Sawant');
    expect(receiptText).toContain('₹350');

    // Extract created bill number (e.g. "Bill 1048")
    const match = receiptText.match(/Bill\s+(\S+)/);
    const createdBillNo = match?.[1] ?? '';
    expect(createdBillNo.length).toBeGreaterThan(0);

    await page.locator('.modal-box').getByRole('button', { name: 'New bill', exact: true }).click();

    // Reload to verify persistence in PostgreSQL
    await page.reload();
    await expect(page.locator('.desk-bill')).toBeVisible();

    // 4. Labels flow
    await navButtons.nth(3).click();
    await page.locator('.label-box', { hasText: createdBillNo }).click();
    await expect(page.locator('.chk-row').first()).toBeVisible();
    await page.locator('.chk-row').first().click();
    await page.getByRole('button', { name: 'Mark tagged' }).click();
    await page.getByRole('tab', { name: /Tagged/ }).click();
    await expect(page.locator('.label-box', { hasText: createdBillNo })).toBeVisible();

    // 5. Orders flow (Payment + Deliver + Restore)
    await navButtons.nth(1).click();
    await page.locator('.order-tile', { hasText: createdBillNo }).click();
    await page.getByRole('button', { name: 'UPI' }).click();
    await expect(page.locator('.pay-state')).toContainText('Paid');
    await page.getByRole('button', { name: 'Mark delivered (History)' }).click();
    await page.getByRole('tab', { name: /History/ }).click();
    await expect(page.locator('.order-tile', { hasText: createdBillNo })).toBeVisible();
    await page.locator('.order-tile', { hasText: createdBillNo }).click();
    await page.getByRole('button', { name: 'Restore to Active' }).click();

    // 6. Dashboard search & 4 KPI cards
    await navButtons.nth(0).click();
    await expect(page.locator('.stat-card:visible')).toHaveCount(4);
    await page.getByPlaceholder('Search bill no. or name...').fill('Vikram Sawant');
    await expect(page.locator('.dash-row', { hasText: createdBillNo }).first()).toBeVisible();

    // 7. Settings check
    await navButtons.nth(4).click();
    await expect(page.getByRole('tab', { name: 'Pricing' })).toBeVisible();
    await page.getByRole('tab', { name: 'Billing' }).click();
    await expect(page.getByText('Services that need a tag')).toBeVisible();

    // 8. Tablet (768x1024) layout check
    await page.setViewportSize({ width: 768, height: 1024 });
    await navButtons.nth(2).click();
    await expect(page.locator('.desk-bill')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/phase2-tablet-billing.png` });

    // 9. Phone (390x844) layout + slide-up sheet check
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.summary-bar')).toBeVisible();
    await page.locator('.garment-tile', { hasText: 'Shirt' }).first().click();
    await page.getByRole('button', { name: 'View bill' }).click();
    await expect(page.locator('.sheet')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/phase2-phone-sheet.png` });
    await page.locator('#close-bill-sheet, .sheet-header .close-btn').click();
    await page.screenshot({ path: `${SCRATCH_DIR}/phase2-phone-billing.png` });

    expect(pageErrors).toEqual([]);
  });
});
