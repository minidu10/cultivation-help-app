import { test, expect } from '../../support/fixtures';
import { uniqueEmail } from '../../support/test-data';

test.describe('Password reset', () => {
  test('TC-AUTH-15 a farmer resets a forgotten password with the emailed code @smoke', async ({
    page, user, forgotPasswordPage, loginPage, dashboardPage, mailpit, api,
  }) => {
    const oldPassword = user.password;
    const newPassword = 'NewHarvest#2027';

    await loginPage.goto();
    await loginPage.forgotPasswordLink.click();
    await expect(page).toHaveURL(/\/forgot-password$/);

    await forgotPasswordPage.requestCode(user.email);
    await expect(forgotPasswordPage.notice).toHaveText('If that email has an account, a reset code is on its way.');

    const code = await mailpit.passwordResetCode(user.email);
    await forgotPasswordPage.reset(code, newPassword);
    // The fixture deletes the account at the end, and needs the new password to do it.
    user.password = newPassword;

    await expect(page).toHaveURL(/\/login$/);
    await expect(loginPage.notice).toHaveText('Password updated. Sign in with your new password.');

    // The old password no longer works...
    const old = await api.post('/auth/login', { email: user.email, password: oldPassword });
    expect(old.status()).toBe(401);

    // ...and the new one does.
    await loginPage.signIn(user.email, newPassword);
    await dashboardPage.expectLoaded();
  });

  test('TC-AUTH-16 an unknown email gets the same answer and no email is sent', async ({ forgotPasswordPage, mailpit }) => {
    const email = uniqueEmail('nobody');

    await forgotPasswordPage.goto();
    await forgotPasswordPage.requestCode(email);

    // Same wording as for a real account: the page must not reveal who has one.
    await expect(forgotPasswordPage.notice).toHaveText('If that email has an account, a reset code is on its way.');
    expect(await mailpit.messagesTo(email)).toHaveLength(0);
  });

  test('TC-AUTH-17 a reset code cannot be used twice', async ({ user, forgotPasswordPage, mailpit, api }) => {
    await forgotPasswordPage.goto();
    await forgotPasswordPage.requestCode(user.email);
    const code = await mailpit.passwordResetCode(user.email);

    const first = await api.post('/auth/reset-password', { email: user.email, code, newPassword: 'First#Reset2027' });
    expect(first.status()).toBe(200);
    user.password = 'First#Reset2027';

    await forgotPasswordPage.reset(code, 'Second#Reset2027');

    await expect(forgotPasswordPage.error).toHaveText('This code has already been used');
  });
});
