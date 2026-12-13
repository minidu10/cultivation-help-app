import { test as base, expect, type Page } from '@playwright/test';
import { ApiClient, type Session } from './api-client';
import { Mailpit } from './mailpit';
import { buildUser, type NewUser } from './test-data';
import { env } from './env';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { DashboardPage } from '../pages/DashboardPage';
import { CropsPage } from '../pages/CropsPage';
import { CropDetailPage } from '../pages/CropDetailPage';
import { ExpensesPage } from '../pages/ExpensesPage';
import { HarvestsPage } from '../pages/HarvestsPage';

/** A registered account plus an API client already signed in as it. */
export type TestUser = NewUser & { session: Session; api: ApiClient };

/** Accounts made during a test, deleted when it ends. */
export type AccountTracker = {
  /** Track an account the test created through the UI. */
  track: (account: { email: string; password: string }) => void;
};

type Fixtures = {
  api: ApiClient;
  mailpit: Mailpit;
  accounts: AccountTracker;
  /** Registers a new account through the API. Every account is deleted after the test. */
  createUser: (overrides?: Partial<NewUser>) => Promise<TestUser>;
  /** A fresh account for this test. */
  user: TestUser;
  /** Signs the browser in as `user` without going through the login form. */
  signedIn: TestUser;

  loginPage: LoginPage;
  registerPage: RegisterPage;
  forgotPasswordPage: ForgotPasswordPage;
  dashboardPage: DashboardPage;
  cropsPage: CropsPage;
  cropDetailPage: CropDetailPage;
  expensesPage: ExpensesPage;
  harvestsPage: HarvestsPage;
};

export const test = base.extend<Fixtures>({
  api: async ({ request }, use) => {
    await use(new ApiClient(request));
  },

  mailpit: async ({ request }, use) => {
    await use(new Mailpit(request));
  },

  accounts: async ({ request }, use) => {
    const created: { email: string; password: string }[] = [];

    await use({ track: (account) => created.push(account) });

    // Teardown: delete every account the test made, so a shared environment
    // does not fill up with test users. The object is read now, not when it
    // was tracked, so a test that changed the password updates it first.
    for (const account of created) {
      try {
        const api = new ApiClient(request);
        await api.login(account.email, account.password);
        await api.deleteAccount(account.password);
      } catch (err) {
        console.warn(`Could not clean up ${account.email}: ${(err as Error).message}`);
      }
    }
  },

  createUser: async ({ request, accounts }, use) => {
    await use(async (overrides = {}) => {
      const user = buildUser(overrides);
      const api = new ApiClient(request);
      const session = await api.registerUser(user);
      const testUser = { ...user, session, api };
      accounts.track(testUser);
      return testUser;
    });
  },

  user: async ({ createUser }, use) => {
    await use(await createUser());
  },

  signedIn: async ({ page, user }, use) => {
    await signInBrowser(page, user.session);
    await use(user);
  },

  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  registerPage: async ({ page }, use) => use(new RegisterPage(page)),
  forgotPasswordPage: async ({ page }, use) => use(new ForgotPasswordPage(page)),
  dashboardPage: async ({ page }, use) => use(new DashboardPage(page)),
  cropsPage: async ({ page }, use) => use(new CropsPage(page)),
  cropDetailPage: async ({ page }, use) => use(new CropDetailPage(page)),
  expensesPage: async ({ page }, use) => use(new ExpensesPage(page)),
  harvestsPage: async ({ page }, use) => use(new HarvestsPage(page)),
});

/**
 * Puts a session where the web app keeps it (localStorage), before the app's
 * own scripts run. Logging in through the form is tested once, in
 * login.spec.ts; every other test starts signed in, which is faster and keeps
 * a login bug from failing the whole suite.
 *
 * The seed runs once per tab, so a test that signs out and reloads stays
 * signed out.
 */
export async function signInBrowser(page: Page, session: Session) {
  const user = {
    fullName: session.fullName,
    email: session.email,
    city: session.city,
    themePreference: session.themePreference,
    desktopMode: session.desktopMode,
  };
  await page.addInitScript(
    ({ origin, token, refreshToken, user }) => {
      if (window.location.origin !== origin) return;
      if (sessionStorage.getItem('e2e-session-seeded')) return;
      localStorage.setItem('token', token);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('user', JSON.stringify(user));
      sessionStorage.setItem('e2e-session-seeded', '1');
    },
    { origin: new URL(env.baseUrl).origin, token: session.token, refreshToken: session.refreshToken, user },
  );
}

export { expect };
