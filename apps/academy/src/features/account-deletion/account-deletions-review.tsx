import { UserRole } from '@blms/constants';
import { canAccess } from '@blms/shared/auth';
import type { PendingAccountDeletion } from '@blms/types';
import { Button, customToast, EmptyState, Loader } from '@blms/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useContext, useEffect } from 'react';
import { TbCheck, TbMail, TbMessage, TbUserX } from 'react-icons/tb';
import { PageLayout } from '#src/components/page-layout.tsx';
import { AppContext } from '#src/providers/context.tsx';
import { trpc } from '#src/utils/trpc.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';

/**
 * Deleted accounts, for admins: those still in their grace period, each
 * with the day it will be erased and a button to restore it (when the user
 * writes that it was a mistake), then what users said when they left. A
 * route of the dashboard, on when `accountDeletion` is.
 */
export const AccountDeletionsReview = () => {
  const { session } = useContext(AppContext);
  const navigate = useNavigate();
  const { t } = useTranslate();
  const language = useInterfaceLanguage();

  useEffect(() => {
    if (session === undefined) return;
    if (!session) {
      navigate({ to: '/' });
    } else if (!canAccess(UserRole.Admin)(session.user)) {
      navigate({ to: '/my-courses' });
    }
  }, [session, navigate]);

  const admin = Boolean(session && canAccess(UserRole.Admin)(session.user));
  const pending = useQuery({
    ...trpc.user.accountDeletion.pending.queryOptions(),
    enabled: admin,
  });
  const feedback = useQuery({
    ...trpc.user.accountDeletion.feedback.queryOptions(),
    enabled: admin,
  });

  if (!admin) return <Loader />;

  const day = (date: Date | string) =>
    new Date(date).toLocaleDateString(language, { dateStyle: 'medium' });
  const heading =
    'subtitle-large-18px font-medium text-neutral-1000 md:subtitle-large-med-20px dark:text-white';

  return (
    <PageLayout
      layoutSize="wide"
      title={t('features.accountDeletion.review.title')}
      description={t('features.accountDeletion.review.intro')}
    >
      <div className="mt-6 flex flex-col gap-8">
        <section className="flex flex-col gap-4">
          <h2 className={heading}>
            {t('features.accountDeletion.review.pending')}
          </h2>
          {pending.isLoading ? (
            <Loader />
          ) : pending.data?.length ? (
            <ul className="flex flex-col gap-3">
              {pending.data.map((account) => (
                <PendingCard key={account.uid} account={account} day={day} />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={TbUserX}
              title={t('features.accountDeletion.review.pendingEmpty')}
            />
          )}
        </section>

        <section className="flex flex-col gap-4">
          <h2 className={heading}>
            {t('features.accountDeletion.review.feedback')}
          </h2>
          {feedback.isLoading ? (
            <Loader />
          ) : feedback.data?.length ? (
            <ul className="flex flex-col gap-3">
              {feedback.data.map((answer) => (
                <li
                  key={answer.id}
                  className="flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-4 text-black md:p-5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                >
                  <span className="text-sm text-neutral-600 dark:text-neutral-400">
                    {day(answer.createdAt)}
                  </span>
                  <p className="whitespace-pre-line text-sm [overflow-wrap:anywhere]">
                    {answer.feedback}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={TbMessage}
              title={t('features.accountDeletion.review.feedbackEmpty')}
            />
          )}
        </section>
      </div>
    </PageLayout>
  );
};

const PendingCard = ({
  account,
  day,
}: {
  account: PendingAccountDeletion;
  day: (date: Date | string) => string;
}) => {
  const { t } = useTranslate();
  const queryClient = useQueryClient();
  const restore = useMutation(
    trpc.user.accountDeletion.cancel.mutationOptions({
      onSuccess: () => {
        customToast(t('features.accountDeletion.review.restored'), {
          closeButton: true,
          color: 'success',
          icon: TbCheck,
          mode: 'light',
        });
        return queryClient.invalidateQueries({
          queryKey: trpc.user.accountDeletion.pending.pathKey(),
        });
      },
      onError: () =>
        customToast(t('features.accountDeletion.review.restoreError'), {
          closeButton: true,
          color: 'warning',
          mode: 'light',
        }),
    }),
  );

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-4 text-black md:flex-row md:items-center md:p-5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-medium [overflow-wrap:anywhere]">
          {account.displayName && account.displayName !== account.username
            ? `${account.displayName} · ${account.username}`
            : account.username}
        </span>
        {account.email ? (
          <a
            href={`mailto:${account.email}`}
            className="inline-flex w-fit items-center gap-1 text-sm text-neutral-600 hover:underline [overflow-wrap:anywhere] dark:text-neutral-400"
          >
            <TbMail size={16} aria-hidden className="shrink-0" />
            {account.email}
          </a>
        ) : (
          <span className="text-sm text-neutral-600 dark:text-neutral-400">
            {t('features.accountDeletion.review.noEmail')}
          </span>
        )}
        <span className="text-sm text-neutral-600 dark:text-neutral-400">
          {t('features.accountDeletion.review.dates', {
            deleted: day(account.deletionRequestedAt),
            erased: day(account.eraseAfter),
          })}
        </span>
      </div>
      <Button
        variant="outline"
        size="s"
        className="w-fit shrink-0"
        disabled={restore.isPending}
        onClick={() => restore.mutate({ uid: account.uid })}
      >
        {t('features.accountDeletion.review.restore')}
      </Button>
    </li>
  );
};
