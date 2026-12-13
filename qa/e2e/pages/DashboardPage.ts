import { expect, type Locator, type Page } from '@playwright/test';
import { AppShell } from './AppShell';

type Tile = 'Harvest revenue' | 'Total expenses' | 'Net profit' | 'Active crops';

export class DashboardPage extends AppShell {
  readonly greeting: Locator;
  readonly cropsTable: Locator;

  constructor(page: Page) {
    super(page);
    this.greeting = page.getByRole('heading', { level: 1, name: /^Ayubowan/ });
    this.cropsTable = page.getByRole('region', { name: 'Your crops' });
  }

  async goto() {
    await this.page.goto('/dashboard');
    await this.expectLoaded();
  }

  async expectLoaded() {
    await expect(this.page).toHaveURL(/\/dashboard$/);
    await expect(this.greeting).toBeVisible();
  }

  /**
   * The figure on one of the tiles at the top. A tile is the title, the value
   * and a short line under it; the app has no test ids, so the value is found
   * from its title: the title's tile is two levels up, and the value is the
   * tile's second row.
   */
  tileValue(title: Tile): Locator {
    return this.page
      .getByText(title, { exact: true })
      .locator('xpath=../..')
      .locator(':scope > div')
      .nth(1);
  }

  /** A crop's row in the "Your crops" table. */
  cropRow(cropName: string): Locator {
    return this.cropsTable.getByRole('row').filter({ has: this.page.getByRole('link', { name: cropName }) });
  }
}
