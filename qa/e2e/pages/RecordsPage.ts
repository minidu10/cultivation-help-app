import { expect, type Locator, type Page } from '@playwright/test';
import { AppShell } from './AppShell';

/**
 * What the Expenses and Harvests pages share: a crop picker, an add button,
 * figure tiles, a list of records and a modal form.
 */
export abstract class RecordsPage extends AppShell {
  readonly cropPicker: Locator;
  readonly dialog: Locator;
  readonly records: Locator;
  readonly pageError: Locator;

  protected constructor(page: Page, private readonly path: string, private readonly title: string, listName: string) {
    super(page);
    this.cropPicker = page.getByLabel('Crop', { exact: true });
    this.dialog = page.getByRole('dialog');
    this.records = page.getByRole('region', { name: listName }).getByRole('listitem');
    this.pageError = page.getByRole('alert');
  }

  async goto() {
    await this.page.goto(this.path);
    await expect(this.page.getByRole('heading', { level: 1, name: this.title })).toBeVisible();
  }

  async selectCrop(cropName: string) {
    await this.cropPicker.selectOption({ label: cropName });
  }

  /** The first add button: the toolbar's, which is there whether or not the list is empty. */
  addButton(label: string) {
    return this.page.getByRole('button', { name: label }).first();
  }

  /** The figure on a tile at the top of the page. */
  tileValue(title: string): Locator {
    return this.page.getByText(title, { exact: true }).locator('xpath=../..').locator(':scope > div').nth(1);
  }

  record(text: string | RegExp): Locator {
    return this.records.filter({ hasText: text });
  }

  async confirmNextDialog() {
    this.page.once('dialog', (dialog) => dialog.accept());
  }
}
