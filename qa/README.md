# AgroMaster QA

System-level testing for the AgroMaster web app: a test plan, test cases, bug
reports, and an automated end-to-end suite in Playwright that runs in CI on
every pull request.

| | |
|---|---|
| **Test plan** | [docs/test-plan.md](docs/test-plan.md): scope, approach, risks, environment, entry and exit criteria |
| **Test cases** | [docs/test-cases.md](docs/test-cases.md): 60 automated and 6 manual |
| **Bug reports** | [docs/bug-reports/](docs/bug-reports/README.md): 6 found, with steps, evidence and a suggested fix |
| **Automated suite** | [e2e/](e2e): Playwright + TypeScript, Page Object Model, 79 runs in about a minute |

## What the suite covers

| Area | Spec | Cases |
|---|---|---|
| Registration with emailed codes, password rules | `tests/auth/register.spec.ts` | TC-AUTH-01…07 |
| Sign in, sessions, token refresh, protected pages | `tests/auth/login.spec.ts`, `session.spec.ts` | TC-AUTH-08…14 |
| Password reset | `tests/auth/forgot-password.spec.ts` | TC-AUTH-15…17 |
| Crops, status, reminders | `tests/crops/crops.spec.ts` | TC-CROP-01…10 |
| Expenses and harvests | `tests/records/*.spec.ts` | TC-EXP-01…08, TC-HAR-01…04 |
| Dashboard profit and loss | `tests/dashboard/profit.spec.ts` | TC-DASH-01…05 |
| Access control, tokens, script injection | `tests/security/access-control.spec.ts` | TC-SEC-01…05 |
| WCAG 2.1 AA (axe-core), keyboard use | `tests/a11y/accessibility.spec.ts` | TC-A11Y-01…05 |
| AI advisor, with the AI stubbed | `tests/ai/ai-advisor.spec.ts` | TC-AI-01…06 |

## How the suite is built

```
e2e/
├── playwright.config.ts   # projects (desktop + Pixel 7), reporters, web server
├── pages/                 # one Page Object per screen
├── support/
│   ├── fixtures.ts        # test fixtures: fresh user per test, signed-in browser, page objects
│   ├── api-client.ts      # sets up data through the API
│   ├── mailpit.ts         # reads verification codes from the test mailbox
│   ├── test-data.ts       # builders for users, crops, expenses, harvests
│   └── env.ts             # URLs, overridable by environment variables
└── tests/                 # specs, grouped by feature
```

- **Every test is independent.** It registers its own account through the
  API, including the emailed code, and the fixture deletes the account when
  the test ends. Tests run in parallel and in any order.
- **Arrange through the API, act through the UI.** A dashboard test creates
  its crops and expenses with API calls and only clicks through the
  dashboard. One test, TC-DASH-01, does the whole journey through the UI.
- **Locators a person would use:** role, label and visible text. Where a
  field cannot be found by its label, that is an accessibility bug and is
  written up (BUG-003).
- **Known bugs stay in the suite** as `test.fail()` tests that name the bug.
  When the bug is fixed the test reports "unexpectedly passed", so the fix
  cannot go unnoticed.
- **Evidence on failure:** screenshot, video, and on retry a full trace.
  Reports are HTML and JUnit XML.

## Running the tests

You need Docker, Node 22 or later, and the repository's `.env` (copy it from
`.env.example`).

**1. Start the backend, Postgres and Mailpit.** In `.env`, set a
`JWT_SECRET`, keep `COMPOSE_PROFILES=local`, and turn off rate limiting:
every test signs up from your IP, more often than the per-IP limit allows.

```bash
RATE_LIMIT_ENABLED=false
```

```bash
docker compose up -d --build
```

**2. Install the web app and the test suite.** The suite builds the web app
and serves it on port 4173 by itself.

```bash
cd frontend-web && npm ci && cd ..
```

```bash
cd qa/e2e && npm ci && npx playwright install chromium
```

**3. Run.**

| Command (in `qa/e2e`) | What it does |
|---|---|
| `npm test` | Everything, desktop and phone |
| `npm run test:smoke` | Only the `@smoke` tests: the critical paths, about 15 seconds |
| `npx playwright test tests/records` | One folder |
| `npx playwright test -g TC-DASH-01` | One test case |
| `npm run test:ui` | Playwright's UI mode, to watch and debug |
| `npm run report` | Open the last HTML report |
| `npx playwright test --repeat-each=3` | Flakiness check |

To test an environment that is already running, such as staging, point the
suite at it. Playwright then does not start the web app itself.

```bash
E2E_BASE_URL=https://staging.example.com E2E_API_URL=https://staging.example.com/api E2E_MAILPIT_URL=http://mailpit.staging:8025 npm test
```

## In CI

The `E2E tests` job in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
starts Postgres and Mailpit as service containers, builds and starts the
backend, and runs the whole suite. The HTML report, screenshots, videos and
traces are uploaded as the `e2e-report` artifact. Open the run on GitHub,
download it, and open `playwright-report/index.html`.

## Tags

| Tag | Meaning |
|---|---|
| `@smoke` | Critical paths: run first, must always pass |
| `@mobile` | Also runs on the Pixel 7 profile |
| `@mobile-only` | Runs only on the Pixel 7 profile (phone layout checks) |
