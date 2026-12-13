import { test, expect, signInBrowser } from '../../support/fixtures';
import { buildCrop, isoDate } from '../../support/test-data';

test.describe('One farmer cannot reach another farmer\'s data', () => {
  test('TC-SEC-01 opening another farmer\'s crop by its address shows nothing of it @smoke', async ({
    page, createUser, cropDetailPage,
  }) => {
    const owner = await createUser({ fullName: 'Owner Farmer' });
    const crop = await owner.api.createCrop(buildCrop({ name: 'Secret Paddy', fieldLocation: 'Hidden Field' }));
    await owner.api.addExpense(crop.id, { category: 'SEEDS', description: 'Private seed cost', amount: 7777, expenseDate: isoDate(-1) });

    const intruder = await createUser({ fullName: 'Other Farmer' });
    await signInBrowser(page, intruder.session);
    await cropDetailPage.goto(crop.id);

    await expect(page.getByText('Failed to load crop management data')).toBeVisible();
    await expect(page.getByText('Secret Paddy')).toHaveCount(0);
    await expect(page.getByText('Hidden Field')).toHaveCount(0);
  });

  test('TC-SEC-02 the API answers "not found" for every way into another farmer\'s records', async ({ createUser }) => {
    const owner = await createUser();
    const crop = await owner.api.createCrop(buildCrop());
    const expense = await owner.api.addExpense(crop.id, { category: 'LABOR', description: 'Owner only', amount: 1000, expenseDate: isoDate(-1) });
    const harvest = await owner.api.addHarvest(crop.id, { harvestDate: isoDate(-1), quantity: 10, unit: 'KG', pricePerUnit: 10 });

    const intruder = (await createUser()).api;
    const attempts = [
      { name: 'read the crop', send: () => intruder.get(`/crops/${crop.id}`) },
      { name: 'rename the crop', send: () => intruder.put(`/crops/${crop.id}`, { name: 'Mine now' }) },
      { name: 'list its expenses', send: () => intruder.get(`/crops/${crop.id}/expenses`) },
      { name: 'add an expense to it', send: () => intruder.post(`/crops/${crop.id}/expenses`, { category: 'SEEDS', description: 'x', amount: 1, expenseDate: isoDate() }) },
      { name: 'change its expense', send: () => intruder.put(`/crops/${crop.id}/expenses/${expense.id}`, { amount: 1 }) },
      { name: 'delete its expense', send: () => intruder.delete(`/crops/${crop.id}/expenses/${expense.id}`) },
      { name: 'list its harvests', send: () => intruder.get(`/crops/${crop.id}/harvests`) },
      { name: 'delete its harvest', send: () => intruder.delete(`/crops/${crop.id}/harvests/${harvest.id}`) },
      { name: 'read its reminders', send: () => intruder.get(`/crops/${crop.id}/reminders`) },
      { name: 'delete the crop', send: () => intruder.delete(`/crops/${crop.id}`) },
    ];

    for (const attempt of attempts) {
      await test.step(attempt.name, async () => {
        const res = await attempt.send();
        // 404, not 403: a 403 would confirm that the crop exists.
        expect(res.status(), attempt.name).toBe(404);
      });
    }

    // And nothing changed for the owner.
    const after = await (await owner.api.get(`/crops/${crop.id}/expenses`)).json();
    expect(after).toEqual([expect.objectContaining({ id: expense.id, amount: 1000 })]);
  });

  test('TC-SEC-03 private API endpoints refuse requests with no token', async ({ api }) => {
    for (const path of ['/crops', '/dashboard/summary', '/users/me', '/reminders/due', '/alerts']) {
      await test.step(path, async () => {
        expect((await api.get(path)).status(), path).toBe(401);
      });
    }
  });

  test('TC-SEC-04 a tampered token is refused', async ({ user, api }) => {
    const [header, payload] = user.session.token.split('.');
    const forged = `${header}.${payload}.not-the-real-signature`;

    const res = await api.as({ ...user.session, token: forged }).get('/crops');

    expect(res.status()).toBe(401);
  });

  test('TC-SEC-05 text a farmer types is shown as text, never run as code', async ({ signedIn, cropsPage, page }) => {
    const payload = '<img src=x onerror="window.__xss=1">';
    await signedIn.api.createCrop(buildCrop({ name: payload, notes: '<script>window.__xss=2</script>' }));

    await cropsPage.goto();

    await expect(page.getByRole('heading', { level: 3, name: payload })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });
});
