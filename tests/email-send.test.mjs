import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  sendMail: vi.fn(),
  createTransport: vi.fn()
}));

vi.mock('server-only', () => ({}));
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: mocks.send };
  }
}));
vi.mock('nodemailer', () => ({
  default: { createTransport: mocks.createTransport }
}));

import { sendEmail } from '../lib/email/send';

const message = { to: 'recipient@example.test', subject: 'Subject', text: 'Message' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('EMAIL_TRANSPORT', 'resend');
  vi.stubEnv('RESEND_API_KEY', 'test-key');
  mocks.send.mockResolvedValue({ error: null });
  mocks.sendMail.mockResolvedValue({});
  mocks.createTransport.mockReturnValue({ sendMail: mocks.sendMail });
});

afterEach(() => vi.unstubAllEnvs());

describe('email delivery', () => {
  it('sends through Resend and surfaces provider errors', async () => {
    await sendEmail(message);
    expect(mocks.send).toHaveBeenCalledWith({
      from: 'signin@contact.prollersolution.online',
      ...message
    });
    mocks.send.mockResolvedValue({ error: { name: 'validation_error' } });
    await expect(sendEmail(message)).rejects.toThrow('Email delivery failed: validation_error');
  });

  it('sends to local Mailpit only when explicitly selected outside production', async () => {
    vi.stubEnv('EMAIL_TRANSPORT', 'mailpit');
    await sendEmail(message);
    expect(mocks.createTransport).toHaveBeenCalledWith({
      host: '127.0.0.1', port: 1025, secure: false, ignoreTLS: true
    });
    expect(mocks.sendMail).toHaveBeenCalledWith({
      from: 'signin@contact.prollersolution.online',
      ...message
    });
    vi.stubEnv('NODE_ENV', 'production');
    await expect(sendEmail(message)).rejects.toThrow('not available in production');
  });

  it('rejects invalid configuration and propagates SMTP failures', async () => {
    vi.stubEnv('EMAIL_TRANSPORT', 'invalid');
    await expect(sendEmail(message)).rejects.toThrow('Unsupported email transport');
    vi.stubEnv('EMAIL_TRANSPORT', 'resend');
    vi.stubEnv('RESEND_API_KEY', '');
    await expect(sendEmail(message)).rejects.toThrow('RESEND_API_KEY is not configured');
    vi.stubEnv('EMAIL_TRANSPORT', 'mailpit');
    mocks.sendMail.mockRejectedValue(new Error('SMTP unavailable'));
    await expect(sendEmail(message)).rejects.toThrow('SMTP unavailable');
  });

  it('uses a configured local SMTP port and rejects an invalid port', async () => {
    vi.stubEnv('EMAIL_TRANSPORT', 'mailpit');
    vi.stubEnv('MAILPIT_SMTP_PORT', '31125');
    await sendEmail(message);
    expect(mocks.createTransport).toHaveBeenCalledWith(expect.objectContaining({ port: 31125 }));
    vi.stubEnv('MAILPIT_SMTP_PORT', '70000');
    await expect(sendEmail(message)).rejects.toThrow('valid TCP port');
  });
});
