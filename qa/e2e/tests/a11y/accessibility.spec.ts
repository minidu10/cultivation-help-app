import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/fixtures';
import { buildCrop } from '../../support/test-data';

/** WCAG 2.1 level AA, the level public-sector sites are usually held to. */
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function scan(page: Page, rules?: string[]) {
  // Pages are loaded on demand: until the heading is there, axe would scan
  // the loading spinner and find nothing wrong.
  await expect(page.getByRole('heading').first()).toBeVisible();
  // Pages fade in. Scanning mid-animation measures half-transparent text and
  // misses contrast problems, so wait for every finite animation to end.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState === 'finished'),
  );
  const builder = new AxeBuilder({ page }).withTags(WCAG_AA);
  if (rules) builder.withRules(rules);
  const { violations } = await builder.analyze();
  // A readable summary in the failure message, instead of a huge object.
  return violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

test.describe('Accessibility', () => {
  for (const path of ['/', '/login', '/forgot-password']) {
    test(`TC-A11Y-01 ${path} has no WCAG 2.1 AA violations`, async ({ page }) => {
      await page.goto(path);

      expect(await scan(page)).toEqual([]);
    });
  }

  test('TC-A11Y-02 the sign-in form works with the keyboard alone', async ({ page, user, loginPage, dashboardPage }) => {
    await loginPage.goto();

    await loginPage.emailInput.focus();
    await page.keyboard.type(user.email);
    await page.keyboard.press('Tab');
    await expect(loginPage.passwordInput).toBeFocused();
    await page.keyboard.type(user.password);
    await page.keyboard.press('Enter');

    await dashboardPage.expectLoaded();
  });

  test('TC-A11Y-03 every form control on the crop pages has a name a screen reader can read', async ({
    signedIn, page, cropsPage,
  }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-003: labels are not connected to their controls' });
    test.fail();
    const crop = await signedIn.api.createCrop(buildCrop());
    const nameRules = ['label', 'select-name', 'button-name', 'aria-toggle-field-name'];

    await cropsPage.goto();
    await cropsPage.addCropButton.click();
    const addForm = await scan(page, nameRules);

    await page.goto(`/crops/${crop.id}`);
    await expect(page.getByRole('heading', { name: 'Crop Settings' })).toBeVisible();
    const detail = await scan(page, nameRules);

    expect([...addForm, ...detail]).toEqual([]);
  });

  test('TC-A11Y-04 the reminder email switch can be reached and changed with the keyboard', async ({ signedIn, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-003: the switch is a div with no tabindex or key handler' });
    test.fail();

    await page.goto('/settings');
    const toggle = page.getByRole('switch');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');

    await toggle.focus();
    await expect(toggle).toBeFocused({ timeout: 2_000 });
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  test('TC-A11Y-05 small text meets the 4.5:1 contrast minimum', async ({ page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-005: --text-faint is 4.48:1 on white' });
    test.fail();

    await page.goto('/register');

    expect(await scan(page, ['color-contrast'])).toEqual([]);
  });
});
