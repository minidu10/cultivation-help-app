# BUG-001: A harvest can be recorded with a date before the crop was planted

| | |
|---|---|
| **Severity** | Medium |
| **Priority** | P2 |
| **Component** | API (harvest validation), web app |
| **Environment** | Commit `21bc9f2`, Chromium 158 (Playwright 1.63), Linux, local stack |
| **Found by** | TC-HAR-04 (`qa/e2e/tests/records/harvests.spec.ts`) |
| **Status** | Open |

## Summary

The app refuses a crop whose expected harvest date is before its planting
date, but it accepts an actual harvest dated before planting. A typing
mistake in the year (2025 for 2026) is saved silently, and the crop's
history then shows a sale before the seed was in the ground.

## Steps to reproduce

1. Sign in and add a crop planted 30 days ago.
2. Go to **Harvests**, choose the crop, select **Add harvest**.
3. Set the harvest date to more than a year ago, quantity 100, unit kg, price 100.
4. Select **Save harvest**.

## Expected result

The harvest is refused with a message such as "Harvest date cannot be before
the planting date (dd Mmm yyyy)", the same way the crop form refuses an
expected harvest date before planting.

## Actual result

The harvest is saved and listed. Its revenue counts towards the crop's
profit.

## Evidence

Through the API, for a crop planted on 2026-10-01:

```http
POST /api/crops/2/harvests
{"harvestDate":"2020-01-01","quantity":5,"unit":"KG","pricePerUnit":10}

200 OK
{"id":1,"harvestDate":"2020-01-01","quantity":5,"unit":"KG","pricePerUnit":10,"totalRevenue":50, ...}
```

The crop's own rule, for comparison:

```http
POST /api/crops
{"name":"Beans","plantingDate":"2026-10-01","expectedHarvestDate":"2026-01-01"}

400 Bad Request
{"message":"Expected harvest date cannot be before the planting date", ...}
```

## Cause

`HarvestRequest` checks only that `harvestDate` is present. Nothing compares
it with the crop's `plantingDate`.

## Suggested fix

Check `harvestDate >= crop.plantingDate` in the harvest service, for both
create and update, and return 400 with a field error. Set the date input's
`min` to the planting date, so the browser's date picker helps as well.
