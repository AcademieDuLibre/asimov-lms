/// <reference types="mocha" />

import assert from 'node:assert';

import { EMAIL_NAMES, EMAIL_TEXTS, renderEmail } from './templates.js';

const RESET = 'd-036ba1b9cadc48798326bf4f176854a8';

describe('email templates', () => {
  it('writes a known email in the language asked, with its data', () => {
    const email = renderEmail({
      data: { token_url: 'https://example.org/reset/1?a=b&c=d' },
      language: 'fr',
      subject: 'Reset your password',
      template: RESET,
    });
    assert.ok(email);
    assert.equal(email.name, 'password-reset');
    assert.equal(email.subject, 'Choisissez un nouveau mot de passe');
    assert.match(email.text, /https:\/\/example\.org\/reset\/1\?a=b&c=d/);
    assert.match(
      email.html,
      /<a href="https:\/\/example\.org\/reset\/1\?a=b&amp;c=d">/,
    );
  });

  it('falls back to English for a language it does not hold', () => {
    const email = renderEmail({
      data: { token_url: 'https://example.org' },
      language: 'de',
      subject: 'x',
      template: RESET,
    });
    assert.ok(email);
    assert.equal(email.subject, 'Choose a new password');
  });

  it('writes nothing for an email whose text is not written yet', () => {
    const email = renderEmail({
      data: { eventName: 'Meetup' },
      language: 'en',
      subject: 'Your booking is confirmed',
      template: 'd-b0eb6c5239b34b5884b91654f4cd2ac2',
    });
    assert.equal(email, null);
  });

  it('reads a language with a region or in capitals', () => {
    for (const language of ['fr-FR', 'FR', 'fr_CA']) {
      const email = renderEmail({
        data: { token_url: 'https://example.org' },
        language,
        subject: 'x',
        template: RESET,
      });
      assert.equal(email?.subject, 'Choisissez un nouveau mot de passe');
    }
  });

  it('keeps the test marker of the caller’s subject', () => {
    const email = renderEmail({
      data: { token_url: 'https://example.org' },
      language: 'en',
      subject: '[TEST] - Reset your password',
      template: RESET,
    });
    assert.equal(email?.subject, '[TEST] - Choose a new password');
  });

  it('leaves the punctuation after a link out of it', () => {
    const email = renderEmail({
      data: {
        announcementText: [
          '(see https://example.org/page).',
          'Then: https://a.b/c?x=1&y=2!',
        ],
        courseName: 'BTC 101',
        dashboardLink: 'https://example.org/course',
        unsubscribeLink: 'https://example.org/stop',
      },
      language: 'en',
      subject: 'x',
      template: 'd-7510966cbc5e48cc9746cbbd93256d9a',
    });
    const link = 'https://example.org/page';
    assert.ok(email);
    assert.ok(email.html.includes(`(see <a href="${link}">${link}</a>).`));
    assert.ok(email.html.includes('https://a.b/c?x=1&amp;y=2</a>!'));
  });

  it('fills the subject, and writes a list as one line each', () => {
    const email = renderEmail({
      data: {
        announcementText: ['First line', 'Second line'],
        courseName: 'BTC 101',
        dashboardLink: 'https://example.org/course',
        unsubscribeLink: 'https://example.org/stop',
      },
      language: 'en',
      subject: 'x',
      template: 'd-7510966cbc5e48cc9746cbbd93256d9a',
    });
    assert.ok(email);
    assert.equal(email.subject, 'BTC 101: a message from the course team');
    assert.match(email.text, /First line\nSecond line/);
    assert.ok(email.html.includes('First line<br>Second line'));
  });

  it('names every template, and writes each text in en and fr', () => {
    const names = new Set(Object.values(EMAIL_NAMES));
    assert.equal(names.size, Object.keys(EMAIL_NAMES).length);
    for (const [name, texts] of Object.entries(EMAIL_TEXTS)) {
      assert.ok(names.has(name), name);
      assert.deepEqual(Object.keys(texts).sort(), ['en', 'fr'], name);
    }
  });

  it('writes the account deletion email with the platform and where to write', () => {
    const email = renderEmail({
      data: {
        contact: 'help@example.org',
        days: 7,
        platform: 'Example Academy',
        username: 'alice',
      },
      language: 'fr',
      subject: 'Your account has been deleted',
      template: 'account-deleted',
    });
    assert.ok(email);
    assert.equal(email.subject, 'Votre compte a été supprimé');
    assert.match(email.text, /Votre compte Example Academy a été supprimé/);
    assert.match(email.text, /d’ici 7 jours/);
    assert.match(email.text, /help@example\.org/);
    assert.match(email.text, /Merci d’avoir pris part à Example Academy\./);
  });
});
