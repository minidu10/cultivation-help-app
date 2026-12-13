import { test, expect } from '../../support/fixtures';
import { buildCrop, isoDate } from '../../support/test-data';

test.describe('Crops', () => {
  test('TC-CROP-01 a new farmer is told how to add the first crop', async ({ signedIn, cropsPage }) => {
    await cropsPage.goto();

    await expect(cropsPage.emptyState).toBeVisible();
    await expect(cropsPage.page.getByText('Click "+ Add Crop" to get started')).toBeVisible();
  });

  test('TC-CROP-02 a farmer adds a crop and sees it on its own card @smoke @mobile', async ({ signedIn, cropsPage }) => {
    const crop = buildCrop({ name: 'Samba Paddy', variety: 'BG 352', fieldLocation: 'North Field', fieldSizeAcres: 2.5 });

    await cropsPage.goto();
    await cropsPage.addCrop(crop);

    const card = cropsPage.card('Samba Paddy');
    await expect(card).toBeVisible();
    await expect(card).toContainText('BG 352');
    await expect(card).toContainText('North Field');
    await expect(card).toContainText('2.5 acres');
    await expect(card).toContainText(`Planted: ${crop.plantingDate}`);
    await expect(cropsPage.filter(/^All \(1\)$/)).toBeVisible();
  });

  test('TC-CROP-03 the crop is saved, not just shown: it is still there after a reload', async ({ signedIn, cropsPage, page }) => {
    const crop = buildCrop();
    await cropsPage.goto();
    await cropsPage.addCrop(crop);
    await expect(cropsPage.card(crop.name)).toBeVisible();

    await page.reload();

    await expect(cropsPage.card(crop.name)).toBeVisible();
  });

  test('TC-CROP-04 status filters count and show only matching crops', async ({ signedIn, cropsPage }) => {
    await signedIn.api.createCrop(buildCrop({ name: 'Chilli' }));
    const growing = await signedIn.api.createCrop(buildCrop({ name: 'Big Onion' }));
    await signedIn.api.put(`/crops/${growing.id}`, { status: 'GROWING' });

    await cropsPage.goto();
    await expect(cropsPage.filter(/^All \(2\)$/)).toBeVisible();

    await cropsPage.filter(/^Growing \(1\)$/).click();
    await expect(cropsPage.card('Big Onion')).toBeVisible();
    await expect(cropsPage.card('Chilli')).toBeHidden();

    await cropsPage.filter(/^Harvested \(0\)$/).click();
    await expect(cropsPage.page.getByText('No Harvested crops')).toBeVisible();
  });

  test('TC-CROP-05 a harvest date before the planting date is refused', async ({ signedIn, cropsPage }) => {
    const crop = buildCrop({ plantingDate: isoDate(-10), expectedHarvestDate: isoDate(-20) });

    await cropsPage.goto();
    await cropsPage.addCrop(crop);

    await expect(cropsPage.error).toBeVisible();
    const saved = await (await signedIn.api.get('/crops')).json();
    expect(saved).toHaveLength(0);
  });

  test('TC-CROP-06 a refused crop says why it was refused', async ({ signedIn, cropsPage }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-004: the form shows "Failed to create crop" and hides the reason' });
    test.fail();

    const crop = buildCrop({ plantingDate: isoDate(-10), expectedHarvestDate: isoDate(-20) });
    await cropsPage.goto();
    await cropsPage.addCrop(crop);

    // The API answers 400 "Expected harvest date cannot be before the planting date".
    await expect(cropsPage.error).toHaveText('Expected harvest date cannot be before the planting date', { timeout: 3_000 });
  });

  test('TC-CROP-07 changing a crop\'s status is saved', async ({ signedIn, cropDetailPage, cropsPage, page }) => {
    const crop = await signedIn.api.createCrop(buildCrop({ name: 'Maize' }));

    await cropDetailPage.goto(crop.id);
    await cropDetailPage.expectCrop('Maize');
    await cropDetailPage.statusSelect.selectOption('READY_TO_HARVEST');
    await cropDetailPage.saveSettingsButton.click();
    await expect(cropDetailPage.saveSettingsButton).toHaveText('Save Settings');

    await page.reload();
    await expect(cropDetailPage.statusSelect).toHaveValue('READY_TO_HARVEST');

    await cropsPage.goto();
    await expect(cropsPage.card('Maize')).toContainText('Ready to Harvest');
  });

  test('TC-CROP-08 a reminder is added to a crop and can be marked done', async ({ signedIn, cropDetailPage }) => {
    const crop = await signedIn.api.createCrop(buildCrop());

    await cropDetailPage.goto(crop.id);
    await cropDetailPage.addReminder('Apply urea top dressing', 'FERTILIZER', `${isoDate(3)}T06:30`);

    const reminder = cropDetailPage.upcomingReminders.getByText('Apply urea top dressing');
    await expect(reminder).toBeVisible();
    await expect(cropDetailPage.upcomingReminders).toContainText(`${isoDate(3)} 06:30`);

    await cropDetailPage.page.getByRole('button', { name: 'Done' }).click();

    await expect(cropDetailPage.page.getByText('No upcoming reminders')).toBeVisible();
    await expect(cropDetailPage.page.getByRole('heading', { name: 'Completed (1)' })).toBeVisible();
  });

  test('TC-CROP-09 a reminder needs a title and a time', async ({ signedIn, cropDetailPage }) => {
    const crop = await signedIn.api.createCrop(buildCrop());

    await cropDetailPage.goto(crop.id);
    await cropDetailPage.reminderTitle.fill('No time given');
    await cropDetailPage.addReminderButton.click();

    await expect(cropDetailPage.error).toHaveText('Reminder title and time are required');
    await expect(cropDetailPage.page.getByText('No upcoming reminders')).toBeVisible();
  });

  test('TC-CROP-10 deleting asks first, and cancelling keeps the crop', async ({ signedIn, cropsPage, page }) => {
    const crop = await signedIn.api.createCrop(buildCrop());
    await cropsPage.goto();

    page.once('dialog', (dialog) => dialog.dismiss());
    await cropsPage.card(crop.name).getByRole('button', { name: '×' }).click();
    await expect(cropsPage.card(crop.name)).toBeVisible();

    await cropsPage.deleteCrop(crop.name);
    await expect(cropsPage.card(crop.name)).toBeHidden();
    await expect(cropsPage.emptyState).toBeVisible();

    const res = await signedIn.api.get(`/crops/${crop.id}`);
    expect(res.status()).toBe(404);
  });
});
