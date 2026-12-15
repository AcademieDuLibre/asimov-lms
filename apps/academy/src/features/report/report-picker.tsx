import { Button, cn } from '@blms/ui';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSmaller } from '#src/hooks/use-smaller.ts';
import { useTranslate } from '../use-translate.ts';
import { selectedPassage } from './report-area.tsx';
import { reportStore } from './store.ts';

/**
 * The « select a passage » mode, while the form is set aside: a banner
 * asks the reader to select the passage, anywhere on the page (a
 * chapter's text is outlined), then takes them back to the form with it.
 * Back, or Escape, returns to the form as it was.
 */
const ReportPicker = () => {
  const { t } = useTranslate();
  const phone = useSmaller('md');
  const [selected, setSelected] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const onChange = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => setSelected(Boolean(selectedPassage(true))),
        120,
      );
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') reportStore.backToForm();
    };
    document.addEventListener('selectionchange', onChange);
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', onChange);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return createPortal(
    <div
      aria-live="polite"
      className={cn(
        'fixed z-50 flex items-center gap-3 bg-white text-sm shadow-lg dark:bg-neutral-900',
        phone
          ? 'inset-x-0 top-16 border-b border-neutral-200 px-4 py-2'
          : 'bottom-6 left-1/2 -translate-x-1/2 rounded-xl border border-neutral-200 px-4 py-2.5',
      )}
    >
      <span className="grow font-medium">
        {t(selected ? 'features.report.selected' : 'features.report.selecting')}
      </span>
      {selected && (
        <Button
          size="s"
          variant="primary"
          rounded
          // keeps the selection: it is the passage
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => reportStore.backToForm(selectedPassage(true))}
        >
          {t('features.report.continue')}
        </Button>
      )}
      <Button
        size="s"
        variant="outline"
        rounded
        onClick={() => reportStore.backToForm()}
      >
        {t('features.report.back')}
      </Button>
    </div>,
    document.body,
  );
};

export default ReportPicker;
