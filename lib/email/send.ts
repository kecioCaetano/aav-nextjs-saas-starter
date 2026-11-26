import 'server-only';

import nodemailer from 'nodemailer';
import { Resend } from 'resend';

const FROM = 'signin@contact.prollersolution.online';

export async function sendEmail(message: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  const transport = process.env.EMAIL_TRANSPORT ?? 'resend';

  if (transport === 'mailpit') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Mailpit transport is not available in production');
    }

    const portText = process.env.MAILPIT_SMTP_PORT ?? '1025';
    const port = Number(portText);
    if (!/^\d+$/.test(portText) || port < 1 || port > 65535) {
      throw new Error('MAILPIT_SMTP_PORT must be a valid TCP port');
    }

    await nodemailer.createTransport({
      host: '127.0.0.1',
      port,
      secure: false,
      ignoreTLS: true
    }).sendMail({ from: FROM, ...message });
    return;
  }

  if (transport !== 'resend') {
    throw new Error('Unsupported email transport');
  }
  if (!process.env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY is not configured');
  }

  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: FROM,
    ...message
  });
  if (error) {
    throw new Error(`Email delivery failed: ${error.name}`);
  }
}
