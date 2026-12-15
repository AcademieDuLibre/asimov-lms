import type { CourseChapterResponse } from '@blms/types';
import {
  cn,
  Dialog,
  DialogContent,
  DialogTitle,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  type ComponentProps,
  Fragment,
  type PointerEvent,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Components, ExtraProps, Options } from 'react-markdown';
import { academy } from '#src/brands/academy.ts';
import { useSmaller } from '#src/hooks/use-smaller.ts';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { fill } from '../text.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import { CitationText } from './citation-text.tsx';
import {
  type CourseReference,
  markNumbers,
  remarkSourceMarks,
  type SourceIndex,
  sourceIndex,
} from './places.ts';
import { shortUrl } from './references.ts';
import { kindLabel, type SourcesText, sourcesText } from './sources.ts';
import { SourcesIcon } from './sources-icon.tsx';
import { courseSourcesQuery } from './sources-query.ts';

/** What a feature adds to the chapter's markdown: a remark step, renderers. */
export interface MarkdownExtension {
  remarkPlugins: NonNullable<Options['remarkPlugins']>;
  components: Components;
}

/**
 * The course's references, numbered as the Sources tab numbers them, once
 * both its inputs are known (null before, or when the feature is off).
 */
const useSourceIndex = (): SourceIndex | null => {
  const { course } = useContext(CourseContext);
  const { data, isError, fetchStatus } = useQuery(
    courseSourcesQuery(course?.id),
  );
  // the facts come first in the numbering: no number before they are known
  const ready = data !== undefined || isError || fetchStatus === 'idle';
  return useMemo(
    () =>
      academy.features.sources && course && ready
        ? sourceIndex(course, isError ? null : data)
        : null,
    [course, data, isError, ready],
  );
};

/**
 * The number marks of a chapter (feature `sources`): a superscript after
 * each sourced spot, its reference in a popover. Undefined when the feature
 * is off or the chapter cites nothing: the text is then drawn as upstream
 * draws it.
 */
export const useSourceMarks = (
  chapter: CourseChapterResponse | undefined,
): MarkdownExtension | undefined => {
  const { course } = useContext(CourseContext);
  const index = useSourceIndex();
  const language = useInterfaceLanguage();
  const { t } = useTranslate(language);
  const text = useMemo(() => sourcesText(t), [t]);
  const refs = chapter ? index?.chapters.get(chapter.chapterId) : undefined;
  const courseId = course?.id;

  return useMemo(() => {
    if (!index || !refs || !courseId) return undefined;
    const sup = (props: ComponentProps<'sup'> & ExtraProps) => (
      <SourceSup
        {...props}
        index={index}
        text={text}
        sourcesHref={`/${language}/courses/${courseId}/sources`}
      />
    );
    return { remarkPlugins: [remarkSourceMarks(refs)], components: { sup } };
  }, [index, refs, courseId, text, language]);
};

/** A `sup` of the chapter: a number mark, or any other one as is. */
const SourceSup = ({
  node,
  children,
  index,
  text,
  sourcesHref,
  ...rest
}: ComponentProps<'sup'> &
  ExtraProps & {
    index: SourceIndex;
    text: SourcesText;
    sourcesHref: string;
  }) => {
  const numbers = markNumbers(node?.properties?.dataSourceRefs);
  if (numbers.length === 0) return <sup {...rest}>{children}</sup>;
  const anchors = markNumbers(node?.properties?.dataSourceAnchors);
  return (
    <sup className="ml-px whitespace-nowrap text-[0.72em] font-semibold leading-none">
      {numbers.map((n, i) => (
        <Fragment key={n}>
          {i > 0 && <span className="text-neutral-500">,</span>}
          <SourceNumber
            n={n}
            anchor={anchors.includes(n)}
            reference={index.references.get(n)}
            text={text}
            sourcesHref={sourcesHref}
          />
        </Fragment>
      ))}
    </sup>
  );
};

/** How long the pointer may leave the number for the popover before it closes. */
const HOVER_GRACE_MS = 220;

/**
 * One number: a tap or a click opens its reference, the mouse too by
 * hovering. Reached from the Sources tab (`#src-<n>`), it scrolls into view
 * and lights up for a moment.
 */
const SourceNumber = ({
  n,
  anchor,
  reference,
  text,
  sourcesHref,
}: {
  n: number;
  anchor: boolean;
  reference: CourseReference | undefined;
  text: SourcesText;
  sourcesHref: string;
}) => {
  const [open, setOpen] = useState(false);
  const [lit, setLit] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const closing = useRef<number | undefined>(undefined);
  const byHover = useRef(false);
  const small = useSmaller('md');

  useEffect(() => {
    if (!anchor || window.location.hash !== `#src-${n}`) return;
    const scroll = window.setTimeout(() => {
      button.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setLit(true);
    }, 400);
    const unlit = window.setTimeout(() => setLit(false), 3400);
    return () => {
      window.clearTimeout(scroll);
      window.clearTimeout(unlit);
    };
  }, [anchor, n]);

  useEffect(() => () => window.clearTimeout(closing.current), []);

  const hoverIn = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    window.clearTimeout(closing.current);
    if (!open) byHover.current = true;
    setOpen(true);
  };
  const hoverOut = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    window.clearTimeout(closing.current);
    closing.current = window.setTimeout(() => {
      if (byHover.current) setOpen(false);
    }, HOVER_GRACE_MS);
  };

  if (!reference) return <span>{n}</span>;

  const trigger = (
    <button
      ref={button}
      type="button"
      id={anchor ? `src-${n}` : undefined}
      aria-label={fill(text.mark, { n })}
      onPointerEnter={hoverIn}
      onPointerLeave={hoverOut}
      onClick={(event) => {
        // a click on a number the mouse opened keeps it open
        event.preventDefault();
        if (byHover.current) byHover.current = false;
        else setOpen((was) => !was);
      }}
      className={cn(
        'rounded-sm px-px tabular-nums text-orange-500 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-orange-500',
        (lit || open) && 'underline',
        lit && 'bg-orange-200 text-orange-1000 ring-2 ring-orange-300',
      )}
    >
      {n}
    </button>
  );
  const card = (
    <ReferenceCard
      n={n}
      reference={reference}
      text={text}
      sourcesHref={sourcesHref}
    />
  );

  // a phone: the reference comes up from the bottom, over a veil
  if (small) {
    return (
      <>
        {trigger}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            showCloseButton={false}
            aria-describedby={undefined}
            className="top-auto bottom-0 left-0 right-0 my-0 flex w-full max-w-none translate-x-0 translate-y-0 flex-col gap-1.5 rounded-t-2xl rounded-b-none px-4 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-black dark:bg-neutral-900 dark:text-white"
          >
            <DialogTitle className="sr-only">
              {fill(text.mark, { n })}
            </DialogTitle>
            {card}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        byHover.current = false;
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        collisionPadding={16}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onPointerEnter={hoverIn}
        onPointerLeave={hoverOut}
        className="z-50 flex w-[min(402px,calc(100vw-32px))] flex-col gap-1.5 rounded-xl border border-neutral-200 bg-white px-[15px] py-[13px] text-black shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
      >
        {card}
      </PopoverContent>
    </Popover>
  );
};

/**
 * A reference as the chapter shows it: its number and its words, the way to
 * the whole list (the icon), its link, shortened, in a new tab, and its kind
 * (primary or secondary source) when `sources.yml` gives one.
 */
const ReferenceCard = ({
  n,
  reference,
  text,
  sourcesHref,
}: {
  n: number;
  reference: CourseReference;
  text: SourcesText;
  sourcesHref: string;
}) => {
  const { citation } = reference;
  const kind = kindLabel(citation, text);
  return (
    <>
      <div className="flex items-start gap-2.5">
        <p className="min-w-0 flex-1 text-sm font-normal leading-[1.45] [overflow-wrap:anywhere]">
          <span className="mr-1.5 font-bold tabular-nums text-orange-500">
            {n}
          </span>
          <CitationText citation={citation} />
        </p>
        <Link
          to={sourcesHref}
          hash={`ref-${n}`}
          aria-label={text.seeAll}
          title={text.seeAll}
          className="shrink-0 rounded-sm text-orange-500 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-orange-500"
        >
          <SourcesIcon className="size-4" />
        </Link>
      </div>
      {(citation.url || kind) && (
        <p className="text-[13px] font-normal leading-[1.4] text-neutral-500 [overflow-wrap:anywhere] dark:text-neutral-400">
          {citation.url && (
            <>
              <a
                href={citation.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-600 underline underline-offset-2 hover:text-orange-500 dark:text-neutral-300"
              >
                {shortUrl(citation.url)}
              </a>
              <span aria-hidden> ↗</span>
            </>
          )}
          {kind && (
            <span className={cn(citation.url && 'ml-1.5')}>({kind})</span>
          )}
        </p>
      )}
    </>
  );
};
