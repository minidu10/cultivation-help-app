import { test, expect } from '../../support/fixtures';
import { buildCrop, displayDate, isoDate, rupees, type NewExpense } from '../../support/test-data';

test.describe('Expenses', () => {
  test('TC-EXP-01 with no crops, the farmer is asked to add one first', async ({ signedIn, expensesPage, page }) => {
    await expensesPage.goto();

    await expect(page.getByText('Add a crop first')).toBeVisible();
    await page.getByRole('link', { name: 'Go to My Crops' }).click();
    await expect(page).toHaveURL(/\/crops$/);
  });

  test('TC-EXP-02 a farmer records an expense against a crop @smoke @mobile', async ({ signedIn, expensesPage }) => {
    const crop = await signedIn.api.createCrop(buildCrop());
    const expense: NewExpense = {
      category: 'FERTILIZER', description: 'Urea 50kg', amount: 9500, expenseDate: isoDate(-3), notes: 'From Agrarian centre',
    };

    await expensesPage.goto();
    await expect(expensesPage.cropPicker).toHaveValue(String(crop.id));
    await expensesPage.addExpense(expense);

    const row = expensesPage.record('Urea 50kg');
    await expect(row).toContainText(`Fertilizer · ${displayDate(expense.expenseDate)}`);
    await expect(row).toContainText('From Agrarian centre');
    await expect(row).toContainText(rupees(9500));
    await expect(expensesPage.tileValue('Total spent')).toHaveText(rupees(9500));
    await expect(expensesPage.tileValue('Biggest cost')).toHaveText('Fertilizer');
  });

  test('TC-EXP-03 the totals and the breakdown add up across categories', async ({ signedIn, expensesPage, page }) => {
    const crop = await signedIn.api.createCrop(buildCrop());
    const expenses: NewExpense[] = [
      { category: 'SEEDS', description: 'BG 352 seed paddy', amount: 6000, expenseDate: isoDate(-40) },
      { category: 'LABOR', description: 'Transplanting crew', amount: 12000, expenseDate: isoDate(-35) },
      { category: 'LABOR', description: 'Weeding', amount: 3000, expenseDate: isoDate(-20) },
      { category: 'FERTILIZER', description: 'TSP', amount: 4000, expenseDate: isoDate(-15) },
    ];
    for (const e of expenses) await signedIn.api.addExpense(crop.id, e);

    await expensesPage.goto();

    await expect(expensesPage.records).toHaveCount(4);
    await expect(expensesPage.tileValue('Total spent')).toHaveText(rupees(25000));
    await expect(page.getByText('4 expenses')).toBeVisible();
    await expect(expensesPage.tileValue('Biggest cost')).toHaveText('Labor');
    // 15,000 of 25,000 went on labour.
    await expect(page.getByText('60% of the spending')).toBeVisible();
    await expect(expensesPage.tileValue('Spending since')).toHaveText(displayDate(isoDate(-40)));

    // Newest first.
    await expect(expensesPage.records.first()).toContainText('TSP');
    await expect(expensesPage.records.last()).toContainText('BG 352 seed paddy');
  });

  test('TC-EXP-04 editing an expense updates the total', async ({ signedIn, expensesPage }) => {
    const crop = await signedIn.api.createCrop(buildCrop());
    await signedIn.api.addExpense(crop.id, { category: 'TRANSPORT', description: 'Lorry to mill', amount: 2500, expenseDate: isoDate(-1) });

    await expensesPage.goto();
    await expensesPage.editExpense('Lorry to mill', { amount: 3200 });

    await expect(expensesPage.record('Lorry to mill')).toContainText(rupees(3200));
    await expect(expensesPage.tileValue('Total spent')).toHaveText(rupees(3200));
  });

  test('TC-EXP-05 deleting the only expense leaves the empty list', async ({ signedIn, expensesPage, page }) => {
    const crop = await signedIn.api.createCrop(buildCrop());
    await signedIn.api.addExpense(crop.id, { category: 'IRRIGATION', description: 'Water pump fuel', amount: 1800, expenseDate: isoDate(-2) });

    await expensesPage.goto();
    await expensesPage.deleteExpense('Water pump fuel');

    await expect(page.getByText('No expenses recorded yet')).toBeVisible();
  });

  test('TC-EXP-06 each crop has its own expenses', async ({ signedIn, expensesPage }) => {
    const paddy = await signedIn.api.createCrop(buildCrop({ name: 'Paddy field' }));
    const chilli = await signedIn.api.createCrop(buildCrop({ name: 'Chilli plot' }));
    await signedIn.api.addExpense(paddy.id, { category: 'SEEDS', description: 'Paddy seed', amount: 5000, expenseDate: isoDate(-5) });
    await signedIn.api.addExpense(chilli.id, { category: 'PESTICIDES', description: 'Mite spray', amount: 1500, expenseDate: isoDate(-5) });

    await expensesPage.goto();
    await expensesPage.selectCrop('Chilli plot (Samba)');

    await expect(expensesPage.record('Mite spray')).toBeVisible();
    await expect(expensesPage.record('Paddy seed')).toHaveCount(0);
    await expect(expensesPage.tileValue('Total spent')).toHaveText(rupees(1500));
  });

  test('TC-EXP-07 an amount of zero is refused, and the form says why', async ({ signedIn, expensesPage }) => {
    // The browser accepts 0 (the input has min="0"); the API requires more than zero.
    await signedIn.api.createCrop(buildCrop());

    await expensesPage.goto();
    await expensesPage.openAddForm();
    await expensesPage.fillForm({ category: 'SEEDS', description: 'Nothing', amount: 0, expenseDate: isoDate() });
    await expensesPage.dialog.getByRole('button', { name: 'Save expense' }).click();

    await expect(expensesPage.formError).toHaveText('Amount must be greater than zero');
    await expect(expensesPage.dialog).toBeVisible();
  });

  test('TC-EXP-08 an amount with fractions of a cent is stopped by the browser', async ({ signedIn, expensesPage, page }) => {
    await signedIn.api.createCrop(buildCrop());
    let posted = false;
    page.on('request', (req) => { if (req.method() === 'POST' && req.url().includes('/expenses')) posted = true; });

    await expensesPage.goto();
    await expensesPage.openAddForm();
    await expensesPage.fillForm({ category: 'SEEDS', description: 'Seed', amount: 10.005, expenseDate: isoDate() });
    await expensesPage.dialog.getByRole('button', { name: 'Save expense' }).click();

    // step="0.01": the form is invalid, so nothing is sent.
    expect(await expensesPage.amount.evaluate((el: HTMLInputElement) => el.validity.stepMismatch)).toBe(true);
    await expect(expensesPage.dialog).toBeVisible();
    expect(posted).toBe(false);
  });
});
