/// <reference types="mocha" />

import assert from 'node:assert';
import {
  NOTIFICATIONS_HREF,
  notificationsPageTabs,
  notificationsTab,
} from './account-notifications.ts';

const t = (key: string) => key;
const on = { accountNotifications: true };
const off = { accountNotifications: false };

describe('account notifications: the tab', () => {
  it('is nothing when the option is off', () => {
    assert.deepStrictEqual(notificationsTab(t, off), []);
    assert.deepStrictEqual(
      notificationsPageTabs(t, { teacher: true, emailToCheck: true }, off),
      [],
    );
  });

  it('leads to the notifications page', () => {
    assert.deepStrictEqual(notificationsTab(t, on), [
      {
        id: 'notifications',
        label: 'notifications.notifications',
        href: NOTIFICATIONS_HREF,
      },
    ]);
  });
});

describe('account notifications: the page’s tabs', () => {
  it('are the account’s, then its own', () => {
    const tabs = notificationsPageTabs(
      t,
      { teacher: false, emailToCheck: false },
      on,
    );
    assert.deepStrictEqual(
      tabs.map((tab) => tab.href),
      ['/account', '/account/settings', '/account/invoices', '/notifications'],
    );
    assert.strictEqual(tabs[0]?.notificationAmount, undefined);
  });

  it('show the teacher profile to a teacher, and the email to check', () => {
    const tabs = notificationsPageTabs(
      t,
      { teacher: true, emailToCheck: true },
      on,
    );
    assert.deepStrictEqual(
      tabs.map((tab) => tab.id),
      ['account', 'teacher-profile', 'settings', 'invoices', 'notifications'],
    );
    assert.strictEqual(tabs[0]?.notificationAmount, 1);
  });
});
