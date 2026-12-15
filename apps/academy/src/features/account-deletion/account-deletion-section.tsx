import {
  ACCOUNT_DELETION_FEEDBACK_MAX,
  ACCOUNT_DELETION_GRACE_DAYS,
} from '@blms/constants';
import {
  Button,
  brand,
  customToast,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Textarea,
} from '@blms/ui';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type FormEvent, useContext, useEffect, useId, useState } from 'react';
import { TbX } from 'react-icons/tb';
import { academy } from '#src/brands/academy.ts';
import { AppContext } from '#src/providers/context.tsx';
import { trpc } from '#src/utils/trpc.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import { confirmationMatches, deletionStore } from './account-deletion.ts';

/**
 * The « Personal data » block at the bottom of the settings: what deleting
 * the account does, and the button that opens the two steps. Nothing when
 * the `accountDeletion` option is off.
 */
export const AccountDeletionSection = () => {
  const { t } = useTranslate();
  const [open, setOpen] = useState(false);

  if (!academy.features.accountDeletion) return null;

  return (
    <section className="mt-5 flex flex-col gap-2.5 md:mt-8 md:gap-4">
      <h3 className="subtitle-large-18px font-medium text-neutral-1000 md:subtitle-large-med-20px">
        {t('features.accountDeletion.personalData')}
      </h3>
      <div className="flex flex-col gap-2">
        <span className="subtitle-medium-med-16px text-neutral-1000">
          {t('features.accountDeletion.title')}
        </span>
        <div className="flex w-full gap-4 max-md:flex-col md:items-center md:justify-between md:gap-8">
          <p className="body-14px text-neutral-700">
            {t('features.accountDeletion.explanation')}
          </p>
          <Button
            variant="outline"
            size="s"
            className="w-fit shrink-0"
            onClick={() => setOpen(true)}
          >
            {t('features.accountDeletion.open')}
          </Button>
        </div>
      </div>
      {open && <DeleteAccountDialog onClose={() => setOpen(false)} />}
    </section>
  );
};

/**
 * Step 1, the survey: why the user leaves, free and optional. Step 2, the
 * confirmation: the word of the user's language unlocks the button. The
 * answer to the survey is sent with the deletion only, never on its own.
 */
const DeleteAccountDialog = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslate();
  const lang = useInterfaceLanguage();
  const navigate = useNavigate();
  const { setSession, setUser, setAccountSettings } = useContext(AppContext);
  const ids = { feedback: useId(), confirm: useId() };

  const [step, setStep] = useState<'survey' | 'confirm'>('survey');
  const [feedback, setFeedback] = useState('');
  const [typed, setTyped] = useState('');
  const word = t('features.accountDeletion.word');

  // the field of each step takes the focus
  useEffect(() => {
    document
      .getElementById(step === 'survey' ? ids.feedback : ids.confirm)
      ?.focus();
  }, [step, ids.feedback, ids.confirm]);

  const remove = useMutation(
    trpc.user.accountDeletion.request.mutationOptions(),
  );

  const leave = (withFeedback: boolean) => {
    if (!withFeedback) setFeedback('');
    setStep('confirm');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!confirmationMatches(typed, word)) return;
    try {
      const result = await remove.mutateAsync({
        feedback: feedback.trim() || undefined,
      });
      deletionStore.set(result);
      // the other tabs log out too
      const channel = new BroadcastChannel('auth');
      channel.postMessage({ type: 'LOGOUT' });
      channel.close();
      await navigate({ to: '/$lang/account-deleted', params: { lang } });
      setSession(null);
      setUser(null);
      setAccountSettings(null);
    } catch {
      customToast(t('features.accountDeletion.error'), {
        closeButton: true,
        color: 'warning',
        mode: 'light',
      });
    }
  };

  const label = 'text-sm font-medium text-neutral-900 dark:text-neutral-100';

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="w-[calc(100vw-32px)] max-w-[480px] rounded-2xl p-6 text-black dark:bg-neutral-900 dark:text-white"
      >
        <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-3 dark:border-neutral-700">
          <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            {t('features.accountDeletion.open')}
          </span>
          <DialogClose
            aria-label={t('features.accountDeletion.cancel')}
            className="-mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <TbX className="size-5" />
          </DialogClose>
        </div>

        {step === 'survey' ? (
          <div className="flex flex-col gap-4 pt-4">
            <DialogTitle className="text-left text-xl font-semibold leading-tight">
              {t('features.accountDeletion.surveyTitle')}
            </DialogTitle>
            <DialogDescription asChild>
              <label htmlFor={ids.feedback} className={label}>
                {t('features.accountDeletion.surveyQuestion', {
                  site: brand.siteName,
                })}
              </label>
            </DialogDescription>
            <Textarea
              id={ids.feedback}
              value={feedback}
              maxLength={ACCOUNT_DELETION_FEEDBACK_MAX}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder={t('features.accountDeletion.surveyPlaceholder')}
              className="min-h-[112px] py-2 text-sm md:py-2"
            />
            <div className="flex gap-3 pt-1 max-md:flex-col-reverse md:justify-end">
              <Button
                type="button"
                variant="outline"
                size="m"
                rounded
                className="max-md:w-full"
                onClick={() => leave(false)}
              >
                {t('features.accountDeletion.skip')}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="m"
                rounded
                className="max-md:w-full"
                disabled={!feedback.trim()}
                onClick={() => leave(true)}
              >
                {t('features.accountDeletion.sendFeedback')}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4 pt-4">
            <DialogTitle className="text-left text-xl font-semibold leading-tight">
              {t('features.accountDeletion.confirmTitle')}
            </DialogTitle>
            <DialogDescription className="text-sm text-neutral-700 dark:text-neutral-300">
              {t('features.accountDeletion.confirmText', {
                days: ACCOUNT_DELETION_GRACE_DAYS,
              })}
            </DialogDescription>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.confirm} className={label}>
                {t('features.accountDeletion.confirmLabel')}
              </label>
              <Input
                id={ids.confirm}
                value={typed}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                onChange={(event) => setTyped(event.target.value)}
                placeholder={t('features.accountDeletion.confirmHint', {
                  word,
                })}
              />
            </div>
            <div className="flex gap-3 pt-1 max-md:flex-col-reverse md:justify-end">
              <Button
                type="button"
                variant="outline"
                size="m"
                rounded
                className="max-md:w-full"
                onClick={onClose}
              >
                {t('features.accountDeletion.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="m"
                rounded
                className="bg-red-600 max-md:w-full disabled:!bg-red-100 disabled:!text-red-300"
                disabled={!confirmationMatches(typed, word) || remove.isPending}
              >
                {t(
                  remove.isPending
                    ? 'features.accountDeletion.deleting'
                    : 'features.accountDeletion.deletePermanently',
                )}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
