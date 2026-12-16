import type { EmailConfig } from '@blms/types';
// SMTP, and the emails' templates kept in the repository
import { createTransport, type Transporter } from 'nodemailer';

import type { Dependencies } from '#src/dependencies.js';

import { emailName, renderEmail } from '../../email/templates.js';

interface SendEmailOptions<TData extends object> {
  email: string;
  subject: string;
  template: string;
  data: TData;
}

/**
 * The SMTP URL nodemailer connects with. `smtp://` must upgrade with STARTTLS
 * (`requireTLS`), so a server that does not offer it, or someone on the way
 * who strips it, never gets the password in clear; `?requireTLS=false` in
 * `SMTP_URL` lifts it, for a relay without TLS.
 */
export const smtpConnectionUrl = (smtpUrl: string) => {
  const url = new URL(smtpUrl);
  if (url.protocol === 'smtp:' && !url.searchParams.has('requireTLS')) {
    url.searchParams.set('requireTLS', 'true');
  }
  return url.href;
};

/**
 * The message an email is over SMTP, or `null` when its text is not written
 * yet: it is not sent, rather than reach someone half-made.
 */
export const smtpMessage = (
  emailConfig: EmailConfig,
  { email, subject, template, data }: SendEmailOptions<object>,
) => {
  if (!emailConfig.from) {
    throw new Error('Missing EMAIL_FROM');
  }
  const rendered = renderEmail({
    data,
    language: emailConfig.language,
    subject,
    template,
  });
  if (!rendered) {
    return null;
  }
  return {
    from: emailConfig.fromName
      ? { address: emailConfig.from, name: emailConfig.fromName }
      : emailConfig.from,
    headers: { 'X-Email-Name': rendered.name },
    html: rendered.html,
    replyTo: emailConfig.replyTo ?? undefined,
    subject: rendered.subject,
    text: rendered.text,
    to: email,
  };
};

// One SMTP transport, made on the first email: the configuration is fixed.
// Each email opens its own connection.
let transporter: Transporter | undefined;

export const createSendEmail = ({ config }: Pick<Dependencies, 'config'>) => {
  return async ({ email, subject, ...options }: SendEmailOptions<object>) => {
    // The instance's transport (`EMAIL_TRANSPORT`): SendGrid as
    // upstream does, any SMTP server, or none
    const { transport } = config.email;

    if (transport === 'smtp') {
      if (!config.email.smtpUrl) {
        throw new Error('Missing SMTP_URL');
      }
      const message = smtpMessage(config.email, {
        email,
        subject,
        ...options,
      });
      if (!message) {
        const name = emailName(options.template);
        console.warn(`Email « ${name} » not sent: its text is not written`);
        return;
      }
      transporter ??= createTransport(smtpConnectionUrl(config.email.smtpUrl));
      return transporter.sendMail(message);
    }

    if (transport === 'none' || !config.sendgrid.enable) {
      console.log('Email sending disabled');
      console.debug('Email:', { email, options, subject });
      return;
    }

    if (!config.sendgrid.key) {
      throw new Error('Missing SendGrid key');
    }

    if (!config.sendgrid.email) {
      throw new Error('Missing SendGrid email');
    }

    return fetch('https://api.sendgrid.com/v3/mail/send', {
      body: JSON.stringify({
        from: {
          email: config.sendgrid.email,
          name: 'Plan B Academy',
        },
        personalizations: [
          {
            dynamic_template_data: options.data,
            to: [{ email }],
          },
        ],
        subject,
        template_id: options.template,
      }),
      headers: {
        Authorization: `Bearer ${config.sendgrid.key}`,
        'Content-Type': 'application/json',
      },
      method: 'POST',
    });
  };
};
