import { expect, type Locator, type Page } from '@playwright/test';
import { AppShell } from './AppShell';

/** /crops/:id: status, AI setting and reminders for one crop. */
export class CropDetailPage extends AppShell {
  readonly heading: Locator;
  readonly statusSelect: Locator;
  readonly saveSettingsButton: Locator;
  readonly reminderTitle: Locator;
  readonly reminderType: Locator;
  readonly reminderDateTime: Locator;
  readonly addReminderButton: Locator;
  readonly upcomingReminders: Locator;
  readonly error: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { level: 1 });
    // Like the Add Crop form, these labels are not tied to their controls (BUG-003).
    this.statusSelect = page.locator('select').first();
    this.saveSettingsButton = page.getByRole('button', { name: 'Save Settings' });
    this.reminderTitle = page.getByPlaceholder('e.g. Apply NPK fertilizer');
    this.reminderType = page.locator('form select');
    this.reminderDateTime = page.locator('input[type="datetime-local"]');
    this.addReminderButton = page.getByRole('button', { name: 'Add Reminder' });
    this.upcomingReminders = page
      .locator('div')
      .filter({ has: page.getByRole('heading', { name: /^Upcoming Reminders/ }) })
      .last();
    this.error = page.getByText(/^(Failed to|Reminder title)/);
  }

  async goto(cropId: number) {
    await this.page.goto(`/crops/${cropId}`);
  }

  async expectCrop(name: string) {
    await expect(this.heading).toHaveText(name);
  }

  async addReminder(title: string, type: string, at: string) {
    await this.reminderTitle.fill(title);
    await this.reminderType.selectOption(type);
    await this.reminderDateTime.fill(at);
    await this.addReminderButton.click();
  }
}
