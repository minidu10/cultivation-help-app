import { expect, type Locator, type Page } from '@playwright/test';

/** /forgot-password: request a code, then enter it with the new password. */
export class ForgotPasswordPage {
  readonly emailInput: Locator;
  readonly sendCodeButton: Locator;
  readonly codeInput: Locator;
  readonly newPasswordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly submitButton: Locator;
  readonly error: Locator;
  readonly notice: Locator;

  constructor(private readonly page: Page) {
    this.emailInput = page.getByLabel('Email *');
    this.sendCodeButton = page.getByRole('button', { name: 'Send reset code' });
    this.codeInput = page.getByLabel('6-digit code');
    this.newPasswordInput = page.getByLabel('New Password *', { exact: true });
    this.confirmPasswordInput = page.getByLabel('Confirm New Password *');
    this.submitButton = page.getByRole('button', { name: 'Set new password' });
    this.error = page.getByRole('alert');
    this.notice = page.getByRole('status');
  }

  async goto() {
    await this.page.goto('/forgot-password');
    await expect(this.page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  }

  async requestCode(email: string) {
    await this.emailInput.fill(email);
    await this.sendCodeButton.click();
  }

  async reset(code: string, password: string, confirm = password) {
    await this.codeInput.fill(code);
    await this.newPasswordInput.fill(password);
    await this.confirmPasswordInput.fill(confirm);
    await this.submitButton.click();
  }
}
