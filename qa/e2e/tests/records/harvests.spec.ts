import { test, expect } from '../../support/fixtures';
import { buildCrop, displayDate, isoDate, rupees } from '../../support/test-data';

test.describe('Harvests', () => {
  test('TC-HAR-01 a farmer records a sale and sees the revenue @smoke @mobile', async ({ signedIn, harvestsPage }) => {
    await signedIn.api.createCrop(buildCrop());
    const harvestDate = isoDate(-1);

    await harvestsPage.goto();
    await harvestsPage.openAddForm();
    await harvestsPage.fillForm({ harvestDate, quantity: 1200, unit: 'KG', pricePerUnit: 115, buyerName: 'Polonnaruwa rice mill' });

    // The form works out the revenue before saving: 1,200 kg × Rs. 115.
    await expect(harvestsPage.estimatedRevenue).toHaveText(`Estimated revenue: ${rupees(138000)}`);
    await harvestsPage.save();
    await expect(harvestsPage.dialog).toBeHidden();

    const row = harvestsPage.record('1,200 kg');
    await expect(row).toContainText(`${displayDate(harvestDate)} · ${rupees(115)} per kg · Polonnaruwa rice mill`);
    await expect(row).toContainText(rupees(138000));
    await expect(harvestsPage.tileValue('Harvest revenue')).toHaveText(rupees(138000));
    await expect(harvestsPage.tileValue('Harvested')).toHaveText('1,200 kg');
    await expect(harvestsPage.tileValue('Average price')).toHaveText(rupees(115));
  });

  test('TC-HAR-02 several harvests in the same unit are added up', async ({ signedIn, harvestsPage }) => {
    const crop = await signedIn.api.createCrop(buildCrop());
    await signedIn.api.addHarvest(crop.id, { harvestDate: isoDate(-10), quantity: 500, unit: 'KG', pricePerUnit: 100 });
    await signedIn.api.addHarvest(crop.id, { harvestDate: isoDate(-5), quantity: 300, unit: 'KG', pricePerUnit: 120 });

    await harvestsPage.goto();

    // 500 × 100 + 300 × 120 = 86,000 for 800 kg, Rs. 107.5 a kilo.
    await expect(harvestsPage.tileValue('Harvest revenue')).toHaveText(rupees(86000));
    await expect(harvestsPage.tileValue('Harvested')).toHaveText('800 kg');
    await expect(harvestsPage.tileValue('Average price')).toHaveText(rupees(107.5));
  });

  test('TC-HAR-03 harvests in different units are not added together', async ({ signedIn, harvestsPage, page }) => {
    const crop = await signedIn.api.createCrop(buildCrop());
    await signedIn.api.addHarvest(crop.id, { harvestDate: isoDate(-10), quantity: 2, unit: 'TONNE', pricePerUnit: 90000 });
    await signedIn.api.addHarvest(crop.id, { harvestDate: isoDate(-5), quantity: 150, unit: 'KG', pricePerUnit: 100 });

    await harvestsPage.goto();

    await expect(harvestsPage.tileValue('Harvested')).toHaveText('2 harvests');
    await expect(page.getByText('In more than one unit')).toBeVisible();
    await expect(harvestsPage.tileValue('Harvest revenue')).toHaveText(rupees(195000));
  });

  test('TC-HAR-04 a harvest cannot be dated before its crop was planted', async ({ signedIn, harvestsPage }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-001: harvests dated before the planting date are accepted' });
    test.fail();

    const crop = await signedIn.api.createCrop(buildCrop({ plantingDate: isoDate(-30) }));

    await harvestsPage.goto();
    await harvestsPage.openAddForm();
    await harvestsPage.fillForm({ harvestDate: isoDate(-400), quantity: 100, unit: 'KG', pricePerUnit: 100 });
    await harvestsPage.save();

    await expect(harvestsPage.formError).toBeVisible({ timeout: 3_000 });
    const saved = await (await signedIn.api.get(`/crops/${crop.id}/harvests`)).json();
    expect(saved).toHaveLength(0);
  });
});
