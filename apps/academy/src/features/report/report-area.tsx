import { cn } from '@blms/ui';
import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { TbFlag } from 'react-icons/tb';
import { academy } from '#src/brands/academy.ts';
import { useSmaller } from '#src/hooks/use-smaller.ts';
import { useTranslate } from '../use-translate.ts';
import { type Passage, passageOf, sha256Hex } from './report.ts';
import { reportStore, useReportState } from './store.ts';

const AREA = 'data-report-area';

/**
 * The selection, if it lies in a chapter's text, or `anywhere` on a page
 * without one, but in a field (its context is then the page's main text).
 * On a chapter, only its text: the report is filed against the chapter.
 */
const selectionInArea = (
  anywhere = false,
): { range: Range; area: Element } | null => {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
    return null;
  }
  const range = selection.getRangeAt(0);
  const node = range.commonAncestorContainer;
  const element = node instanceof Element ? node : node.parentElement;
  const area = element?.closest(`[${AREA}]`);
  if (area) return { range, area };
  if (
    !anywhere ||
    !element ||
    element.closest('input, textarea') ||
    document.querySelector(`[${AREA}]`)
  ) {
    return null;
  }
  return { range, area: element.closest('main') ?? document.body };
};

/** The passage selected (see `selectionInArea`), with its context, or null. */
export const selectedPassage = (anywhere = false): Passage | null => {
  const found = selectionInArea(anywhere);
  return found
    ? passageOf(found.range.toString(), found.area.textContent ?? '')
    : null;
};

/** Where the « Report » pill goes, in page coordinates. */
interface PillPlace {
  top: number;
  left: number;
}

/**
 * The text of a chapter, open to reports: a selection in it shows a
 * « Report » pill (above it with a mouse, below it on a phone, clear of
 * the phone's own copy menu). While the form is set aside to select a
 * passage, the text is outlined and its links stay still. The form
 * (`ReportForms`, in the header) opens in a dialog. Off, only `children`.
 */
export const ReportArea = ({
  courseId,
  chapterId,
  language,
  content,
  children,
}: {
  courseId: string;
  chapterId: string;
  language: string;
  /** The chapter's markdown, whose hash dates the report. */
  content: string;
  children: ReactNode;
}) => {
  if (!academy.features.contentReports) return <>{children}</>;
  return (
    <Area
      courseId={courseId}
      chapterId={chapterId}
      language={language}
      content={content}
    >
      {children}
    </Area>
  );
};

const Area = ({
  courseId,
  chapterId,
  language,
  content,
  children,
}: Parameters<typeof ReportArea>[0]) => {
  const { selecting, form } = useReportState();
  const { t } = useTranslate();
  const phone = useSmaller('md');
  const [pill, setPill] = useState<PillPlace | null>(null);

  // The chapter shown, for the header's flag; its hash once computed.
  useEffect(() => {
    reportStore.setTarget({
      courseId,
      chapterId,
      language,
      contentHash: sha256Hex(content),
    });
    return () => reportStore.setTarget(null);
  }, [courseId, chapterId, language, content]);

  // Follows the selection in the text.
  useEffect(() => {
    let timer: number | undefined;
    const update = () => {
      const found = selectionInArea();
      if (!found || !selectedPassage()) return setPill(null);
      const rects = found.range.getClientRects();
      const first = rects[0];
      const last = rects[rects.length - 1];
      if (!first || !last) return setPill(null);
      const anchor = phone ? last : first;
      setPill({
        top: phone
          ? anchor.bottom + window.scrollY + 12
          : anchor.top + window.scrollY - 40,
        left: Math.max(
          8,
          Math.min(
            anchor.left + window.scrollX + anchor.width / 2 - 40,
            window.scrollX + document.documentElement.clientWidth - 96,
          ),
        ),
      });
    };
    const onChange = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(update, 120);
    };
    document.addEventListener('selectionchange', onChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', onChange);
    };
  }, [phone]);

  const report = () => reportStore.open(selectedPassage());

  return (
    <>
      <div
        {...{ [AREA]: '' }}
        // The text's blocks stay spaced as in the page's column: its gap
        className={cn(
          'flex flex-col [gap:inherit]',
          selecting &&
            'rounded-lg outline-2 outline-offset-8 outline-dashed outline-orange-300 [&_a]:pointer-events-none',
        )}
      >
        {children}
      </div>

      {pill &&
        !selecting &&
        !form &&
        createPortal(
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={report}
            style={{ top: pill.top, left: pill.left }}
            className="absolute z-40 inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white shadow-lg hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-orange-500"
          >
            <TbFlag size={16} aria-hidden />
            {t('features.report.pill')}
          </button>,
          document.body,
        )}
    </>
  );
};
