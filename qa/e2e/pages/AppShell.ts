import { expect, type Locator, type Page } from '@playwright/test';

export type Section = 'Dashboard' | 'My Crops' | 'Expenses' | 'Harvests' | 'AI Advisor' | 'Settings';

/**
 * The signed-in layout every private page shares: the top bar with the
 * page title and the menu button, and the slide-in sidebar.
 */
export class AppShell {
  readonly menuButton: Locator;
  readonly sidebar: Locator;
  readonly signOutButton: Locator;
  readonly profileLink: Locator;

  constructor(readonly page: Page) {
    this.menuButton = page.getByRole('button', { name: 'Open menu' });
    this.sidebar = page.getByRole('navigation', { name: 'Main' });
    this.signOutButton = page.getByRole('button', { name: 'Sign out' });
    this.profileLink = page.getByRole('link', { name: /^Profile of / });
  }

  /** Opens the sidebar and follows one of its links. */
  async navigateTo(section: Section) {
    await this.menuButton.click();
    await this.sidebar.getByRole('link', { name: section }).click();
    await expect(this.sidebar).toBeHidden();
  }

  async signOut() {
    await this.menuButton.click();
    await this.signOutButton.click();
  }
}
