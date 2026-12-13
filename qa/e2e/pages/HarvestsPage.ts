import { expect, type Locator, type Page } from '@playwright/test';
import { RecordsPage } from './RecordsPage';
import type { NewHarvest } from '../support/test-data';

const UNIT_LABELS: Record<NewHarvest['unit'], string> = {
  KG: 'kg', TONNE: 'tonnes', BUSHEL: 'bushels', POUND: 'lb', LITER: 'litres',
};

export class HarvestsPage extends RecordsPage {
  readonly date: Locator;
  readonly quantity: Locator;
  readonly unit: Locator;
  readonly price: Locator;
  readonly buyer: Locator;
  readonly estimatedRevenue: Locator;
  readonly formError: Locator;

  constructor(page: Page) {
    super(page, '/harvests', 'Harvests', 'Harvests');
    this.date = this.dialog.getByLabel('Harvest date');
    this.quantity = this.dialog.getByLabel('Quantity');
    // A select inside its label is named by the label plus the chosen option ("Unit kg").
    this.unit = this.dialog.getByLabel(/^Unit/);
    this.price = this.dialog.getByLabel('Price per unit (Rs.)');
    this.buyer = this.dialog.getByLabel('Buyer');
    this.estimatedRevenue = this.dialog.getByText(/^Estimated revenue:/);
    this.formError = this.dialog.getByRole('alert');
  }

  async openAddForm() {
    await this.addButton('Add harvest').click();
    await expect(this.dialog).toBeVisible();
  }

  async fillForm(harvest: Partial<NewHarvest>) {
    if (harvest.harvestDate) await this.date.fill(harvest.harvestDate);
    if (harvest.quantity !== undefined) await this.quantity.fill(String(harvest.quantity));
    if (harvest.unit) await this.unit.selectOption({ label: UNIT_LABELS[harvest.unit] });
    if (harvest.pricePerUnit !== undefined) await this.price.fill(String(harvest.pricePerUnit));
    if (harvest.buyerName) await this.buyer.fill(harvest.buyerName);
  }

  async save() {
    await this.dialog.getByRole('button', { name: 'Save harvest' }).click();
  }

  async addHarvest(harvest: NewHarvest) {
    await this.openAddForm();
    await this.fillForm(harvest);
    await this.save();
    await expect(this.dialog).toBeHidden();
  }
}
