# BUG-003: Form controls on the crop and settings pages have no accessible name, and two toggles cannot be used with a keyboard

| | |
|---|---|
| **Severity** | Medium |
| **Priority** | P2 |
| **Component** | Web app: `CropsPage.jsx`, `CropManagementPage.jsx`, `SettingsPage.jsx` |
| **Environment** | Commit `21bc9f2`, Chromium 158 (Playwright 1.63), axe-core 4.14, Linux |
| **Found by** | TC-A11Y-03, TC-A11Y-04 (`qa/e2e/tests/a11y/accessibility.spec.ts`) |
| **Status** | Open |

## Summary

Several form fields show a label on screen that is not connected to the
field. A screen reader announces them as "edit text" or "combo box" with no
name, so a blind farmer cannot tell the planting date from the harvest date,
or which drop-down sets the crop's status. Two on/off toggles are plain
`div`s: they cannot be reached with Tab or switched with Space. This fails
WCAG 2.1 success criteria 1.3.1 (Info and Relationships), 4.1.2 (Name, Role,
Value) and 2.1.1 (Keyboard).

The sign-in, registration and expense/harvest forms do this correctly, so
the fix is to follow their pattern.

## Steps to reproduce

1. Sign in, open **My Crops**, select **+ Add Crop**.
2. Run an axe scan, or turn on a screen reader and Tab to **Planting Date**.
3. Open a crop's page and Tab through **Crop Settings** and **Add Reminder**.
4. Open **Settings** and try to reach the **Reminder emails** switch with Tab.

## Expected result

Every field is announced with its visible label. Every toggle can be focused
and switched with the keyboard.

## Actual result

axe-core reports these violations (critical impact):

| Page | Rule | Element |
|---|---|---|
| Add Crop form | `label` | `input[name="plantingDate"]`, `input[name="expectedHarvestDate"]` |
| Crop page | `select-name` | Crop Status select, Reminder Type select |
| Crop page | `label` | Reminder Date & Time input |
| Settings | `label` | Email field (read-only) |
| Settings | `aria-toggle-field-name` | Reminder emails switch |

Not reported by axe, found while writing the tests:

- The Add Crop text fields are named only by their placeholder ("e.g. Rice"),
  which disappears as soon as the farmer types.
- The **AI Recommendations** toggle on a crop's page and the **Reminder
  emails** switch in Settings are `div`s with `onClick`: no `tabindex`, no key
  handler. TC-A11Y-04 shows the switch never receives focus.
- The delete button on a crop card is a bare "×" with no `aria-label`, so it
  is announced as "times, button".

## Evidence

From TC-A11Y-03:

```
critical label: input[name="plantingDate"], input[name="expectedHarvestDate"]
critical label: input[type="datetime-local"]
critical select-name: div:nth-child(1) > select, div:nth-child(2) > select
```

From TC-A11Y-04:

```
Locator:  getByRole('switch')
Expected: focused
Received: inactive
```

The page objects work around this today: `CropsPage.ts` and
`CropDetailPage.ts` find these fields by `name` attribute or position
instead of by label.

## Cause

In these three pages the `<label>` has no `htmlFor` and the input has no
`id`, and the toggles are `div`s instead of buttons.

## Suggested fix

- Connect each label: `useId()` with `htmlFor` and `id`, as `StyledInput` in
  `AuthUI.jsx` already does, or wrap the input in its label as `Field` in
  `RecordUI.jsx` does.
- Make each toggle a `<button type="button" role="switch" aria-checked={on}>`
  with the label text as its name.
- Give the crop card's "×" button `aria-label={`Delete ${crop.name}`}`.

Then switch the page objects to `getByLabel()` and remove the `test.fail()`
lines from TC-A11Y-03 and TC-A11Y-04.
