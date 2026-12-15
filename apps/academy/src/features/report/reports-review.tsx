import { UserRole } from '@blms/constants';
import { canAccess } from '@blms/shared/auth';
import type { ContentReportRow } from '@blms/types';
import {
  customToast,
  EmptyState,
  Loader,
  SegmentedControl,
  SegmentedControlItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TextTag,
} from '@blms/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useContext, useEffect, useState } from 'react';
import {
  TbDeviceDesktop,
  TbDeviceMobile,
  TbExternalLink,
  TbFlag,
  TbMail,
} from 'react-icons/tb';
import { PageLayout } from '#src/components/page-layout.tsx';
import { AppContext } from '#src/providers/context.tsx';
import { trpc } from '#src/utils/trpc.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';

const VIEWS = ['open', 'fixed', 'closed', 'all'] as const;
type View = (typeof VIEWS)[number];

const STATUSES = [
  'new',
  'triaged',
  'accepted',
  'fixed',
  'duplicate',
  'rejected',
  'spam',
] as const;
type Status = (typeof STATUSES)[number];

/**
 * The review side of readers' reports, for admins: the reports of a view
 * (open, fixed, closed, all), newest first, one card each, where the
 * status is changed. A route of the dashboard, on when `contentReports` is.
 */
export const ReportsReview = () => {
  const { session } = useContext(AppContext);
  const navigate = useNavigate();
  const { t } = useTranslate();
  const [view, setView] = useState<View>('open');

  useEffect(() => {
    if (session === undefined) return;
    if (!session) {
      navigate({ to: '/' });
    } else if (!canAccess(UserRole.Admin)(session.user)) {
      navigate({ to: '/my-courses' });
    }
  }, [session, navigate]);

  const admin = Boolean(session && canAccess(UserRole.Admin)(session.user));
  const { data, isLoading } = useQuery({
    ...trpc.content.contentReports.list.queryOptions({ view }),
    enabled: admin,
  });

  if (!admin) return <Loader />;

  return (
    <PageLayout
      layoutSize="wide"
      title={t('features.report.review.title')}
      description={t('features.report.review.intro')}
    >
      <div className="flex flex-col gap-6">
        <SegmentedControl
          variant="outline"
          value={view}
          className="w-fit max-w-full overflow-x-auto"
        >
          {VIEWS.map((value) => (
            <SegmentedControlItem
              key={value}
              value={value}
              onClick={() => setView(value)}
            >
              <span className="whitespace-nowrap px-1">
                {t(`features.report.review.views.${value}`)}
                {data ? ` · ${data.counts[value]}` : ''}
              </span>
            </SegmentedControlItem>
          ))}
        </SegmentedControl>

        {isLoading ? (
          <Loader />
        ) : data?.reports.length ? (
          <ul className="flex flex-col gap-4">
            {data.reports.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={TbFlag} title={t('features.report.review.empty')} />
        )}
      </div>
    </PageLayout>
  );
};

const ReportCard = ({ report }: { report: ContentReportRow }) => {
  const { t } = useTranslate();
  const language = useInterfaceLanguage();
  const queryClient = useQueryClient();
  const setStatus = useMutation(
    trpc.content.contentReports.setStatus.mutationOptions({
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: trpc.content.contentReports.list.pathKey(),
        }),
      onError: () =>
        customToast(t('features.report.review.statusError'), {
          closeButton: true,
          color: 'warning',
          mode: 'light',
        }),
    }),
  );

  const place =
    [report.courseName, report.chapterTitle].filter(Boolean).join(' › ') ||
    report.page;
  const Device = report.device === 'mobile' ? TbDeviceMobile : TbDeviceDesktop;
  const date = new Date(report.createdAt).toLocaleString(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-4 text-black md:p-5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white">
      <div className="flex flex-wrap items-center gap-2">
        <TextTag size="small" variant="orange">
          {t(`features.report.kinds.${report.kind}`)}
        </TextTag>
        {report.count > 1 && (
          <TextTag size="small">
            {t('features.report.review.readers', { count: report.count })}
          </TextTag>
        )}
        <span className="inline-flex items-center gap-1 text-sm text-neutral-600 dark:text-neutral-400">
          <Device size={16} aria-hidden />
          {report.language.toUpperCase()} · {date}
        </span>
        <div className="ml-auto w-40">
          <Select
            value={report.status}
            disabled={setStatus.isPending}
            onValueChange={(status) =>
              setStatus.mutate({ id: report.id, status: status as Status })
            }
          >
            <SelectTrigger
              aria-label={t('features.report.review.status')}
              className="h-9 text-sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {t(`features.report.review.statuses.${status}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <a
        href={report.page}
        target="_blank"
        rel="noreferrer"
        className="inline-flex w-fit items-center gap-1 font-medium hover:underline [overflow-wrap:anywhere]"
      >
        {place}
        <TbExternalLink size={16} aria-hidden className="shrink-0" />
      </a>

      {report.passage && (
        <blockquote className="rounded-lg border-l-4 border-orange-500 bg-neutral-100 px-3 py-2 text-sm [overflow-wrap:anywhere] dark:bg-neutral-800">
          {report.passage.before && (
            <span className="text-neutral-500">…{report.passage.before} </span>
          )}
          <mark className="bg-orange-100 text-inherit dark:bg-orange-900">
            {report.passage.text}
          </mark>
          {report.passage.after && (
            <span className="text-neutral-500"> {report.passage.after}…</span>
          )}
        </blockquote>
      )}

      {report.details && (
        <p className="whitespace-pre-line text-sm [overflow-wrap:anywhere]">
          {report.details}
        </p>
      )}

      {report.email && (
        <a
          href={`mailto:${report.email}`}
          className="inline-flex w-fit items-center gap-1 text-sm text-neutral-600 hover:underline dark:text-neutral-400"
        >
          <TbMail size={16} aria-hidden />
          {report.email}
        </a>
      )}
    </li>
  );
};
