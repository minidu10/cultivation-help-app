import { expect, type Locator, type Page } from '@playwright/test';
import type { NewUser } from '../support/test-data';

/** /register: email, then the emailed code, then the account details. */
export class RegisterPage {
  readonly emailInput: Locator;
  readonly sendCodeButton: Locator;
  readonly codeInput: Locator;
  readonly verifyButton: Locator;
  readonly changeEmailButton: Locator;
  readonly fullNameInput: Locator;
  readonly phoneInput: Locator;
  readonly cityInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly createAccountButton: Locator;
  readonly error: Locator;
  readonly notice: Locator;
  readonly passwordRules: Locator;

  constructor(private readonly page: Page) {
    this.emailInput = page.getByLabel('Email *');
    this.sendCodeButton = page.getByRole('button', { name: 'Send verification code' });
    this.codeInput = page.getByLabel('6-digit code');
    this.verifyButton = page.getByRole('button', { name: 'Verify email' });
    this.changeEmailButton = page.getByRole('button', { name: '← Change email' });
    this.fullNameInput = page.getByLabel('Full Name *');
    this.phoneInput = page.getByLabel('Phone');
    this.cityInput = page.getByLabel('City');
    this.passwordInput = page.getByLabel('Password *', { exact: true });
    this.confirmPasswordInput = page.getByLabel('Confirm Password *');
    this.createAccountButton = page.getByRole('button', { name: 'Start Growing Free' });
    this.error = page.getByRole('alert');
    this.notice = page.getByRole('status');
    // The unmet password rules, listed under the field while typing.
    this.passwordRules = this.passwordInput.locator('xpath=..').getByRole('listitem');
  }

  async goto() {
    await this.page.goto('/register');
    await expect(this.page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  }

  async requestCode(email: string) {
    await this.emailInput.fill(email);
    await this.sendCodeButton.click();
  }

  async enterCode(code: string) {
    await this.codeInput.fill(code);
    await this.verifyButton.click();
  }

  async fillDetails(user: NewUser, confirmPassword = user.password) {
    await this.fullNameInput.fill(user.fullName);
    if (user.phone) await this.phoneInput.fill(user.phone);
    if (user.city) await this.cityInput.fill(user.city);
    await this.passwordInput.fill(user.password);
    await this.confirmPasswordInput.fill(confirmPassword);
  }
}
