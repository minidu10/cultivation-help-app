# AgroMaster — Test Plan

| | |
|---|---|
| **Product** | AgroMaster web app (React) with its Spring Boot API |
| **Version under test** | `main` at commit `21bc9f2` |
| **Document version** | 1.0, 13 December 2026 |
| **Related documents** | [Test cases](test-cases.md) · [Bug reports](bug-reports/README.md) · [Software Requirements Specification](../../docs/AgroMaster-SRS.pdf) |

---

## 1. Purpose

This plan describes how the AgroMaster web app is tested at system level:
what is tested, how, in which environment, and when testing is complete.
The developers' own unit and integration tests (JUnit, Vitest, pytest,
`flutter test`) already check individual parts. This plan adds what those
tests cannot show: that the parts work together in a real browser,
the way a farmer uses them.

## 2. System under test

AgroMaster helps small-scale Sri Lankan farmers track crops from planting to
harvest, record costs and sales, and see whether each crop made a profit. The
web app talks to a Spring Boot API, which uses PostgreSQL, sends email over
SMTP, and calls an AI service and OpenWeather.

```
Browser (React SPA) ──► Spring Boot API ──► PostgreSQL
                              │
                              ├──► SMTP (Mailpit in test)
                              ├──► AI service (stubbed in test)
                              └──► OpenWeather (not configured in test)
```

## 3. Scope

### In scope

| Area | What is checked |
|---|---|
| Registration | Emailed 6-digit code, wrong and expired codes, attempt limit, password rules, duplicate emails |
| Sign in and sessions | Email/password sign-in, refused sign-ins, sign-out, token refresh, protected routes |
| Password reset | Emailed reset code, single use, no account enumeration |
| Crops | Create, list, filter by status, change status, delete, validation |
| Reminders | Add, required fields, mark done |
| Expenses | Add, edit, delete, totals, category breakdown, per-crop separation, amount validation |
| Harvests | Add, revenue calculation, totals across harvests and units, date validation |
| Dashboard | Revenue, expenses, net profit and per-crop result, desktop and phone layouts |
| AI advisor | Asking a question, context sent with it, error and outage handling |
| Security | One farmer cannot reach another's data, unauthenticated and tampered requests, script injection |
| Accessibility | WCAG 2.1 AA scan with axe-core, keyboard-only use |

### Out of scope

| Area | Why |
|---|---|
| Android app | Has its own `flutter test` suite. Device testing would need an emulator farm, a separate plan |
| Google and WSO2 sign-in | Need real third-party accounts. Token checking is covered by backend tests; the flows are in the manual test cases |
| Crop doctor photo diagnosis | Needs a paid vision model. Upload handling is covered by backend tests; the flow is in the manual test cases |
| Weather and weather alerts | Need an OpenWeather key. Alert rules have backend unit tests |
| Reminder digest emails | Sent by a 07:00 scheduled job; covered by the backend's `ReminderDigestIntegrationTest` |
| Load and performance | Planned as a separate k6 suite |
| Rate limiting | Turned off in the test environment so parallel tests do not trip it; covered by `RateLimitIntegrationTest` |

## 4. Approach

### Test levels

| Level | Owner | Tool | Where |
|---|---|---|---|
| Unit | Developers | JUnit 5, Vitest, pytest, flutter test | Each service's own folder |
| Integration | Developers | Spring Boot Test with Testcontainers | `backend/src/test` |
| **System (end-to-end)** | **QA** | **Playwright, TypeScript** | **`qa/e2e`** |
| **Accessibility** | **QA** | **axe-core in Playwright** | **`qa/e2e/tests/a11y`** |

### Test design techniques

| Technique | Where it was used |
|---|---|
| Equivalence partitioning | Valid and invalid sign-ins (wrong password, unknown email, wrong case) |
| Boundary value analysis | Expense amount 0 and 0.005; harvest date before and after planting; 5th and 6th code attempt |
| Decision table | Dashboard result: revenue above, equal to and below costs → Profit, (Break even), Loss |
| State transition | Crop status Planted → Ready to harvest; reminder Upcoming → Completed; session Active → Expired → Renewed / Ended |
| Error guessing | Script in a crop name, tampered token, reusing a reset code, empty AI answer |
| Risk-based prioritisation | High-risk areas (money figures, other farmers' data, sign-in) have the most cases and run in the smoke set |

### Automation design

- **Page Object Model.** Each screen is a class in `qa/e2e/pages`. Tests
  describe what the farmer does; the page objects know how the screen is built.
- **User-facing locators.** Elements are found by role, label and text, the
  way a person or a screen reader finds them. A test that cannot find a field
  by its label has found an accessibility bug (BUG-003).
- **Independent tests.** Every test registers its own new account through the
  API and deletes it afterwards. No test depends on another, so the suite runs
  in parallel and in any order.
- **Arrange through the API, act through the UI.** Data a test only needs
  (a crop, some expenses) is created through the API. Only the behaviour
  under test is clicked through. One journey, TC-DASH-01, does everything
  through the UI end to end.
- **Real email.** Registration and reset codes are read from Mailpit, so the
  email step is tested too, not skipped.
- **Stubbed AI.** The AI endpoints are replaced with fixed answers using
  `page.route`, so AI tests are deterministic and cost nothing.
- **Known bugs stay in the suite.** A test for an open bug is marked
  `test.fail()` with the bug ID. The suite stays green, and when the bug is
  fixed the test reports "unexpectedly passed" and must be switched back to
  a normal test.

## 5. Risks and priorities

| # | Risk | Impact | Likelihood | Priority | Covered by |
|---|---|---|---|---|---|
| R1 | Profit figures are wrong, so a farmer makes a bad decision about a crop | High | Medium | **P1** | TC-DASH-01…04, TC-EXP-03, TC-HAR-01…03 |
| R2 | A farmer sees or changes another farmer's records | High | Low | **P1** | TC-SEC-01…02 |
| R3 | Farmers cannot sign up or sign in | High | Low | **P1** | TC-AUTH-01, 08, 12, 15 |
| R4 | Invalid data is saved and distorts the figures | Medium | Medium | **P2** | TC-CROP-05, TC-EXP-07…08, TC-HAR-04 |
| R5 | Sessions end unexpectedly or never end | Medium | Medium | **P2** | TC-AUTH-11…14 |
| R6 | The AI advisor fails silently | Medium | Medium | **P2** | TC-AI-01…05 |
| R7 | Farmers using screen readers or keyboards are locked out | Medium | Medium | **P2** | TC-A11Y-01…05 |
| R8 | The app is unusable on a phone | Medium | Low | **P3** | Tests tagged `@mobile` run on a Pixel 7 profile |

## 6. Test environment

| Item | Setting |
|---|---|
| Web app | Production build served by `vite preview` on port 4173 |
| API | Spring Boot backend on port 8080, `RATE_LIMIT_ENABLED=false` |
| Database | PostgreSQL 16 in Docker, migrated by Flyway |
| Email | Mailpit on ports 1025 (SMTP) and 8025 (API) |
| AI service | Not running; stubbed in the browser by the tests |
| Browsers | Chromium desktop (1280×720); Chromium on a Pixel 7 profile for `@mobile` tests |
| Locale | `en-GB`, time zone `Asia/Colombo`, the same as the farmers' |
| CI | GitHub Actions job `E2E tests`, on every pull request and push to `main` |

How to start the environment and run the suite is in [`qa/README.md`](../README.md).

## 7. Entry and exit criteria

**Entry:** the build passes the developers' unit and integration tests; the
API answers `GET /api/health`; Mailpit is reachable.

**Exit (for a release):**

- Every P1 test case passes.
- No open Critical or High bug.
- Every open Medium or Low bug has a bug report, and a `test.fail()` test
  where it can be automated.
- The suite passes three times in a row (`--repeat-each=3`) with no flaky tests.

## 8. Defect management

Bugs are written up in [`bug-reports/`](bug-reports/README.md) using the
template there.

| Severity | Meaning |
|---|---|
| Critical | Data loss, security breach, or the app cannot be used |
| High | A main feature does not work and there is no workaround |
| Medium | A feature works wrongly or some users cannot use it, and there is a workaround |
| Low | Cosmetic, wording, or a small deviation from a standard |

Priority (P1–P3) is the order in which bugs should be fixed. It is set from
severity and from how many farmers are affected.

## 9. Deliverables

| Deliverable | Location |
|---|---|
| Test plan | `qa/docs/test-plan.md` (this document) |
| Test cases | `qa/docs/test-cases.md` |
| Bug reports | `qa/docs/bug-reports/` |
| Automated suite | `qa/e2e/` |
| Test run reports | Playwright HTML report and JUnit XML, published by CI as the `e2e-report` artifact |

## 10. Results of this cycle

Run on 13 December 2026 against commit `21bc9f2`.

| Measure | Result |
|---|---|
| Test cases | 60 automated, 6 manual |
| Automated runs (cases × data × devices) | 79 |
| Passed | 73 |
| Known bugs, failing as expected | 6 tests across 5 bugs |
| Flaky tests | 0 in 3 repeated runs of the whole suite (237 runs, 4 parallel workers) |
| Bugs found | 6: 0 Critical, 0 High, 3 Medium, 3 Low. Five from the automated suite, one (BUG-006) from a manual case |

### Open questions for the product owner

1. **Future-dated expenses.** The API accepts an expense dated 2099. Is
   recording planned costs ahead of time intended? If not, it needs a limit.
2. **"Session expired" for visitors.** A request that was never signed in gets
   401 "Your session has expired. Please sign in again." That reads oddly to
   someone who never signed in.
3. **Rate limits in shared test environments.** Should a staging environment
   keep rate limiting on? If so, the suite needs its own allow-listed IP.
