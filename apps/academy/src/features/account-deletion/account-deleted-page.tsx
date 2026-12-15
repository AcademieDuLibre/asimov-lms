import { ACCOUNT_DELETION_GRACE_DAYS } from '@blms/constants';
import { Button, brand } from '@blms/ui';
import { Link } from '@tanstack/react-router';
import { TbMoodSad } from 'react-icons/tb';
import { PageLayout } from '#src/components/page-layout.tsx';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import { deletionStore } from './account-deletion.ts';

/**
 * The page after the deletion: the account is closed, its data is erased
 * within the grace period, a mistake can still be undone by writing to us.
 * Read again (or reloaded), it says the same without the address.
 */
export const AccountDeletedPage = () => {
  const { t } = useTranslate();
  const lang = useInterfaceLanguage();
  const deletion = deletionStore.get();
  const contact = deletion?.contact ?? null;

  return (
    <PageLayout layoutSize="small">
      <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-4 py-8 text-center md:py-16">
        <TbMoodSad className="size-12 text-orange-500" aria-hidden />
        <h1 className="text-2xl font-semibold text-neutral-1000 md:text-3xl dark:text-white">
          {t('features.accountDeletion.doneTitle')}
        </h1>
        <p className="text-neutral-700 dark:text-neutral-300">
          {t('features.accountDeletion.doneText', {
            days: ACCOUNT_DELETION_GRACE_DAYS,
          })}
        </p>
        <p className="text-neutral-700 dark:text-neutral-300">
          {contact ? (
            <>
              {t('features.accountDeletion.doneMistake')}{' '}
              <a
                href={`mailto:${contact}`}
                className="font-medium text-orange-600 underline [overflow-wrap:anywhere]"
              >
                {contact}
              </a>
            </>
          ) : (
            t('features.accountDeletion.doneMistakeLater')
          )}
        </p>
        <p className="text-neutral-700 dark:text-neutral-300">
          {t('features.accountDeletion.doneThanks', { site: brand.siteName })}{' '}
          {t('features.accountDeletion.doneGuest')}
        </p>
        <Button asChild variant="primary" size="m" rounded className="mt-4">
          <Link to="/$lang/courses" params={{ lang }}>
            {t('features.accountDeletion.doneCourses')}
          </Link>
        </Button>
      </div>
    </PageLayout>
  );
};
