# AgroMaster — Test Cases

Every automated case has the same ID in its Playwright test title, so a
failure in the report leads straight back to the row here. The steps of an
automated case are its test code; the manual cases at the end are written
out in full.

**Priority:** P1 must pass for a release · P2 should pass · P3 nice to have
**Type:** F functional · N negative · S security · A accessibility · U usability
**Status:** ✅ passing · 🐞 fails, bug open (the test is marked `test.fail()`)

---

## Registration — [`auth/register.spec.ts`](../e2e/tests/auth/register.spec.ts)

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-AUTH-01 | New farmer enters email, enters the emailed code, fills in details | Account created, dashboard opens with "Ayubowan, *first name*" | P1 | F | ✅ |
| TC-AUTH-02 | Enter a wrong code | "Incorrect code. 4 attempt(s) remaining."; stays on the code step | P1 | N | ✅ |
| TC-AUTH-03 | Enter a wrong code 5 times, then the right one | Right code refused: "Too many incorrect attempts. Request a new code." | P1 | S | ✅ |
| TC-AUTH-04 | Request a code for an email that already has an account | "This email is already registered. Try logging in instead." | P2 | N | ✅ |
| TC-AUTH-05 | Type `12ab 34-5678` into the code box | Box holds `123456`: digits only, six at most | P3 | U | ✅ |
| TC-AUTH-06 | Password missing one rule (5 data sets: length, upper, lower, number, special) | The missing rule is listed and "Start Growing Free" is disabled | P2 | N | ✅ |
| TC-AUTH-07 | Confirm password differs | "Passwords do not match"; no account created | P2 | N | ✅ |

## Sign in and sessions — [`auth/login.spec.ts`](../e2e/tests/auth/login.spec.ts), [`auth/session.spec.ts`](../e2e/tests/auth/session.spec.ts)

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-AUTH-08 | Sign in with a registered email and password (desktop and phone) | Dashboard opens | P1 | F | ✅ |
| TC-AUTH-09 | Sign in with the email in capitals and with a leading space | Signed in | P3 | F | ✅ |
| TC-AUTH-10 | Wrong password, unknown email, password in the wrong case | The same message for all three: "Invalid email or password. Please try again." | P1 | S | ✅ |
| TC-AUTH-11 | Open each private page (7 pages) without signing in | Sent to the home page | P1 | S | ✅ |
| TC-AUTH-12 | Sign out, then go back and type `/dashboard` | Home page each time; the refresh token is refused by the API afterwards | P1 | S | ✅ |
| TC-AUTH-13 | Access token has expired, refresh token is valid | Token renewed in the background; dashboard loads | P2 | F | ✅ |
| TC-AUTH-14 | Both tokens are invalid | Sent to sign in with "Your session has ended. Please sign in again." | P2 | F | ✅ |

## Password reset — [`auth/forgot-password.spec.ts`](../e2e/tests/auth/forgot-password.spec.ts)

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-AUTH-15 | Request a reset code, enter it with a new password | Back at sign in with "Password updated…"; old password refused, new one works | P1 | F | ✅ |
| TC-AUTH-16 | Request a reset for an email with no account | Same message as for a real account; no email sent | P1 | S | ✅ |
| TC-AUTH-17 | Use a reset code a second time | "This code has already been used" | P2 | S | ✅ |

## Crops and reminders — [`crops/crops.spec.ts`](../e2e/tests/crops/crops.spec.ts)

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-CROP-01 | New farmer opens My Crops | "No crops yet" with a hint to add one | P3 | U | ✅ |
| TC-CROP-02 | Add a crop with all fields (desktop and phone) | Card shows name, variety, location, size, planting date, "Planted"; "All (1)" | P1 | F | ✅ |
| TC-CROP-03 | Add a crop, reload the page | Crop is still there | P1 | F | ✅ |
| TC-CROP-04 | Two crops, one Growing; use the filters | Counts are right; each filter shows only matching crops | P2 | F | ✅ |
| TC-CROP-05 | Expected harvest date before planting date | Crop not saved; an error is shown | P2 | N | ✅ |
| TC-CROP-06 | As TC-CROP-05 | The error says what is wrong | P2 | U | 🐞 [BUG-004](bug-reports/BUG-004-crop-form-hides-reason.md) |
| TC-CROP-07 | Change status to Ready to harvest and save | Status kept after reload and shown on the card | P2 | F | ✅ |
| TC-CROP-08 | Add a reminder, mark it done | Listed under Upcoming with its time, then moves to Completed | P2 | F | ✅ |
| TC-CROP-09 | Add a reminder with no time | "Reminder title and time are required"; nothing saved | P3 | N | ✅ |
| TC-CROP-10 | Delete a crop, cancel; delete again, confirm | Cancel keeps it; confirm removes it and the API returns 404 for it | P2 | F | ✅ |

## Expenses — [`records/expenses.spec.ts`](../e2e/tests/records/expenses.spec.ts)

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-EXP-01 | Open Expenses with no crops | "Add a crop first" with a link to My Crops | P3 | U | ✅ |
| TC-EXP-02 | Add an expense (desktop and phone) | Row shows description, category, date, notes, amount; "Total spent" and "Biggest cost" update | P1 | F | ✅ |
| TC-EXP-03 | Four expenses in three categories | Total Rs. 25,000; Labor is biggest at 60%; oldest date shown; newest first | P1 | F | ✅ |
| TC-EXP-04 | Edit an expense's amount | Row and total show the new amount | P1 | F | ✅ |
| TC-EXP-05 | Delete the only expense | "No expenses recorded yet" | P2 | F | ✅ |
| TC-EXP-06 | Two crops with their own expenses; switch crop | Only the chosen crop's expenses and total | P1 | F | ✅ |
| TC-EXP-07 | Amount 0 (boundary) | Refused: "Amount must be greater than zero" shown in the form | P2 | N | ✅ |
| TC-EXP-08 | Amount 10.005 (more than 2 decimals) | Browser blocks the form; nothing is sent | P3 | N | ✅ |

## Harvests — [`records/harvests.spec.ts`](../e2e/tests/records/harvests.spec.ts)

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-HAR-01 | Add 1,200 kg at Rs. 115 (desktop and phone) | Form shows "Estimated revenue: Rs. 138,000" before saving; tiles show revenue, 1,200 kg, Rs. 115 average | P1 | F | ✅ |
| TC-HAR-02 | Two harvests in kg | Revenue Rs. 86,000, 800 kg, average Rs. 107.5 | P1 | F | ✅ |
| TC-HAR-03 | One harvest in tonnes, one in kg | Quantities not added ("In more than one unit"); revenue still totalled | P2 | F | ✅ |
| TC-HAR-04 | Harvest dated before the crop was planted | Refused | P2 | N | 🐞 [BUG-001](bug-reports/BUG-001-harvest-before-planting.md) |

## Dashboard — [`dashboard/profit.spec.ts`](../e2e/tests/dashboard/profit.spec.ts)

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-DASH-01 | Full journey in the UI: add crop, two expenses, one harvest, open dashboard | Revenue Rs. 88,000, expenses Rs. 25,000, net profit Rs. 63,000, crop row "Profit" | P1 | F | ✅ |
| TC-DASH-02 | Crop with costs above revenue | Net profit Rs. -5,000; crop row "Loss" | P1 | F | ✅ |
| TC-DASH-03 | One profitable and one losing crop | Totals net out: Rs. 150,000 − Rs. 38,000 = Rs. 112,000 | P1 | F | ✅ |
| TC-DASH-04 | Crop with nothing recorded | Not labelled "Profit" | P3 | F | 🐞 [BUG-002](bug-reports/BUG-002-empty-crop-shown-as-profit.md) |
| TC-DASH-05 | Dashboard on a phone | Crops listed (no wide table); a crop opens its page | P3 | U | ✅ |

## Security — [`security/access-control.spec.ts`](../e2e/tests/security/access-control.spec.ts)

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-SEC-01 | Farmer B opens farmer A's crop by its URL | Error shown; none of A's data on the page | P1 | S | ✅ |
| TC-SEC-02 | Farmer B calls 10 API endpoints on A's crop, expenses, harvests, reminders | Every call 404 (not 403, which would confirm it exists); A's data unchanged | P1 | S | ✅ |
| TC-SEC-03 | Private endpoints with no token | 401 | P1 | S | ✅ |
| TC-SEC-04 | Token with a forged signature | 401 | P1 | S | ✅ |
| TC-SEC-05 | Crop name `<img src=x onerror=…>`, notes `<script>…` | Shown as text; script never runs | P1 | S | ✅ |

## Accessibility — [`a11y/accessibility.spec.ts`](../e2e/tests/a11y/accessibility.spec.ts)

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-A11Y-01 | axe scan of `/`, `/login`, `/forgot-password` | No WCAG 2.1 AA violations | P2 | A | ✅ |
| TC-A11Y-02 | Sign in with the keyboard only | Tab order email → password; Enter signs in | P2 | A | ✅ |
| TC-A11Y-03 | axe scan of the Add Crop form and a crop's page | Every control has an accessible name | P2 | A | 🐞 [BUG-003](bug-reports/BUG-003-form-controls-without-names.md) |
| TC-A11Y-04 | Reach and toggle the reminder email switch with the keyboard | Switch takes focus; Space toggles it | P2 | A | 🐞 [BUG-003](bug-reports/BUG-003-form-controls-without-names.md) |
| TC-A11Y-05 | Contrast scan of `/register` | All text at least 4.5:1 | P3 | A | 🐞 [BUG-005](bug-reports/BUG-005-text-contrast.md) |

## AI advisor — [`ai/ai-advisor.spec.ts`](../e2e/tests/ai/ai-advisor.spec.ts)

The AI endpoints are stubbed in these tests; see the test plan, section 4.

| ID | Scenario | Expected result | Pri | Type | Status |
|---|---|---|---|---|---|
| TC-AI-01 | Ask a question with farm context typed in | Question and answer shown, markdown bold rendered; request carries the typed context and each crop's details | P1 | F | ✅ |
| TC-AI-02 | Tap a suggested question (desktop and phone) | Answer shown; question box stays empty | P2 | F | ✅ |
| TC-AI-03 | AI returns 503, then works | The server's message shown; asking again works | P2 | N | ✅ |
| TC-AI-04 | AI returns a blank answer | "The advisor sent back an empty answer…" instead of an empty bubble | P3 | N | ✅ |
| TC-AI-05 | AI health check fails | Status badge says "Offline" | P2 | F | ✅ |
| TC-AI-06 | Empty and whitespace-only question | Send stays disabled until there is text | P3 | U | ✅ |

---

## Manual test cases

These depend on third-party accounts, paid services or a phone, so they are
run by hand before a release.

### TC-MAN-01 Sign in with Google — P1

**Preconditions:** `GOOGLE_CLIENT_ID` set; a Google account with no AgroMaster account.

| # | Step | Expected result |
|---|---|---|
| 1 | Open `/login` | "Sign in with Google" button is shown |
| 2 | Choose the Google account | Dashboard opens with the Google account's first name |
| 3 | Sign out and sign in with Google again | Same account; no second account created |
| 4 | Try email/password sign-in for the same email | "This account uses Google sign-in. Use the Google button, or reset your password to set one." Currently the page shows "Invalid email or password" instead: [BUG-006](bug-reports/BUG-006-google-account-password-sign-in.md) |

### TC-MAN-02 Sign in with WSO2 Identity Server — P2

**Preconditions:** WSO2 IS running, `WSO2_BASE_URL` and `WSO2_CLIENT_ID` set; a verified IS user.

| # | Step | Expected result |
|---|---|---|
| 1 | Open `/login`, choose "Sign in with WSO2" | Redirected to the IS login page |
| 2 | Sign in at IS | Back in AgroMaster on the dashboard |
| 3 | Repeat with an IS user whose email is not verified, matching an existing AgroMaster account | Not signed in to the existing account |

### TC-MAN-03 Crop doctor diagnosis — P2

**Preconditions:** a vision model configured; a crop; a photo of a diseased rice leaf.

| # | Step | Expected result |
|---|---|---|
| 1 | Open the crop, upload the photo in Crop Doctor | Diagnosis with likely problem, confidence, organic and chemical treatments |
| 2 | Upload a 6 MB photo | Refused with the 5 MB limit message |
| 3 | Upload a `.txt` renamed to `.jpg` | Refused: not an image |
| 4 | Reload the crop | The diagnosis and its thumbnail are in the history |

### TC-MAN-04 Weather alert on a planned task — P2

**Preconditions:** `OPENWEATHER_API_KEY` set; a crop whose field location has heavy rain forecast.

| # | Step | Expected result |
|---|---|---|
| 1 | Add a FERTILIZER reminder on the rainy day | Dashboard shows a weather alert for it |
| 2 | Choose "Move" on the alert | Reminder moves to the next safe time; the alert goes away |

### TC-MAN-05 Daily reminder digest email — P2

**Preconditions:** `REMINDER_CRON` set to run in the next minute; a reminder due tomorrow and one due the day after.

| # | Step | Expected result |
|---|---|---|
| 1 | Wait for the job | One email lists both tasks |
| 2 | Wait for the job again | No second email for the same reminders |
| 3 | Turn off reminder emails in Settings; add another reminder; run the job | No email |

### TC-MAN-06 Offline expense on Android — P1

**Preconditions:** Android app signed in; a crop.

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode; add an expense | Saved locally, marked as waiting |
| 2 | Turn airplane mode off | Expense is sent once; it appears on the web app |
| 3 | Force-close the app during the send, reopen it | Still exactly one copy of the expense |
