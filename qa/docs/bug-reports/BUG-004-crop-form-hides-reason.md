# BUG-004: The Add Crop form hides why a crop was refused

| | |
|---|---|
| **Severity** | Medium |
| **Priority** | P2 |
| **Component** | Web app: `CropsPage.jsx` |
| **Environment** | Commit `21bc9f2`, Chromium 158 (Playwright 1.63), Linux, local stack |
| **Found by** | TC-CROP-06 (`qa/e2e/tests/crops/crops.spec.ts`) |
| **Status** | Open |

## Summary

When the API refuses a new crop it explains exactly what is wrong, but the
form shows only "Failed to create crop". The farmer has seven fields and no
idea which one to change, and may think the app is broken.

## Steps to reproduce

1. Sign in, open **My Crops**, select **+ Add Crop**.
2. Enter a name, a planting date of 10 days ago, and an expected harvest date
   of 20 days ago.
3. Select **Save Crop**.

## Expected result

"Expected harvest date cannot be before the planting date", the API's own
message, shown on the form.

## Actual result

"Failed to create crop".

## Evidence

The API's answer, which the form receives and does not use:

```http
POST /api/crops
{"name":"Beans","plantingDate":"2026-10-01","expectedHarvestDate":"2026-01-01"}

400 Bad Request
{"message":"Expected harvest date cannot be before the planting date",
 "fieldErrors":{"harvestAfterPlanting":"Expected harvest date cannot be before the planting date"}}
```

Any other refusal goes the same way, for example a negative field size,
which the browser lets through and the API refuses with "Field size must be
greater than zero".

## Cause

`CropsPage.jsx:64`: `catch { setError('Failed to create crop') }` throws the
error away. The Expenses and Harvests pages already do it right:
`setError(err?.response?.data?.message || 'Failed to add expense')`.

## Suggested fix

Use the API's message, as the Expenses page does. Better still, show each
entry of `fieldErrors` next to its field.
