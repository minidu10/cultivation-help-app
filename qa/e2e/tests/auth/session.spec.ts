import { test, expect, signInBrowser } from '../../support/fixtures';

test.describe('Sessions and protected pages', () => {
  const privatePages = ['/dashboard', '/crops', '/expenses', '/harvests', '/ai-advisor', '/settings', '/profile'];

  for (const path of privatePages) {
    test(`TC-AUTH-11 ${path} sends a visitor who is not signed in to the home page`, async ({ page }) => {
      await page.goto(path);

      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole('link', { name: 'Create a free account' }).first()).toBeVisible();
    });
  }

  test('TC-AUTH-12 signing out ends the session for good @smoke', async ({ page, signedIn, dashboardPage }) => {
    await dashboardPage.goto();

    await dashboardPage.signOut();
    await expect(page).toHaveURL(/\/$/);

    // Going back, or typing the address, must not show the farm again.
    await page.goBack();
    await expect(page).not.toHaveURL(/\/dashboard$/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/$/);

    // And the refresh token was revoked on the server, not just forgotten by the browser.
    const refreshed = await signedIn.api.post('/auth/refresh', { refreshToken: signedIn.session.refreshToken });
    expect(refreshed.status()).toBe(401);
  });

  test('TC-AUTH-13 an expired access token is renewed without the farmer noticing', async ({
    page, user, dashboardPage,
  }) => {
    await signInBrowser(page, { ...user.session, token: 'expired.access.token' });

    const refresh = page.waitForResponse((res) => res.url().endsWith('/api/auth/refresh'));
    await dashboardPage.goto();

    expect((await refresh).status()).toBe(200);
    await expect(dashboardPage.tileValue('Active crops')).toHaveText('0');
  });

  test('TC-AUTH-14 a session the server no longer accepts sends the farmer to sign in, with a reason', async ({
    page, user, loginPage,
  }) => {
    await signInBrowser(page, { ...user.session, token: 'expired.access.token', refreshToken: 'revoked-refresh-token' });

    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/login$/);
    await expect(loginPage.notice).toHaveText('Your session has ended. Please sign in again.');
  });
});
