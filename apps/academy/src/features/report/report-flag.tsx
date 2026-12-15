import { cn } from '@blms/ui';
import { lazy, Suspense } from 'react';
import { TbFlag } from 'react-icons/tb';
import { academy } from '#src/brands/academy.ts';
import { useTranslate } from '../use-translate.ts';
import { selectedPassage } from './report-area.tsx';
import { reportStore, useReportState } from './store.ts';

const ReportForm = lazy(() => import('./report-form.tsx'));
const ReportPicker = lazy(() => import('./report-picker.tsx'));

/**
 * The header's flag, on every page: it opens the form at once, with the
 * passage selected if there is one (the form can still ask for one). While
 * a passage is being selected, it goes back to the form. Nothing with the
 * option off.
 */
export const ReportFlag = ({ className }: { className?: string }) => {
  const { selecting } = useReportState();
  const { t } = useTranslate();
  if (!academy.features.contentReports) return null;

  const label = t('features.report.flag');
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={Boolean(selecting)}
      // keeps the reader's selection: it is the passage
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (selecting) reportStore.backToForm();
        else reportStore.open(selectedPassage(true));
      }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg p-1 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-orange-500',
        selecting && 'bg-orange-50 text-orange-600',
        className,
      )}
    >
      <TbFlag size={24} strokeWidth={1.5} aria-hidden />
    </button>
  );
};

/**
 * The report form, or the « select a passage » banner while it is set
 * aside, once per page (the header holds them).
 */
export const ReportForms = () => {
  const { form, selecting } = useReportState();
  if (!academy.features.contentReports || (!form && !selecting)) return null;
  return (
    <Suspense fallback={null}>
      {form ? <ReportForm draft={form} /> : <ReportPicker />}
    </Suspense>
  );
};
