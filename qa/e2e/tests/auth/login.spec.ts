import { test, expect } from '../../support/fixtures';
import { uniqueEmail, VALID_PASSWORD } from '../../support/test-data';

test.describe('Sign in', () => {
  test('TC-AUTH-08 a registered farmer signs in with email and password @smoke @mobile', async ({
    loginPage, dashboardPage, user,
  }) => {
    await loginPage.goto();
    await loginPage.signIn(user.email, user.password);

    await dashboardPage.expectLoaded();
    await expect(dashboardPage.greeting).toHaveText('Ayubowan, Kamal');
  });

  test('TC-AUTH-09 the email is not case sensitive', async ({ loginPage, dashboardPage, user }) => {
    await loginPage.goto();
    await loginPage.signIn(`  ${user.email.toUpperCase()}`, user.password);

    await dashboardPage.expectLoaded();
  });

  test.describe('refused sign-ins all get the same message', () => {
    // One message for a wrong password and an unknown email, so the form
    // cannot be used to find out which emails have accounts.
    const cases = [
      { name: 'wrong password', email: (registered: string) => registered, password: 'Wrong#Pass2026' },
      { name: 'unknown email', email: () => uniqueEmail('nobody'), password: VALID_PASSWORD },
      { name: 'password in the wrong case', email: (registered: string) => registered, password: VALID_PASSWORD.toLowerCase() },
    ];

    for (const c of cases) {
      test(`TC-AUTH-10 ${c.name}`, async ({ page, loginPage, user }) => {
        await loginPage.goto();
        await loginPage.signIn(c.email(user.email), c.password);

        await expect(loginPage.error).toHaveText('Invalid email or password. Please try again.');
        await expect(page).toHaveURL(/\/login$/);
      });
    }
  });
});
