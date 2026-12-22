import { expect, test } from '@playwright/test';

const SCRATCH_DIR =
  'C:/Users/Lenovo/.gemini/antigravity/brain/73e1df33-a335-44b2-ac27-87eacfb6d894/scratch';

test.describe('Phase 5 Reports, Backup/Restore, RBAC & Notifications', () => {
  test('verifies owner reports + CSV/PDF export, staff RBAC restriction, and backup export/restore round-trip', async ({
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

    // 1. Open Reports on Dashboard (Daily -> Weekly -> Monthly)
    await page.locator('.bottom-nav button').nth(0).click();
    await page.getByRole('button', { name: 'Reports' }).click();
    await expect(page.getByRole('heading', { name: 'Reports' })).toBeVisible();
    await page.getByRole('tab', { name: 'Monthly' }).click();
    await expect(page.getByText('By service')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/phase5-reports.png` });

    // Verify CSV export download
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Export CSV' }).click()
    ]);
    expect(csvDownload.suggestedFilename()).toContain('qdc-report-monthly');

    // Verify PDF export download
    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export PDF' }).click()
    ]);
    expect(pdfDownload.suggestedFilename()).toContain('.pdf');

    await page.locator('.modal-box .close-btn').click();

    // 2. Verify Backup export JSON -> Import/Restore round-trip
    await page.locator('.bottom-nav button').nth(4).click();
    await page.getByRole('tab', { name: 'Data' }).click();
    await page.getByRole('button', { name: 'Export backup' }).click();
    const backupJson = await page.locator('.data-area').inputValue();
    expect(backupJson).toContain('"version":2');
    await page.locator('.modal-box .close-btn').click();

    await page.getByRole('button', { name: 'Import backup' }).click();
    await page.locator('.data-area').fill(backupJson);
    await page.getByRole('button', { name: 'Load backup' }).click();
    await expect(page.getByText('Backup restored!')).toBeVisible();

    // 3. Switch PIN to Staff (2222) and verify Reports button is hidden and /api/v1/reports returns 403
    await page.locator('.staff-pill').click();
    await page.locator('#pin-switch-input').fill('2222');
    await page.locator('.modal-box').getByRole('button', { name: 'Switch staff' }).click();
    await page.locator('.bottom-nav button').nth(0).click();
    await expect(page.getByRole('button', { name: 'Reports' })).toHaveCount(0);

    const staffReportRes = await page.request.get('/api/v1/reports?period=daily');
    expect(staffReportRes.status()).toBe(403);

    expect(pageErrors).toEqual([]);
  });
});
