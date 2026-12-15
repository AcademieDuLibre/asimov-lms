/// <reference types="mocha" />

import assert from 'node:assert';

import type { EmailConfig, SendGridConfig } from '@blms/types';
import { createTransport } from 'nodemailer';

import type { Dependencies } from '../../../dependencies.js';
import { createSendEmail, smtpConnectionUrl, smtpMessage } from './email.js';

const RESET = 'd-036ba1b9cadc48798326bf4f176854a8';
const BOOKING = 'd-b0eb6c5239b34b5884b91654f4cd2ac2';

const smtp: EmailConfig = {
  from: 'no-reply@example.org',
  fromName: null,
  language: 'en',
  replyTo: null,
  smtpUrl: 'smtp://user:password@smtp.example.org:587',
  transport: 'smtp',
};

const sendEmail = (
  email: Partial<EmailConfig>,
  sendgrid: Partial<SendGridConfig> = {},
) =>
  createSendEmail({
    config: {
      email: { ...smtp, ...email },
      sendgrid: { email: null, enable: false, key: null, ...sendgrid },
    },
  } as unknown as Pick<Dependencies, 'config'>);

const reset = {
  data: { token_url: 'https://example.org/reset/1' },
  email: 'alice@example.org',
  subject: 'Reset your password',
  template: RESET,
};

describe('email transport', () => {
  const realFetch = globalThis.fetch;
  let fetched = 0;
  beforeEach(() => {
    fetched = 0;
    globalThis.fetch = (async () => {
      fetched += 1;
      return new Response();
    }) as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('requires STARTTLS on smtp://, unless the URL says otherwise', () => {
    assert.equal(
      smtpConnectionUrl('smtp://user:password@smtp.example.org:587'),
      'smtp://user:password@smtp.example.org:587?requireTLS=true',
    );
    assert.equal(
      smtpConnectionUrl('smtp://relay:25?requireTLS=false'),
      'smtp://relay:25?requireTLS=false',
    );
    assert.equal(
      smtpConnectionUrl('smtps://user:password@smtp.example.org:465'),
      'smtps://user:password@smtp.example.org:465',
    );
  });

  it('hands nodemailer a STARTTLS it enforces, and the opt-out', () => {
    const options = (url: string) =>
      (createTransport(smtpConnectionUrl(url)) as unknown as {
        options: { requireTLS?: boolean };
      }).options;
    assert.strictEqual(
      options('smtp://user:password@smtp.example.org:587').requireTLS,
      true,
    );
    assert.strictEqual(
      options('smtp://relay:25?requireTLS=false').requireTLS,
      false,
    );
  });

  it('sends from the address, with its name when there is one', () => {
    assert.equal(smtpMessage(smtp, reset)?.from, 'no-reply@example.org');
    const named = smtpMessage({ ...smtp, fromName: 'Example Academy' }, reset);
    assert.deepEqual(named?.from, {
      address: 'no-reply@example.org',
      name: 'Example Academy',
    });
    assert.equal(named?.to, 'alice@example.org');
    assert.equal(named?.subject, 'Choose a new password');
  });

  it('does not send an email whose text is not written yet', async () => {
    assert.equal(smtpMessage(smtp, { ...reset, template: BOOKING }), null);
    const result = await sendEmail({})({ ...reset, template: BOOKING });
    assert.equal(result, undefined);
  });

  it('refuses SMTP without its server or its sender', async () => {
    await assert.rejects(sendEmail({ smtpUrl: null })(reset), /SMTP_URL/);
    await assert.rejects(sendEmail({ from: null })(reset), /EMAIL_FROM/);
  });

  it('sends nothing with none, or with SendGrid off', async () => {
    await sendEmail({ transport: 'none' }, { enable: true })(reset);
    await sendEmail({ transport: 'sendgrid' })(reset);
    assert.equal(fetched, 0);
  });

  it('calls SendGrid when it is the transport and it is on', async () => {
    const sendgrid = { email: 'no-reply@example.org', enable: true, key: 'k' };
    await sendEmail({ transport: 'sendgrid' }, sendgrid)(reset);
    assert.equal(fetched, 1);
  });
});
