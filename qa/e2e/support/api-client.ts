import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { env } from './env';
import { Mailpit } from './mailpit';
import type { NewCrop, NewExpense, NewHarvest, NewUser } from './test-data';

export type Session = {
  token: string;
  refreshToken: string;
  fullName: string;
  email: string;
  city?: string;
  themePreference?: string;
  desktopMode?: boolean;
};

/**
 * Talks to the backend directly. Tests use it to arrange data quickly
 * (a user, a crop, some expenses) so that each UI test only clicks through
 * the part it is actually testing.
 */
export class ApiClient {
  private readonly mailpit: Mailpit;

  constructor(private readonly request: APIRequestContext, private token?: string) {
    this.mailpit = new Mailpit(request);
  }

  /** Same API, signed in as someone else. */
  as(session: Session) {
    return new ApiClient(this.request, session.token);
  }

  private headers(): Record<string, string> {
    return this.token ? { Authorization: `Bearer ${this.token}` } : {};
  }

  async get(path: string) {
    return this.request.get(`${env.apiUrl}${path}`, { headers: this.headers() });
  }

  async post(path: string, data?: unknown) {
    return this.request.post(`${env.apiUrl}${path}`, { headers: this.headers(), data });
  }

  async put(path: string, data?: unknown) {
    return this.request.put(`${env.apiUrl}${path}`, { headers: this.headers(), data });
  }

  async delete(path: string, data?: unknown) {
    return this.request.delete(`${env.apiUrl}${path}`, { headers: this.headers(), data });
  }

  /** Runs the whole registration flow, reading the emailed code from Mailpit. */
  async registerUser(user: NewUser): Promise<Session> {
    await ok(this.post('/auth/send-code', { email: user.email }));
    const code = await this.mailpit.verificationCode(user.email);
    await ok(this.post('/auth/verify-code', { email: user.email, code }));
    const session = await json<Session>(this.post('/auth/register', user));
    this.token = session.token;
    return session;
  }

  async login(email: string, password: string): Promise<Session> {
    const session = await json<Session>(this.post('/auth/login', { email, password }));
    this.token = session.token;
    return session;
  }

  async createCrop(crop: NewCrop): Promise<{ id: number } & NewCrop> {
    return json(this.post('/crops', crop));
  }

  async addExpense(cropId: number, expense: NewExpense): Promise<{ id: number }> {
    return json(this.post(`/crops/${cropId}/expenses`, expense));
  }

  async addHarvest(cropId: number, harvest: NewHarvest): Promise<{ id: number }> {
    return json(this.post(`/crops/${cropId}/harvests`, harvest));
  }

  async deleteAccount(password: string) {
    const res = await this.delete('/users/me', { password });
    expect([204, 401], `delete account returned ${res.status()}`).toContain(res.status());
  }
}

async function ok(pending: Promise<APIResponse>) {
  const res = await pending;
  if (!res.ok()) {
    throw new Error(`${res.url()} returned ${res.status()}: ${await res.text()}`);
  }
  return res;
}

async function json<T>(pending: Promise<APIResponse>): Promise<T> {
  return (await ok(pending)).json() as Promise<T>;
}
