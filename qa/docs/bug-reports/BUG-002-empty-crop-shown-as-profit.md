# BUG-002: A crop with nothing recorded is labelled "Profit" on the dashboard

| | |
|---|---|
| **Severity** | Low |
| **Priority** | P3 |
| **Component** | API (dashboard summary, profit and loss) |
| **Environment** | Commit `21bc9f2`, Chromium 158 (Playwright 1.63), Linux, local stack |
| **Found by** | TC-DASH-04 (`qa/e2e/tests/dashboard/profit.spec.ts`) |
| **Status** | Open |

## Summary

A crop that was just planted, with no expenses and no harvests, shows a green
**Profit** badge on the dashboard. Rs. 0 earned and Rs. 0 spent is not a
profit, and the badge suggests the crop is doing well before anything has
happened.

## Steps to reproduce

1. Sign in with a new account.
2. Add a crop. Do not add expenses or harvests.
3. Open the **Dashboard** and look at the crop's row in **Your crops**.

## Expected result

A neutral badge, such as "No records yet", or "Break even" when revenue and
costs are equal and non-zero.

## Actual result

Revenue Rs. 0, Expenses Rs. 0, Profit Rs. 0, badge **Profit**.

## Evidence

```http
GET /api/dashboard/summary

{"crops":[{"cropName":"Rice","totalExpenses":0,"totalRevenue":0,"netProfit":0,"result":"PROFIT", ...}], ...}
```

Failing assertion from TC-DASH-04:

```
Expected: not "Profit"
Received: "Profit"
```

## Cause

Both places that set the result treat zero as a profit:

- `DashboardService.java:78`: `net.compareTo(BigDecimal.ZERO) >= 0 ? "PROFIT" : "LOSS"`
- `ProfitLossResponse.java:21`: the same expression

## Suggested fix

Return a third value, for example `BREAK_EVEN` when net is zero, or
`NO_RECORDS` when both totals are zero. The web app's `ResultChip` already
shows a grey badge for anything that is not `PROFIT` or `LOSS`, so the
frontend needs only a label. The Android app reads the same field and needs
the same change.
