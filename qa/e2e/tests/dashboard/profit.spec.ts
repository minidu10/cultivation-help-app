import { test, expect } from '../../support/fixtures';
import { buildCrop, isoDate, rupees } from '../../support/test-data';

test.describe('Dashboard profit and loss', () => {
  test('TC-DASH-01 costs and sales recorded in the app add up to the profit on the dashboard @smoke', async ({
    signedIn, cropsPage, expensesPage, harvestsPage, dashboardPage,
  }) => {
    // The whole journey through the UI: add a crop, spend on it, sell the harvest.
    const crop = buildCrop({ name: 'Yala Paddy' });
    await cropsPage.goto();
    await cropsPage.addCrop(crop);
    await expect(cropsPage.card('Yala Paddy')).toBeVisible();

    await cropsPage.navigateTo('Expenses');
    await expensesPage.addExpense({ category: 'SEEDS', description: 'Seed paddy', amount: 15000, expenseDate: isoDate(-50) });
    await expensesPage.addExpense({ category: 'FERTILIZER', description: 'Urea', amount: 10000, expenseDate: isoDate(-30) });

    await expensesPage.navigateTo('Harvests');
    await harvestsPage.addHarvest({ harvestDate: isoDate(-1), quantity: 800, unit: 'KG', pricePerUnit: 110 });

    await harvestsPage.navigateTo('Dashboard');
    await dashboardPage.expectLoaded();

    // 800 kg × Rs. 110 = 88,000 revenue, 25,000 costs, 63,000 profit.
    await expect(dashboardPage.tileValue('Harvest revenue')).toHaveText(rupees(88000));
    await expect(dashboardPage.tileValue('Total expenses')).toHaveText(rupees(25000));
    await expect(dashboardPage.tileValue('Net profit')).toHaveText(rupees(63000));
    await expect(dashboardPage.tileValue('Active crops')).toHaveText('1');

    const row = dashboardPage.cropRow('Yala Paddy');
    await expect(row.getByRole('cell')).toHaveText([rupees(88000), rupees(25000), rupees(63000), 'Profit']);
  });

  test('TC-DASH-02 a crop that cost more than it earned shows as a loss', async ({ signedIn, dashboardPage }) => {
    const crop = await signedIn.api.createCrop(buildCrop({ name: 'Failed Chilli' }));
    await signedIn.api.addExpense(crop.id, { category: 'PESTICIDES', description: 'Spray', amount: 20000, expenseDate: isoDate(-20) });
    await signedIn.api.addHarvest(crop.id, { harvestDate: isoDate(-2), quantity: 50, unit: 'KG', pricePerUnit: 300 });

    await dashboardPage.goto();

    // 15,000 revenue against 20,000 costs.
    await expect(dashboardPage.tileValue('Net profit')).toHaveText(rupees(-5000));
    await expect(dashboardPage.cropRow('Failed Chilli').getByRole('cell')).toHaveText([
      rupees(15000), rupees(20000), rupees(-5000), 'Loss',
    ]);
  });

  test('TC-DASH-03 profits and losses of different crops are netted in the totals', async ({ signedIn, dashboardPage }) => {
    const winner = await signedIn.api.createCrop(buildCrop({ name: 'Big Onion' }));
    const loser = await signedIn.api.createCrop(buildCrop({ name: 'Beans' }));
    await signedIn.api.addExpense(winner.id, { category: 'SEEDS', description: 'Sets', amount: 30000, expenseDate: isoDate(-40) });
    await signedIn.api.addHarvest(winner.id, { harvestDate: isoDate(-1), quantity: 1000, unit: 'KG', pricePerUnit: 150 });
    await signedIn.api.addExpense(loser.id, { category: 'LABOR', description: 'Picking', amount: 8000, expenseDate: isoDate(-3) });

    await dashboardPage.goto();

    await expect(dashboardPage.tileValue('Harvest revenue')).toHaveText(rupees(150000));
    await expect(dashboardPage.tileValue('Total expenses')).toHaveText(rupees(38000));
    await expect(dashboardPage.tileValue('Net profit')).toHaveText(rupees(112000));
    await expect(dashboardPage.tileValue('Active crops')).toHaveText('2');
  });

  test('TC-DASH-04 a crop with nothing recorded yet is not called a profit', async ({ signedIn, dashboardPage }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-002: Rs. 0 net is reported as "Profit"' });
    test.fail();

    await signedIn.api.createCrop(buildCrop({ name: 'Just Planted' }));

    await dashboardPage.goto();

    await expect(dashboardPage.cropRow('Just Planted').getByRole('cell').last()).not.toHaveText('Profit', { timeout: 3_000 });
  });

  test('TC-DASH-05 on a phone the crops are listed instead of a wide table @mobile-only', async ({ signedIn, dashboardPage, page }) => {
    const crop = await signedIn.api.createCrop(buildCrop({ name: 'Kurakkan' }));
    await signedIn.api.addHarvest(crop.id, { harvestDate: isoDate(-1), quantity: 100, unit: 'KG', pricePerUnit: 200 });

    await dashboardPage.goto();

    await expect(dashboardPage.cropsTable.getByRole('table')).toHaveCount(0);
    const item = dashboardPage.cropsTable.getByRole('listitem').filter({ hasText: 'Kurakkan' });
    await expect(item).toContainText(rupees(20000));
    await expect(item).toContainText(`Revenue ${rupees(20000)}`);
    await item.getByRole('link', { name: 'Kurakkan' }).click();
    await expect(page).toHaveURL(new RegExp(`/crops/${crop.id}$`));
  });
});
