import { expect, type Locator, type Page } from '@playwright/test';
import { AppShell } from './AppShell';
import type { NewCrop } from '../support/test-data';

/**
 * /crops: the crop cards, the status filters and the "Add New Crop" form.
 *
 * The form's labels are not connected to their inputs (BUG-003), so
 * getByLabel() cannot find them. Inputs are located by their name attribute
 * instead; switch to getByLabel() once the bug is fixed.
 */
export class CropsPage extends AppShell {
  readonly addCropButton: Locator;
  readonly form: Locator;
  readonly saveButton: Locator;
  readonly emptyState: Locator;
  readonly error: Locator;

  constructor(page: Page) {
    super(page);
    this.addCropButton = page.getByRole('button', { name: '+ Add Crop' });
    this.form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save Crop' }) });
    this.saveButton = page.getByRole('button', { name: 'Save Crop' });
    this.emptyState = page.getByText('No crops yet');
    this.error = page.getByText(/^Failed to/);
  }

  async goto() {
    await this.page.goto('/crops');
    await expect(this.page.getByRole('heading', { level: 1, name: 'My Crops' })).toBeVisible();
  }

  field(name: keyof NewCrop) {
    return this.form.locator(`[name="${name}"]`);
  }

  async addCrop(crop: NewCrop) {
    await this.addCropButton.click();
    await expect(this.page.getByRole('heading', { name: 'Add New Crop' })).toBeVisible();
    await this.field('name').fill(crop.name);
    if (crop.variety) await this.field('variety').fill(crop.variety);
    if (crop.fieldLocation) await this.field('fieldLocation').fill(crop.fieldLocation);
    if (crop.fieldSizeAcres !== undefined) await this.field('fieldSizeAcres').fill(String(crop.fieldSizeAcres));
    await this.field('plantingDate').fill(crop.plantingDate);
    if (crop.expectedHarvestDate) await this.field('expectedHarvestDate').fill(crop.expectedHarvestDate);
    if (crop.notes) await this.field('notes').fill(crop.notes);
    await this.saveButton.click();
  }

  /** A crop's card, found by its heading. */
  card(cropName: string): Locator {
    return this.page
      .locator('div')
      .filter({ has: this.page.getByRole('heading', { level: 3, name: cropName, exact: true }) })
      .filter({ has: this.page.getByRole('button', { name: 'View Details' }) })
      .last();
  }

  filter(label: RegExp) {
    return this.page.getByRole('button', { name: label });
  }

  /** Deletes a crop, accepting the browser's "are you sure" dialog. */
  async deleteCrop(cropName: string) {
    this.page.once('dialog', (dialog) => dialog.accept());
    // The delete button is a bare "×" with no accessible name (BUG-003).
    await this.card(cropName).getByRole('button', { name: '×' }).click();
  }
}
