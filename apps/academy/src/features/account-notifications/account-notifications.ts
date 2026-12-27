/**
 * The notifications page as a tab of the account (option
 * `accountNotifications`). Upstream's page stands alone: it is reached from
 * the bell only and shows no way back to the account. With the option it
 * shows the account's tabs, and every account page shows a
 * « Notifications » tab that leads to it. Its address does not change.
 *
 * Plain TypeScript, no React: the unit tests import it as is.
 */
import { academy } from '../../brands/academy.ts';
import type { Features } from '../../brands/schema.ts';
import type { Translate } from '../text.ts';

export interface AccountTab {
  id: string;
  label: string;
  href: string;
  notificationAmount?: number;
}

/** The page's address, upstream's. */
export const NOTIFICATIONS_HREF = '/notifications';

/**
 * The tab an account page adds after its own: « Notifications », or nothing
 * when the option is off.
 */
export const notificationsTab = (
  t: Translate,
  features: Pick<Features, 'accountNotifications'> = academy.features,
): AccountTab[] =>
  features.accountNotifications
    ? [
        {
          id: 'notifications',
          label: t('notifications.notifications'),
          href: NOTIFICATIONS_HREF,
        },
      ]
    : [];

/**
 * The tabs of the notifications page: the account's, in the order its pages
 * write them (profile, teacher profile for a teacher, settings, invoices),
 * then its own. None when the option is off: the page as upstream draws it.
 */
export const notificationsPageTabs = (
  t: Translate,
  reader: { teacher: boolean; emailToCheck: boolean },
  features: Pick<Features, 'accountNotifications'> = academy.features,
): AccountTab[] =>
  features.accountNotifications
    ? [
        {
          id: 'account',
          label: t('account.profile'),
          href: '/account',
          notificationAmount: reader.emailToCheck ? 1 : undefined,
        },
        ...(reader.teacher
          ? [
              {
                id: 'teacher-profile',
                label: t('account.myTeacherProfile'),
                href: '/account/teacher-profile',
              },
            ]
          : []),
        {
          id: 'settings',
          label: t('words.settings'),
          href: '/account/settings',
        },
        {
          id: 'invoices',
          label: t('words.invoices'),
          href: '/account/invoices',
        },
        ...notificationsTab(t, features),
      ]
    : [];
