import { test, expect } from '../../support/fixtures';
import { buildCrop } from '../../support/test-data';

/**
 * The advisor calls a paid language model, whose answers change from run to
 * run. These tests replace the two AI endpoints with fixed answers
 * (page.route), so they check what the app does with an answer, an error or
 * an outage, every time, at no cost.
 */
test.describe('AI advisor', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/ai/health', (route) =>
      route.fulfill({ json: { status: 'UP', configured: true, model: 'test-model' } }),
    );
  });

  test('TC-AI-01 a question is answered, and the farm\'s crops are sent with it @smoke', async ({ signedIn, page }) => {
    await signedIn.api.createCrop(buildCrop({ name: 'Samba Paddy', variety: 'BG 352', fieldSizeAcres: 2.5, fieldLocation: 'Ampara' }));
    let sent: { question: string; cropContext: string } | undefined;
    await page.route('**/api/ai/ask', async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({
        json: { answer: 'Apply **urea** in three splits:\n* 2 weeks after sowing\n* at tillering\n* at panicle start' },
      });
    });

    await page.goto('/ai-advisor');
    await expect(page.getByRole('status').filter({ hasText: 'Online · test-model' })).toBeVisible();
    await page.getByLabel('Farm context').fill('Rain-fed field, sandy soil');
    await page.getByLabel('Your question').fill('When should I apply urea?');
    await page.getByLabel('Your question').press('Enter');

    const chat = page.getByRole('region', { name: 'Chat with AgroMaster AI' });
    await expect(chat.getByText('When should I apply urea?')).toBeVisible();
    await expect(chat.getByText('at tillering')).toBeVisible();
    // Markdown bold is shown as bold, not as asterisks.
    await expect(chat.locator('strong', { hasText: 'urea' })).toBeVisible();
    await expect(chat.getByText('**urea**')).toHaveCount(0);

    expect(sent?.question).toBe('When should I apply urea?');
    expect(sent?.cropContext).toContain('Rain-fed field, sandy soil');
    expect(sent?.cropContext).toContain('Samba Paddy, variety BG 352, planted');
    expect(sent?.cropContext).toContain('2.5 acres, at Ampara.');
  });

  test('TC-AI-02 a suggested question can be asked with one tap @mobile', async ({ signedIn, page }) => {
    await page.route('**/api/ai/ask', (route) => route.fulfill({ json: { answer: 'Use a balanced NPK mix.' } }));

    await page.goto('/ai-advisor');
    await page.getByRole('button', { name: 'What is the best fertilizer for rice cultivation?' }).click();

    await expect(page.getByText('Use a balanced NPK mix.')).toBeVisible();
    await expect(page.getByLabel('Your question')).toHaveValue('');
  });

  test('TC-AI-03 when the AI service fails the farmer sees why, and can ask again', async ({ signedIn, page }) => {
    let calls = 0;
    await page.route('**/api/ai/ask', (route) => {
      calls += 1;
      return calls === 1
        ? route.fulfill({ status: 503, json: { message: 'The AI advisor is busy. Try again in a minute.' } })
        : route.fulfill({ json: { answer: 'Second time lucky.' } });
    });

    await page.goto('/ai-advisor');
    const question = page.getByLabel('Your question');
    await question.fill('How much water does rice need?');
    await question.press('Enter');
    await expect(page.getByText('The AI advisor is busy. Try again in a minute.')).toBeVisible();

    await question.fill('How much water does rice need?');
    await question.press('Enter');
    await expect(page.getByText('Second time lucky.')).toBeVisible();
  });

  test('TC-AI-04 an empty answer is not shown as a blank bubble', async ({ signedIn, page }) => {
    await page.route('**/api/ai/ask', (route) => route.fulfill({ json: { answer: '   ' } }));

    await page.goto('/ai-advisor');
    await page.getByLabel('Your question').fill('Anything?');
    await page.getByLabel('Your question').press('Enter');

    await expect(page.getByText('The advisor sent back an empty answer. Please try asking again.')).toBeVisible();
  });

  test('TC-AI-05 the status badge tells the truth when the service is down', async ({ signedIn, page }) => {
    await page.unroute('**/api/ai/health');
    await page.route('**/api/ai/health', (route) => route.fulfill({ status: 502, body: 'Bad Gateway' }));

    await page.goto('/ai-advisor');

    await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();
  });

  test('TC-AI-06 the send button stays off until there is a question', async ({ signedIn, page }) => {
    await page.goto('/ai-advisor');
    const send = page.getByRole('button', { name: 'Send' });

    await expect(send).toBeDisabled();
    await page.getByLabel('Your question').fill('   ');
    await expect(send).toBeDisabled();
    await page.getByLabel('Your question').fill('Is it going to rain?');
    await expect(send).toBeEnabled();
  });
});
