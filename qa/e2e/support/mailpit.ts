import { expect, type APIRequestContext } from '@playwright/test';
import { env } from './env';

type MailpitSummary = { ID: string; Subject: string; Created: string };

/**
 * Reads the emails the backend sends from Mailpit, so tests can complete
 * flows that need an emailed code: registration and password reset.
 */
export class Mailpit {
  constructor(private readonly request: APIRequestContext) {}

  /** Every message sent to the address, newest first. */
  async messagesTo(email: string): Promise<MailpitSummary[]> {
    const res = await this.request.get(`${env.mailpitUrl}/api/v1/search`, {
      params: { query: `to:"${email}"` },
    });
    expect(res.ok(), 'Mailpit search should succeed').toBeTruthy();
    const body = await res.json();
    return body.messages as MailpitSummary[];
  }

  /**
   * Waits for an email whose subject contains `subject` and returns the
   * 6-digit code in its body. Email is sent synchronously by the backend, but
   * polling keeps the test honest if delivery ever becomes asynchronous.
   * `after` skips messages that were already there, for "resend" flows.
   */
  async waitForCode(email: string, subject: string, after = 0): Promise<string> {
    let id: string | undefined;
    await expect
      .poll(
        async () => {
          const matching = (await this.messagesTo(email)).filter((m) => m.Subject.includes(subject));
          id = matching.length > after ? matching[0].ID : undefined;
          return id;
        },
        { message: `email "${subject}" to ${email}`, timeout: 15_000 },
      )
      .toBeTruthy();

    const res = await this.request.get(`${env.mailpitUrl}/api/v1/message/${id}`);
    const { Text } = await res.json();
    const code = /\b(\d{6})\b/.exec(Text)?.[1];
    expect(code, 'the email should contain a 6-digit code').toBeTruthy();
    return code!;
  }

  async verificationCode(email: string, after = 0) {
    return this.waitForCode(email, 'verification code', after);
  }

  async passwordResetCode(email: string, after = 0) {
    return this.waitForCode(email, 'Reset your AgroMaster password', after);
  }
}
