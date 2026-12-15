import {
  Button,
  customToast,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@blms/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { type FormEvent, useContext, useEffect, useId, useState } from 'react';
import { TbCheck, TbPointer, TbX } from 'react-icons/tb';
import { useSmaller } from '#src/hooks/use-smaller.ts';
import { AppContext } from '#src/providers/context.tsx';
import { trpc } from '#src/utils/trpc.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import {
  type Proof,
  REPORT_KINDS,
  type ReportKind,
  solveChallenge,
} from './report.ts';
import { type ReportDraft, reportStore, useReportState } from './store.ts';

const DETAILS_MAX = 2000;
const EMAIL_MAX = 254;
const PAGE_MAX = 512;

/**
 * The report form, about the chapter shown or else the page, in a dialog
 * in the middle of the screen: what is wrong, details and an email, both
 * optional, and a passage when there is one. « Select a passage » sets the
 * form aside, as filled in, while the reader selects it on the page.
 * A reader who is not logged in solves a small proof of work while filling
 * it in (no cookie, no third party). Sent, the dialog closes and the
 * platform's notification says thank you.
 */
const ReportForm = ({ draft }: { draft: ReportDraft }) => {
  const { passage } = draft;
  const { t } = useTranslate();
  const interfaceLanguage = useInterfaceLanguage();
  const { target } = useReportState();
  const { session } = useContext(AppContext);
  const phone = useSmaller('md');
  const anonymous = !session;
  const ids = { kind: useId(), details: useId(), email: useId() };

  const [kind, setKind] = useState<ReportKind | ''>(draft.kind);
  const [details, setDetails] = useState(draft.details);
  const [email, setEmail] = useState(draft.email);
  const [website, setWebsite] = useState(''); // a trap: people leave it empty
  const [proof, setProof] = useState<Proof | null>(null);

  const { data: challenge, refetch: newChallenge } = useQuery({
    ...trpc.content.contentReports.challenge.queryOptions(),
    enabled: anonymous,
    staleTime: 0,
    gcTime: 0,
  });
  useEffect(() => {
    if (!challenge) return;
    let stopped = false;
    solveChallenge(challenge, () => stopped)
      .then((solved) => {
        if (!stopped) setProof(solved);
      })
      .catch(() => undefined);
    return () => {
      stopped = true;
    };
  }, [challenge]);

  const send = useMutation(
    trpc.content.contentReports.create.mutationOptions(),
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!kind) return;
    try {
      await send.mutateAsync({
        page: window.location.pathname.slice(0, PAGE_MAX),
        courseId: target?.courseId,
        chapterId: target?.chapterId,
        language: target?.language ?? interfaceLanguage,
        contentHash: target?.contentHash,
        kind,
        passage: passage ?? undefined,
        details: details.trim() || undefined,
        email: email.trim() || undefined,
        device: phone ? 'mobile' : 'desktop',
        website: website || undefined,
        proof: proof ?? undefined,
      });
      reportStore.close();
      customToast(t('features.report.thanks'), {
        closeButton: true,
        color: 'success',
        icon: TbCheck,
        mode: 'light',
      });
    } catch (error) {
      const code = error instanceof TRPCClientError ? error.data?.code : null;
      const tooMany = code === 'TOO_MANY_REQUESTS';
      // A challenge is spent once checked, and expires: a fresh one to retry.
      if (anonymous && !tooMany) {
        setProof(null);
        newChallenge();
      }
      customToast(
        t(tooMany ? 'features.report.tooMany' : 'features.report.error'),
        { closeButton: true, color: 'warning', mode: 'light' },
      );
    }
  };

  const waiting = anonymous && !proof;
  const label = 'text-sm font-medium text-neutral-900 dark:text-neutral-100';

  return (
    <Dialog open onOpenChange={(open) => !open && reportStore.close()}>
      <DialogContent
        showCloseButton={false}
        // the first field, not the close button
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById(ids.kind)?.focus();
        }}
        className="w-[calc(100vw-32px)] max-w-[420px] rounded-2xl p-6 text-black dark:bg-neutral-900 dark:text-white"
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <DialogTitle className="text-xl font-semibold leading-tight">
              {t('features.report.title')}
            </DialogTitle>
            <DialogClose
              aria-label={t('features.report.close')}
              className="-mt-1 -mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <TbX size={20} aria-hidden />
            </DialogClose>
          </div>
          <DialogDescription className="-mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            {t(target ? 'features.report.intro' : 'features.report.introPage')}
          </DialogDescription>

          {passage && (
            <blockquote className="line-clamp-4 rounded-lg border-l-4 border-orange-500 bg-neutral-100 px-3 py-2 text-sm text-neutral-800 [overflow-wrap:anywhere] dark:bg-neutral-800 dark:text-neutral-200">
              “{passage.before ? '…' : ''}
              {passage.text}
              {passage.after ? '…' : ''}”
            </blockquote>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.kind} className={label}>
              {t('features.report.kind')}
            </label>
            <Select
              value={kind}
              onValueChange={(value) => setKind(value as ReportKind)}
              required
            >
              <SelectTrigger id={ids.kind} className="text-sm">
                <SelectValue
                  placeholder={t('features.report.kindPlaceholder')}
                />
              </SelectTrigger>
              <SelectContent className="z-[60]">
                {REPORT_KINDS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`features.report.kinds.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={ids.details} className={label}>
                {t('features.report.details')}
              </label>
              <button
                type="button"
                onClick={() =>
                  reportStore.selectPassage({ passage, kind, details, email })
                }
                className="inline-flex items-center gap-1 text-sm font-medium text-orange-600 hover:underline focus-visible:outline-2 focus-visible:outline-orange-500"
              >
                <TbPointer size={16} aria-hidden />
                {t(
                  passage
                    ? 'features.report.changePassage'
                    : 'features.report.selectPassage',
                )}
              </button>
            </div>
            <Textarea
              id={ids.details}
              value={details}
              maxLength={DETAILS_MAX}
              onChange={(event) => setDetails(event.target.value)}
              placeholder={t('features.report.detailsPlaceholder')}
              className="min-h-[88px] py-2 text-sm md:py-2"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.email} className={label}>
              {t('features.report.email')}
            </label>
            <Input
              id={ids.email}
              type="email"
              autoComplete="email"
              value={email}
              maxLength={EMAIL_MAX}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t('features.report.emailPlaceholder')}
            />
          </div>

          {/* A trap for robots, hidden from people and screen readers */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            className="absolute -left-[9999px] size-px opacity-0"
          />

          <div className="flex justify-end gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="m"
              rounded
              onClick={reportStore.close}
            >
              {t('features.report.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="m"
              rounded
              disabled={!kind || waiting || send.isPending}
            >
              {t(
                send.isPending
                  ? 'features.report.sending'
                  : 'features.report.send',
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ReportForm;
