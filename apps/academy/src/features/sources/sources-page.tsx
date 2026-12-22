import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  Loader,
} from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  Fragment,
  type PointerEvent,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  TbArrowLeft,
  TbArrowRight,
  TbArrowUpRight,
  TbChevronDown,
  TbX,
} from 'react-icons/tb';
import { PageLayout } from '#src/components/page-layout.tsx';
import { useGreater } from '#src/hooks/use-greater.ts';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { courseNavbar } from '#src/routes/$lang/_course/courses/$courseSlug/-utils/course-navbar.tsx';
import { CourseHomeRedirect } from '../course-home-redirect.tsx';
import { scrollPageToTop } from '../scroll.ts';
import { fill } from '../text.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import { CitationText } from './citation-text.tsx';
import {
  type ReferencePlace,
  referencePlaces,
  type Segment,
  sourceIndex,
} from './places.ts';
import {
  type NumberedCitation,
  type NumberedGroup,
  numberReferences,
  referencesLine,
  shortUrl,
} from './references.ts';
import {
  bibliography,
  type ChapterHeading,
  type Citation,
  headingKey,
  kindLabel,
  lastChecked,
  type SourcesText,
  sourcesPageView,
  sourcesText,
} from './sources.ts';
import { courseSourcesQuery } from './sources-query.ts';

/**
 * The sources tab (feature `sources`): one numbered bibliography, chapter
 * by chapter. Open to everyone; a paid course opens with its access, as
 * the chapters do. The works come from the PUBLIC read-only query
 * `content.getCourseSources` (null = no file: links only), the links from
 * the course the page already holds; `bibliography()` merges them. A
 * reference found in the course text shows its paragraph in a panel
 * (`referencePlaces`): beside the list on a wide screen, where pointing at
 * a reference is enough and selecting it keeps the panel; over the page on
 * a narrow one. `#ref-<n>` in the URL brings a reference into view.
 */
export const SourcesPage = () => {
  const { course, courseProgress, isLoggedIn, isCoursePaid, featureData } =
    useContext(CourseContext);
  const uiLanguage = useInterfaceLanguage();
  const { t } = useTranslate(uiLanguage);
  const text = useMemo(() => sourcesText(t), [t]);

  // Same rule as the chapter page and the book: a paid course opens with
  // its access.
  const needsAccess = Boolean(
    course?.requiresPayment && (!isLoggedIn || isCoursePaid === false),
  );

  const { data, isError, fetchStatus } = useQuery(
    courseSourcesQuery(course?.id),
  );
  // answered, failed, or not asked (brand off): the links alone then
  const ready =
    Boolean(course) &&
    (data !== undefined || isError || fetchStatus === 'idle');

  // one bibliography: the works of sources.yml and the links the chapters cite
  const references = useMemo(
    () => (course ? bibliography(course, isError ? null : data) : []),
    [course, data, isError],
  );
  const numbered = useMemo(
    () => numberReferences(references, text.otherChapter),
    [references, text.otherChapter],
  );
  const view = sourcesPageView({
    ready,
    needsAccess,
    references: references.length,
  });

  // where each reference stands in the text, same numbers (the list only)
  const places = useMemo(
    () =>
      course && view === 'list'
        ? referencePlaces(course, sourceIndex(course, isError ? null : data))
        : new Map<number, ReferencePlace>(),
    [course, data, isError, view],
  );
  // the reference whose place shows: the one pointed at, else the one kept
  const wide = useGreater('lg') === true;
  const [kept, setKept] = useState<number | null>(null);
  const [pointed, setPointed] = useState<number | null>(null);
  const leaving = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(leaving.current), []);
  const stay = () => window.clearTimeout(leaving.current);
  const leave = () => {
    stay();
    leaving.current = window.setTimeout(
      () => setPointed(null),
      POINTER_GRACE_MS,
    );
  };
  const shown = (wide ? pointed : null) ?? kept;
  const target = useHashReference();

  useEffect(() => {
    scrollPageToTop();
  }, []);

  // arriving from a number in the text: that reference, in view, lit
  const [lit, setLit] = useState<number | null>(null);
  useEffect(() => {
    if (view !== 'list' || target === null) return;
    const scroll = window.setTimeout(() => {
      document
        .getElementById(`ref-${target}`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setLit(target);
    }, 150);
    const unlit = window.setTimeout(() => setLit(null), 3200);
    return () => {
      window.clearTimeout(scroll);
      window.clearTimeout(unlit);
    };
  }, [view, target]);

  const list: ListContext = {
    places,
    lit,
    shown,
    seeInCourse: text.seeInCourse,
    onPoint: (n) => {
      stay();
      setPointed(n);
    },
    onLeave: leave,
    onKeep: (n) => {
      stay();
      setPointed(null);
      setKept(n);
    },
  };
  const place = shown === null ? undefined : places.get(shown);
  const panel =
    shown !== null && place ? (
      <Place
        n={shown}
        place={place}
        citation={
          numbered.groups.flatMap((g) => g.citations).find((c) => c.n === shown)
            ?.citation
        }
        text={text}
        href={`/${uiLanguage}/courses/${course?.id}/${place.chapterId}`}
        onClose={() => {
          stay();
          setPointed(null);
          setKept(null);
        }}
        sheet={!wide}
      />
    ) : null;

  // nothing to list (no verified facts, no outside link): no tab, no page
  if (view === 'course-home') return <CourseHomeRedirect />;

  return (
    <PageLayout
      title={course ? `${course.name} · ${text.tab}` : text.tab}
      layoutSize="max"
      hideTitle
      overTitleMobile={course ? course.name : undefined}
      {...courseNavbar(course, courseProgress?.[0], featureData)}
    >
      {view === 'loading' ? (
        <Loader size="s" />
      ) : view === 'locked' ? (
        <p className="body-16px text-neutral-600 py-10 text-center w-full">
          {text.locked}
        </p>
      ) : (
        <div className="flex w-full min-w-0 items-start gap-8 xl:gap-12 text-black dark:text-white">
          <div className="flex flex-col flex-1 max-w-[816px] min-w-0 gap-[22px] sm:gap-7">
            <h2 className="text-[21px] sm:text-2xl font-semibold leading-tight text-orange-500">
              {text.title}
            </h2>
            <p className="text-base leading-[1.55]">{text.intro}</p>
            <p className="body-small text-neutral-600 dark:text-neutral-400">
              {referencesLine(
                numbered.total,
                isError ? null : lastChecked(data),
                text,
                uiLanguage,
              )}
            </p>
            {numbered.groups.map((group) =>
              numbered.folded ? (
                <FoldedChapter
                  key={headingKey(group.chapter)}
                  group={group}
                  list={list}
                  open={group.citations.some((c) => c.n === target)}
                />
              ) : (
                <section
                  key={headingKey(group.chapter)}
                  className="flex flex-col gap-2.5 min-w-0"
                >
                  <h3 className="mt-1.5">
                    <ChapterTitle chapter={group.chapter} />
                  </h3>
                  <References citations={group.citations} list={list} />
                </section>
              ),
            )}
          </div>
          {wide && places.size > 0 && (
            // as tall as the list, and a little into the page's bottom
            // margin so the panel still stands whole beside the last
            // references: its rule runs beside every reference, the panel
            // itself follows the window inside it
            <aside className="-mb-32 w-[400px] shrink-0 self-stretch border-l border-neutral-200 pl-8 xl:w-[480px] dark:border-neutral-700">
              {/* the pointer may rest on the panel without closing it */}
              <div
                onPointerEnter={stay}
                onPointerLeave={leave}
                className="sticky top-32 flex max-h-[calc(100dvh-9rem)] flex-col gap-5 overflow-y-auto py-1"
              >
                {panel ?? (
                  <p className="body-small text-neutral-500 dark:text-neutral-400">
                    {text.hint}
                  </p>
                )}
              </div>
            </aside>
          )}
          {!wide && panel && (
            <Dialog open onOpenChange={(open) => !open && setKept(null)}>
              <DialogContent
                showCloseButton={false}
                aria-describedby={undefined}
                className="left-0 top-0 my-0 flex h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-5 overflow-y-auto overscroll-contain rounded-none px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-black dark:bg-neutral-900 dark:text-white"
              >
                {panel}
              </DialogContent>
            </Dialog>
          )}
        </div>
      )}
    </PageLayout>
  );
};

/** A chapter heading: its book number in the accent, then its title. */
const ChapterTitle = ({ chapter }: { chapter: ChapterHeading }) => (
  <span className="flex gap-2.5 min-w-0 text-base font-semibold leading-[1.35]">
    {chapter.number && (
      <span className="shrink-0 tabular-nums text-orange-500">
        {chapter.number}
      </span>
    )}
    <span className="min-w-0 [overflow-wrap:anywhere]">{chapter.title}</span>
  </span>
);

/** The `n` of `#ref-<n>` in the URL, if any. */
const hashReference = (): number | null => {
  const m = window.location.hash.match(/^#ref-(\d+)$/);
  return m ? Number(m[1]) : null;
};

/**
 * The `n` of `#ref-<n>`, known from the first render (a folded chapter that
 * holds it then opens at once), and followed when the hash changes.
 */
const useHashReference = (): number | null => {
  const [n, setN] = useState(hashReference);
  useEffect(() => {
    const read = () => setN(hashReference());
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  return n;
};

/** How long the pointer may be off a reference and the panel before it closes. */
const POINTER_GRACE_MS = 260;

/** What every reference row needs from the page. */
interface ListContext {
  places: ReadonlyMap<number, ReferencePlace>;
  lit: number | null;
  /** The reference whose place the panel shows. */
  shown: number | null;
  /** `{n}` filled in by the row: the name of its button. */
  seeInCourse: string;
  onPoint: (n: number) => void;
  onLeave: () => void;
  onKeep: (n: number) => void;
}

/** A chapter of a long list: folded, opened by its heading. */
const FoldedChapter = ({
  group,
  list,
  open,
}: {
  group: NumberedGroup;
  list: ListContext;
  /** It holds the reference the URL asks for: it opens. */
  open: boolean;
}) => {
  const [isOpen, setOpen] = useState(open);
  // the URL may name the reference after the list is drawn
  useEffect(() => {
    if (open) setOpen(true);
  }, [open]);
  return (
    <Collapsible className="min-w-0" open={isOpen} onOpenChange={setOpen}>
      <CollapsibleTrigger className="group flex w-full items-center gap-2.5 mt-1.5 text-left">
        <ChapterTitle chapter={group.chapter} />
        <TbChevronDown
          size={18}
          className="ml-auto shrink-0 text-neutral-400 transition-transform -rotate-90 group-data-[state=open]:rotate-0"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2.5">
        <References citations={group.citations} list={list} />
      </CollapsibleContent>
    </Collapsible>
  );
};

/**
 * The numbered references of a chapter. A reference with a place in the
 * text: pointing at its row shows the place, its number (a button that
 * covers the row) keeps it. On a wide screen its words and its link stay
 * above that button, to be selected and followed; on a narrow one the
 * whole row is one target, its link above.
 */
const References = ({
  citations,
  list,
}: {
  citations: NumberedCitation[];
  list: ListContext;
}) => (
  <ol className="flex flex-col gap-1 min-w-0">
    {citations.map(({ n, citation }) => {
      const placed = list.places.has(n);
      const on = placed && list.shown === n;
      const mouse =
        (act: () => void) =>
        ({ pointerType }: PointerEvent) => {
          if (pointerType === 'mouse') act();
        };
      return (
        <li
          key={n}
          id={`ref-${n}`}
          onPointerEnter={placed ? mouse(() => list.onPoint(n)) : undefined}
          onPointerLeave={placed ? mouse(list.onLeave) : undefined}
          className={cn(
            'relative grid grid-cols-[2.6em_minmax(0,1fr)] sm:grid-cols-[3.2em_minmax(0,1fr)] gap-x-1.5 -mx-2.5 min-w-0 rounded-r-lg border-l-[3px] border-transparent px-2.5 py-2 text-[14.5px] sm:text-[15px] leading-[1.55] transition-colors duration-300',
            on && 'border-orange-500 bg-orange-100/60 dark:bg-orange-900/40',
            list.lit === n && 'bg-orange-100 dark:bg-orange-900/40',
          )}
        >
          {placed ? (
            <button
              type="button"
              aria-label={fill(list.seeInCourse, { n })}
              aria-pressed={on}
              onClick={() => list.onKeep(n)}
              className={cn(
                'self-start pr-1.5 text-right tabular-nums text-neutral-500 after:absolute after:inset-0 after:content-[""] focus-visible:outline-none focus-visible:after:rounded-r-lg focus-visible:after:outline-2 focus-visible:after:outline-orange-500',
                on && 'font-semibold text-orange-500',
              )}
            >
              [{n}]
            </button>
          ) : (
            <span className="pr-1.5 text-right tabular-nums text-neutral-500">
              [{n}]
            </span>
          )}
          <span className="min-w-0 [overflow-wrap:anywhere] lg:relative">
            <CitationText citation={citation} />
            {citation.url && (
              <a
                href={citation.url}
                target="_blank"
                rel="noopener noreferrer"
                className="relative z-10 block w-fit max-w-full text-[13px] text-neutral-600 dark:text-neutral-400 [overflow-wrap:anywhere] hover:text-orange-500 hover:underline"
              >
                {citation.url}
              </a>
            )}
          </span>
        </li>
      );
    })}
  </ol>
);

/**
 * Where a reference stands in the course: the chapter, the section, the
 * paragraph with the sourced words marked (when the text has it), the way
 * to that place, then the reference itself. `sheet`: drawn over the page, in a
 * dialog (a narrow screen); else beside the list.
 */
const Place = ({
  n,
  place,
  citation,
  text,
  href,
  onClose,
  sheet,
}: {
  n: number;
  place: ReferencePlace;
  citation: Citation | undefined;
  text: SourcesText;
  href: string;
  onClose: () => void;
  sheet: boolean;
}) => {
  const Heading = sheet ? DialogTitle : 'h3';
  const kind = citation ? kindLabel(citation, text) : null;
  // the paragraph was found in the text; else the chapter alone is known
  const found = place.segments.length > 0;
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        {sheet && (
          <DialogClose className="inline-flex items-center gap-1.5 text-base font-medium">
            <TbArrowLeft aria-hidden />
            {text.tab}
          </DialogClose>
        )}
        <span className="text-[13px] font-semibold text-neutral-500 dark:text-neutral-400">
          {text.inCourse}
        </span>
        {!sheet && (
          <button
            type="button"
            aria-label={text.close}
            onClick={onClose}
            className="-mr-1.5 inline-flex size-8 items-center justify-center rounded-lg text-black hover:bg-neutral-100 dark:text-white dark:hover:bg-neutral-800"
          >
            <TbX size={20} aria-hidden />
          </button>
        )}
      </div>
      <Heading className="flex gap-2.5 text-start text-lg sm:text-xl font-semibold leading-snug text-black dark:text-white">
        {place.chapter.number && (
          <span className="shrink-0 tabular-nums text-orange-500">
            {place.chapter.number}
          </span>
        )}
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {place.chapter.title}
        </span>
      </Heading>
      {place.heading && (
        <p className="text-[15px] font-semibold leading-snug text-neutral-600 dark:text-neutral-400">
          {place.heading}
        </p>
      )}
      {found ? (
        <blockquote className="border-l-[3px] border-orange-500 pl-4 text-base leading-[1.7] [overflow-wrap:anywhere]">
          <Excerpt segments={place.segments} n={n} />
        </blockquote>
      ) : null}
      {place.facts.length > 0 && (
        <div className="flex flex-col gap-2 min-w-0">
          <p className="text-[13px] font-semibold text-neutral-500 dark:text-neutral-400">
            {text.supports}
          </p>
          {place.facts.map((fact, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list; two facts may share their claim
            <div key={index} className="flex flex-col gap-1.5 min-w-0">
              <p className="text-[15px] leading-[1.55] [overflow-wrap:anywhere]">
                {fact.claim}
              </p>
              {/* the words of the course, as the file quotes them, when
                  the text of this language does not have them */}
              {!found && fact.passage && (
                <blockquote className="border-l-[3px] border-neutral-300 pl-4 text-sm leading-[1.6] text-neutral-600 [overflow-wrap:anywhere] dark:border-neutral-600 dark:text-neutral-400">
                  {fact.passage}
                </blockquote>
              )}
            </div>
          ))}
        </div>
      )}
      <Link
        to={href}
        hash={found ? `src-${n}` : undefined}
        className={cn(
          'inline-flex items-center gap-2 self-start font-semibold',
          sheet
            ? 'text-base text-orange-500 hover:underline'
            : 'rounded-full bg-orange-500 px-[18px] py-2.5 text-[15px] text-white hover:bg-orange-600',
        )}
      >
        {found ? text.openChapter : text.openChapterOnly}
        <TbArrowRight aria-hidden />
      </Link>
      <hr className="border-neutral-200 dark:border-neutral-700" />
      {citation && (
        <div className="flex flex-col gap-1.5 min-w-0">
          <p className="text-[13px] font-semibold text-neutral-500 dark:text-neutral-400">
            {fill(text.reference, { n })}
            {kind && ` · ${kind}`}
          </p>
          <p className="text-[15px] leading-[1.5] [overflow-wrap:anywhere]">
            <CitationText citation={citation} />
          </p>
          {citation.url && (
            <a
              href={citation.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit max-w-full items-center gap-1.5 text-[13px] text-neutral-600 hover:text-orange-500 hover:underline dark:text-neutral-400"
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {shortUrl(citation.url)}
              </span>
              <TbArrowUpRight className="shrink-0" aria-hidden />
            </a>
          )}
        </div>
      )}
    </>
  );
};

/** A paragraph of the text: the sourced words marked, their number after. */
const Excerpt = ({ segments, n }: { segments: Segment[]; n: number }) => (
  <>
    {segments.map((segment) =>
      segment.mark ? (
        <Fragment key={`mark${segment.text}`}>
          <mark className="bg-transparent font-semibold text-orange-600 underline decoration-orange-500 underline-offset-[3px] dark:text-orange-400">
            {segment.text}
          </mark>
          <sup className="ml-px text-[0.7em] font-semibold leading-none tabular-nums text-orange-500">
            {n}
          </sup>
        </Fragment>
      ) : (
        <Fragment key={`text${segment.text}`}>{segment.text}</Fragment>
      ),
    )}
  </>
);
