import { expect, test } from '@playwright/test';

const SCRATCH_DIR =
  'C:/Users/Lenovo/.gemini/antigravity/brain/73e1df33-a335-44b2-ac27-87eacfb6d894/scratch';

test.describe('Phase 3 Payments, Edit/Cancel, Customers, Catalog & Audit Log', () => {
  test('verifies advance/partial payments, bill edit/cancel, customer dues, catalog CRUD, and audit log', async ({
    page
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

    // 1. Test customer autocomplete from seeded customer ("Meera Patil" / "9822011223")
    await page.getByPlaceholder('Phone no.').fill('98220112');
    await expect(page.locator('.cust-ac-item', { hasText: 'Meera Patil' })).toBeVisible();
    await page.locator('.cust-ac-item', { hasText: 'Meera Patil' }).click();
    await expect(page.getByPlaceholder('Customer name')).toHaveValue('Meera Patil');

    // Switch to Women -> tap Saree (₹250) and record ₹100 Cash advance
    await page.getByRole('tab', { name: 'Women' }).click();
    await page.locator('.garment-tile', { hasText: 'Saree' }).click();
    await page.locator('.desk-bill-foot').getByPlaceholder('0').nth(1).fill('100');
    await page.getByRole('button', { name: 'Generate bill' }).click();

    await expect(page.getByRole('heading', { name: 'Bill created!' })).toBeVisible();
    const receiptText = await page.locator('.receipt-box').innerText();
    expect(receiptText).toContain('Partial');
    expect(receiptText).toContain('₹100 / ₹250');

    const match = receiptText.match(/Bill\s+(\S+)/);
    const billNo = match?.[1] ?? '';
    expect(billNo.length).toBeGreaterThan(0);

    await page.locator('.modal-box').getByRole('button', { name: 'New bill', exact: true }).click();

    // 2. Open order in Orders -> record ₹50 partial UPI payment
    await page.locator('.bottom-nav button').nth(1).click();
    await page.locator('.order-tile', { hasText: billNo }).click();
    await expect(page.locator('.pay-state')).toContainText('Partial · Balance due ₹150');
    await page.locator('#partial-pay-amt').fill('50');
    await page.getByRole('button', { name: 'UPI' }).click();
    await expect(page.locator('.pay-state')).toContainText('Partial · Balance due ₹100');
    await expect(page.locator('.pay-history-row')).toHaveCount(2);

    // 3. Edit bill -> increase Saree qty from 1 to 2 (₹500 total -> ₹350 balance)
    await page.getByRole('button', { name: 'Edit bill' }).click();
    await page.locator('.modal-box').last().locator('.step-plus').first().click();
    await page.getByPlaceholder('Reason for edit (optional)').fill('Added extra saree');
    await page.locator('.modal-box').last().getByRole('button', { name: 'Save' }).click();

    await expect(page.locator('.pay-state')).toContainText('Partial · Balance due ₹350', {
      timeout: 12_000
    });
    await page.locator('.modal-box .close-btn').click();

    // 4. Customers & Dues modal on Dashboard
    await page.locator('.bottom-nav button').nth(0).click();
    await page.getByRole('button', { name: 'Customers & Dues' }).click();
    await page.getByRole('button', { name: 'Dues only' }).click();
    await expect(page.locator('.modal-box .dash-row', { hasText: 'Meera Patil' })).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/phase3-customers-dues.png` });
    await page.locator('.modal-box .dash-row', { hasText: 'Meera Patil' }).click();
    await expect(page.locator('.modal-box').getByText(billNo)).toBeVisible();
    await page.locator('.modal-box').getByText(billNo).click();

    // 5. Cancel bill with mandatory reason
    await page.getByRole('button', { name: 'Cancel bill' }).click();
    await page.getByPlaceholder('Reason for cancelling bill (required)').fill('Duplicate entry');
    await page.getByRole('button', { name: 'Cancel bill' }).last().click();
    await page.getByRole('tab', { name: /Cancelled/ }).click();
    await expect(page.locator('.order-tile', { hasText: billNo })).toBeVisible();

    // 6. Settings -> Catalog manager & Audit log
    await page.locator('.bottom-nav button').nth(4).click();
    await page.getByRole('button', { name: 'Manage garments, categories & services' }).click();
    await expect(page.locator('.catalog-row').first()).toBeVisible();
    await page.locator('.modal-box .close-btn').click();

    await page.getByRole('tab', { name: 'Data' }).click();
    await page.getByRole('button', { name: 'Audit log' }).click();
    await expect(page.locator('.audit-row').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/phase3-audit-log.png` });
    await page.locator('.modal-box .close-btn').click();

    expect(pageErrors).toEqual([]);
  });
});
