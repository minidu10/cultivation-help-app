import { expect, type Locator, type Page } from '@playwright/test';
import { RecordsPage } from './RecordsPage';
import type { NewExpense } from '../support/test-data';

export class ExpensesPage extends RecordsPage {
  readonly category: Locator;
  readonly amount: Locator;
  readonly description: Locator;
  readonly date: Locator;
  readonly notes: Locator;
  readonly formError: Locator;

  constructor(page: Page) {
    super(page, '/expenses', 'Expenses', 'Expenses');
    this.category = this.dialog.getByLabel('Category');
    this.amount = this.dialog.getByLabel('Amount (Rs.)');
    this.description = this.dialog.getByLabel('Description');
    this.date = this.dialog.getByLabel('Date', { exact: true });
    this.notes = this.dialog.getByLabel('Notes');
    this.formError = this.dialog.getByRole('alert');
  }

  async openAddForm() {
    await this.addButton('Add expense').click();
    await expect(this.dialog).toBeVisible();
  }

  async fillForm(expense: Partial<NewExpense>) {
    if (expense.category) await this.category.selectOption(expense.category);
    if (expense.amount !== undefined) await this.amount.fill(String(expense.amount));
    if (expense.description !== undefined) await this.description.fill(expense.description);
    if (expense.expenseDate) await this.date.fill(expense.expenseDate);
    if (expense.notes) await this.notes.fill(expense.notes);
  }

  async addExpense(expense: NewExpense) {
    await this.openAddForm();
    await this.fillForm(expense);
    await this.dialog.getByRole('button', { name: 'Save expense' }).click();
    await expect(this.dialog).toBeHidden();
  }

  async editExpense(description: string, changes: Partial<NewExpense>) {
    await this.page.getByRole('button', { name: `Edit ${description}` }).click();
    await expect(this.dialog).toBeVisible();
    await this.fillForm(changes);
    await this.dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(this.dialog).toBeHidden();
  }

  async deleteExpense(description: string) {
    await this.confirmNextDialog();
    await this.page.getByRole('button', { name: `Delete ${description}` }).click();
  }
}
