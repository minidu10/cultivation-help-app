import { test, expect } from '../../support/fixtures';
import { buildUser, uniqueEmail } from '../../support/test-data';
import type { Mailpit } from '../../support/mailpit';
import type { RegisterPage } from '../../pages/RegisterPage';

test.describe('Registration', () => {
  test('TC-AUTH-01 a new farmer registers with the emailed code and lands on the dashboard @smoke', async ({
    page, registerPage, dashboardPage, mailpit, accounts,
  }) => {
    const user = buildUser({ fullName: 'Nimal Silva', phone: '+94 77 123 4567', city: 'Kurunegala' });
    accounts.track(user);

    await registerPage.goto();
    await registerPage.requestCode(user.email);
    await expect(registerPage.notice).toHaveText(`We sent a 6-digit code to ${user.email}`);

    const code = await mailpit.verificationCode(user.email);
    await registerPage.enterCode(code);
    await expect(registerPage.notice).toHaveText('Email verified. Finish creating your account.');

    await registerPage.fillDetails(user);
    await registerPage.createAccountButton.click();

    await dashboardPage.expectLoaded();
    await expect(dashboardPage.greeting).toHaveText('Ayubowan, Nimal');
    await expect(page.getByText('Kurunegala').first()).toBeVisible();
  });

  test('TC-AUTH-02 a wrong code is refused and says how many tries are left', async ({ registerPage, mailpit }) => {
    const email = uniqueEmail();
    await registerPage.goto();
    await registerPage.requestCode(email);
    const code = await mailpit.verificationCode(email);

    await registerPage.enterCode(wrongCode(code));

    await expect(registerPage.error).toHaveText('Incorrect code. 4 attempt(s) remaining.');
    await expect(registerPage.verifyButton).toBeVisible();
  });

  test('TC-AUTH-03 after five wrong codes even the right code is refused', async ({ registerPage, mailpit }) => {
    const email = uniqueEmail();
    await registerPage.goto();
    await registerPage.requestCode(email);
    const code = await mailpit.verificationCode(email);

    for (let attempt = 1; attempt <= 5; attempt++) {
      await registerPage.enterCode(wrongCode(code));
      await expect(registerPage.error).toContainText('Incorrect code');
    }
    await registerPage.enterCode(code);

    await expect(registerPage.error).toHaveText('Too many incorrect attempts. Request a new code.');
    await expect(registerPage.fullNameInput).toBeHidden();
  });

  test('TC-AUTH-04 an email that already has an account is told to sign in instead', async ({ registerPage, user }) => {
    await registerPage.goto();
    await registerPage.requestCode(user.email);

    await expect(registerPage.error).toHaveText('This email is already registered. Try logging in instead.');
    await expect(registerPage.codeInput).toBeHidden();
  });

  test('TC-AUTH-05 the code box accepts digits only, up to six', async ({ registerPage, mailpit }) => {
    const email = uniqueEmail();
    await registerPage.goto();
    await registerPage.requestCode(email);
    await mailpit.verificationCode(email);

    await registerPage.codeInput.pressSequentially('12ab 34-5678');

    await expect(registerPage.codeInput).toHaveValue('123456');
    await expect(registerPage.verifyButton).toBeEnabled();
  });

  test.describe('password rules', () => {
    const weakPasswords = [
      { password: 'Ab1!', missing: 'At least 8 characters' },
      { password: 'harvest#2026', missing: 'At least one uppercase letter' },
      { password: 'HARVEST#2026', missing: 'At least one lowercase letter' },
      { password: 'Harvest#Paddy', missing: 'At least one number' },
      { password: 'Harvest2026', missing: 'At least one special character (!@#$...)' },
    ];

    for (const { password, missing } of weakPasswords) {
      test(`TC-AUTH-06 "${password}" is rejected: ${missing}`, async ({ registerPage, mailpit }) => {
        const user = buildUser({ password });
        await reachDetailsStep(registerPage, mailpit, user.email);

        await registerPage.fillDetails(user);

        await expect(registerPage.passwordRules).toContainText([missing]);
        await expect(registerPage.createAccountButton).toBeDisabled();
      });
    }
  });

  test('TC-AUTH-07 passwords that do not match are caught before submitting', async ({ registerPage, mailpit, page }) => {
    const user = buildUser();
    await reachDetailsStep(registerPage, mailpit, user.email);

    await registerPage.fillDetails(user, 'Different#2026');
    await registerPage.createAccountButton.click();

    await expect(registerPage.error).toHaveText('Passwords do not match');
    await expect(page).toHaveURL(/\/register$/);
  });
});

async function reachDetailsStep(registerPage: RegisterPage, mailpit: Mailpit, email: string) {
  await registerPage.goto();
  await registerPage.requestCode(email);
  await registerPage.enterCode(await mailpit.verificationCode(email));
  await expect(registerPage.fullNameInput).toBeVisible();
}

/** A 6-digit code that is certainly not the real one. */
function wrongCode(code: string) {
  return code === '000000' ? '111111' : '000000';
}

