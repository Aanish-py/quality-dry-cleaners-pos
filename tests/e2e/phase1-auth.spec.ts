import { expect, test } from '@playwright/test';

test.describe('Phase 1 Live Auth & Counter PIN Verification', () => {
  test('logs in as owner, switches to staff via PIN modal, checks health, and signs out', async ({
    page,
    request
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const health = await request.get('/api/v1/health');
    expect(health.status()).toBe(200);
    const healthJson = await health.json();
    expect(healthJson.ok).toBe(true);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Quality Dry Cleaners' })).toBeVisible();
    await page.getByLabel('Email').fill('owner@qualitydrycleaners.in');
    await page.getByLabel('Password').fill('Owner@1234');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.locator('.staff-pill')).toContainText('Rajesh');

    // Open PIN switcher modal and verify owner details
    await page.locator('.staff-pill').click();
    await expect(page.getByText('Rajesh Kulkarni (Owner)')).toBeVisible();
    await expect(page.getByText('owner', { exact: true })).toBeVisible();

    // Fast counter PIN switch to staff (2222)
    await page.locator('#pin-switch-input').fill('2222');
    await page.locator('.modal-box').getByRole('button', { name: 'Switch staff' }).click();
    await expect(page.locator('.staff-pill')).toContainText('Counter');

    // Phone viewport check & sign out
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.staff-pill').click();
    await expect(page.getByText('Counter Staff', { exact: true })).toBeVisible();
    await expect(page.getByText('staff', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
