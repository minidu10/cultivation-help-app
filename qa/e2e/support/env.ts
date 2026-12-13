/**
 * Where the system under test lives. Defaults match a local run:
 * `docker compose up` for the backend and Mailpit, and the web app served
 * by Playwright itself on port 4173.
 */
const externalBaseUrl = process.env.E2E_BASE_URL;

export const env = {
  /** The web app. */
  baseUrl: externalBaseUrl ?? 'http://localhost:4173',
  /** True when the app is already running and Playwright should not start it. */
  externalApp: !!externalBaseUrl,
  /** The backend API, used to create test data without clicking through the UI. */
  apiUrl: process.env.E2E_API_URL ?? 'http://localhost:8080/api',
  /** Mailpit catches the verification emails the backend sends. */
  mailpitUrl: process.env.E2E_MAILPIT_URL ?? 'http://localhost:8025',
};
