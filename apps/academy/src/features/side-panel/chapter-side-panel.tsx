import type { CourseChapterResponse, JoinedCourseChapter } from '@blms/types';
import {
  cn,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  Loader,
} from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import {
  type ComponentType,
  type KeyboardEvent,
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { TbArrowLeft, TbProgressCheck } from 'react-icons/tb';
import { useGreater } from '#src/hooks/use-greater.ts';
import { AppContext } from '#src/providers/context.tsx';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { useGlossary } from '#src/providers/glossaryContext.tsx';
import { ChapterTool } from '../hooks.tsx';
import { getChapterTools } from '../registry.ts';
import { courseSourcesQuery } from '../sources/sources-query.ts';
import type { Feature } from '../types.ts';
import { useTranslate } from '../use-translate.ts';
import { CoursePlan } from './course-plan.tsx';
import {
  initialChoice,
  PANEL_WIDTH,
  PANEL_WIDTH_WIDE,
  type PanelChoice,
  PLAN_TOOL,
  RAIL_WIDTH,
  readChoice,
  reservedWidth,
  WIDE_SCREEN,
  writeChoice,
} from './side-panel.ts';

interface Props {
  chapter: CourseChapterResponse;
  /** The course's chapters for the plan; undefined while they load. */
  chapters: JoinedCourseChapter[] | undefined;
}

/** A tool of the panel: the plan, or a registry tool. */
interface PanelTool {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  feature?: Feature;
}

/** Under the header, when it cannot be measured. */
const TOP_FALLBACK = 72;

/**
 * The CSS variable the page layout reads: the room its frame gives up on
 * the right for the rail and the panel.
 */
const ROOM_VARIABLE = '--side-panel-room';

/** A field the reader types in. */
const isTextField = (target: EventTarget) =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLInputElement &&
    !['button', 'checkbox', 'radio', 'range', 'submit'].includes(target.type));

/**
 * The left menu folded by the panel, across chapter pages: a chapter
 * reached from the plan remounts the page, and the menu must not open and
 * fold again in between. It opens again when the panel closes, or once a
 * navigation ends on a page without the panel.
 */
let menuFolded = false;
let panelsMounted = 0;

/**
 * The plan, then the registry tools that have something to show for this
 * chapter (they decide from the data loaded here: the course, its facts,
 * the glossary).
 */
const usePanelTools = (chapter: CourseChapterResponse): PanelTool[] => {
  const { course } = useContext(CourseContext);
  const { data: sources, isError } = useQuery(courseSourcesQuery(course?.id));
  const { glossaryMap } = useGlossary();
  return useMemo(
    () => [
      {
        id: PLAN_TOOL,
        label: 'courses.details.curriculum',
        icon: TbProgressCheck,
      },
      ...getChapterTools(chapter, undefined, {
        course: course ?? undefined,
        sources: isError ? null : sources,
        glossary: glossaryMap.values(),
      }).flatMap((feature) =>
        feature.tool
          ? [
              {
                id: feature.id,
                label: feature.tool.label,
                icon: feature.tool.icon,
                feature,
              },
            ]
          : [],
      ),
    ],
    [chapter, course, sources, isError, glossaryMap],
  );
};

/** What a tool shows: the plan, or the registry tool's component. */
const ToolBody = ({ tool, chapter, chapters }: Props & { tool: PanelTool }) => {
  const { courseProgress } = useContext(CourseContext);
  const completed = useMemo(
    () =>
      new Set(
        courseProgress?.[0]?.chapters.map(({ chapterId }) => chapterId) ?? [],
      ),
    [courseProgress],
  );
  if (tool.feature) {
    return <ChapterTool feature={tool.feature} chapter={chapter} />;
  }
  return chapters ? (
    <CoursePlan
      courseId={chapter.course.id}
      chapters={chapters}
      currentChapterId={chapter.chapterId}
      completed={completed}
    />
  ) : (
    <Loader size="s" />
  );
};

/** A tool's heading in the panel: its icon and its name. */
const ToolHeading = ({
  tool,
  id,
  headingRef,
}: {
  tool: PanelTool;
  id?: string;
  headingRef?: Ref<HTMLHeadingElement>;
}) => {
  const { t } = useTranslate();
  return (
    <div className="flex h-10 shrink-0 items-center gap-2 px-1 text-brown-700">
      <tool.icon className="size-6 shrink-0" aria-hidden />
      <h2
        id={id}
        ref={headingRef}
        tabIndex={-1}
        className="truncate text-xl leading-8 font-semibold tracking-[-0.2px] focus:outline-none"
      >
        {t(tool.label)}
      </h2>
    </div>
  );
};

/**
 * The tip that joins a rail button to the panel on its left: shown on the
 * open tool and, paler, under the pointer.
 */
const ButtonTip = ({ className }: { className: string }) => (
  <svg
    aria-hidden="true"
    focusable="false"
    role="presentation"
    viewBox="0 0 12.8769 40"
    className={cn('absolute -left-[5px] top-4 h-10 w-[13px]', className)}
  >
    <path d="M4.87689 0H12.8769V40H4.87689L0.11943 20.9701C-0.0398101 20.3332 -0.0398099 19.6668 0.11943 19.0299L4.87689 0Z" />
  </svg>
);

/**
 * The chapter's side panel (option `sidePanel`), in place of upstream's
 * right column, from 1024 px, on every chapter of the course (the exam and
 * the conclusion too, which upstream's column skips: the reader is still in
 * the course, and the plan stays at hand): a rail of icons on the right
 * edge and, beside the page's frame, the panel of the tool chosen; the frame gives up the
 * room they need (`reservedWidth`), and under 1440 px opening the panel
 * folds the left menu (opened again when the panel closes or the reader
 * leaves the chapters, not between two chapters). The open state and the
 * tool are kept between visits (`side-panel.ts`). It stays mounted while the
 * next chapter's data loads (the last chapter shown stands in), and goes
 * when that load ends without a chapter.
 */
export const ChapterSidePanel = ({
  chapter: current,
  settled,
  chapters,
}: {
  chapter: CourseChapterResponse | undefined;
  /**
   * The chapter's load is over. Without a chapter then (not found, not
   * translated, an account or a payment needed), the panel goes: its tools
   * would act on the chapter shown before.
   */
  settled: boolean;
  chapters: JoinedCourseChapter[] | undefined;
}) => {
  const desktop = useGreater('lg') === true;
  const [last, setLast] = useState(current);
  if (current && current !== last) setLast(current);
  if (!current && settled && last) setLast(undefined);
  const chapter = current ?? last;
  const { isSidebarOpen, setIsSidebarOpen } = useContext(AppContext);
  const router = useRouter();

  const foldMenu = useCallback(() => {
    if (window.innerWidth < WIDE_SCREEN && isSidebarOpen) {
      menuFolded = true;
      setIsSidebarOpen(false);
    }
  }, [isSidebarOpen, setIsSidebarOpen]);
  const reopenMenu = useCallback(() => {
    if (menuFolded) {
      menuFolded = false;
      setIsSidebarOpen(true);
    }
  }, [setIsSidebarOpen]);
  // the reader opened the menu again: it is theirs, closing the panel
  // must not open it a second time after they closed it
  useEffect(() => {
    if (isSidebarOpen) menuFolded = false;
  }, [isSidebarOpen]);

  // leaving the chapters gives the other pages their menu back, once the
  // navigation has ended where no panel came back (the next chapter's does)
  // biome-ignore lint/correctness/useExhaustiveDependencies: on mount and unmount only
  useEffect(() => {
    panelsMounted += 1;
    return () => {
      panelsMounted -= 1;
      const check = () =>
        window.setTimeout(() => {
          if (panelsMounted === 0) reopenMenu();
        }, 200);
      if (router.state.status !== 'pending') {
        check();
        return;
      }
      const stop = router.subscribe('onResolved', () => {
        stop();
        check();
      });
    };
  }, []);

  if (!desktop || !chapter) return null;
  return (
    <DesktopPanel
      chapter={chapter}
      chapters={chapters}
      foldMenu={foldMenu}
      reopenMenu={reopenMenu}
    />
  );
};

const DesktopPanel = ({
  chapter,
  chapters,
  foldMenu,
  reopenMenu,
}: Props & {
  foldMenu: () => void;
  reopenMenu: () => void;
}) => {
  const { t } = useTranslate();
  const tools = usePanelTools(chapter);

  const [choice, setChoice] = useState<PanelChoice>(() =>
    initialChoice(readChoice(), window.innerWidth),
  );
  // the tool kept, or the plan when this chapter has nothing for it
  const active =
    tools.find((tool) => tool.id === choice.tool) ?? (tools[0] as PanelTool);
  const open = choice.open;

  // a panel open from an earlier visit folds the menu as a click would, once
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, as the panel first shows
  useEffect(() => {
    if (open) foldMenu();
  }, []);

  // a window narrowed under the wide grid with the panel open folds the
  // menu as opening the panel there does; widened again, the menu is back
  useEffect(() => {
    if (!open) return;
    const narrow = window.matchMedia(`(max-width: ${WIDE_SCREEN - 1}px)`);
    const onChange = () => (narrow.matches ? foldMenu() : reopenMenu());
    narrow.addEventListener('change', onChange);
    return () => narrow.removeEventListener('change', onChange);
  }, [open, foldMenu, reopenMenu]);

  const panelId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const focusHeading = useRef(false);

  const choose = (id: string) => {
    const next: PanelChoice =
      open && active.id === id
        ? { open: false, tool: id }
        : { open: true, tool: id };
    setChoice(next);
    writeChoice(next);
    if (next.open) {
      foldMenu();
      focusHeading.current = true;
    } else {
      reopenMenu();
    }
  };

  const close = () => {
    const next = { open: false, tool: active.id };
    setChoice(next);
    writeChoice(next);
    reopenMenu();
    railRef.current
      ?.querySelector<HTMLButtonElement>(`[data-tool="${active.id}"]`)
      ?.focus();
  };

  // a tool opened from the rail takes the focus to its heading
  useEffect(() => {
    if (open && focusHeading.current) {
      focusHeading.current = false;
      headingRef.current?.focus();
    }
  });

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      close();
    }
  };

  const wide = useWideGrid();
  const layout = useLayout(open, wide);

  return (
    <aside
      aria-label={t('features.sidePanel.label')}
      onKeyDown={(event) => {
        // Escape in a text field leaves the panel open: the reader is
        // writing, and the rail's button is there to close
        if (!isTextField(event.target)) onKeyDown(event);
      }}
      // above the tabs' bar: its hidden measuring copies would catch the clicks
      className="fixed right-0 z-[31] flex bg-header"
      style={{ top: layout.top, bottom: layout.bottom }}
    >
      {open && (
        <section
          id={panelId}
          aria-labelledby={`${panelId}-title`}
          className="mt-1 flex h-[calc(100%-4px)] flex-col gap-2 rounded-tl-3xl bg-header px-2 pt-1"
          style={{ width: wide ? PANEL_WIDTH_WIDE : PANEL_WIDTH }}
        >
          <ToolHeading
            tool={active}
            id={`${panelId}-title`}
            headingRef={headingRef}
          />
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6 scrollbar-light">
            <ToolBody tool={active} chapter={chapter} chapters={chapters} />
          </div>
        </section>
      )}
      <div
        ref={railRef}
        className="flex h-full flex-col gap-2 pr-2 pb-2 pl-1"
        style={{ width: RAIL_WIDTH }}
      >
        {tools.map((tool) => {
          const on = open && tool.id === active.id;
          // its name stays the tool's (the words it shows); `aria-expanded`
          // says it is open, the tip says a second press closes it
          const label = t(tool.label);
          return (
            <button
              key={tool.id}
              type="button"
              data-tool={tool.id}
              onClick={() => (on ? close() : choose(tool.id))}
              aria-label={label}
              title={on ? t('features.sidePanel.close') : label}
              aria-expanded={on}
              aria-controls={on ? panelId : undefined}
              className={cn(
                'group relative flex h-[72px] w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-brown-600 transition-colors focus-visible:outline-2 focus-visible:outline-orange-500',
                on ? 'bg-brown-200' : 'bg-brown-100 hover:bg-brown-50',
              )}
            >
              <ButtonTip
                className={
                  on
                    ? 'fill-brown-200'
                    : 'hidden fill-brown-50 group-hover:block'
                }
              />
              {/* the open tool keeps its icon and its name: the darker
                  button says it is open, and its tip says a press closes it */}
              <tool.icon className="size-7 shrink-0" aria-hidden />
              <span className="w-full text-center text-[11px] leading-tight">
                {t(tool.label)}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
};

/**
 * The side panel on a phone (under 1024 px): a pill per tool above the
 * chapter, each opening its tool over the page, « Back to the course » on
 * top, on every chapter as the rail. Nothing from 1024 px, where the rail
 * takes over.
 */
export const ChapterToolPills = ({ chapter, chapters }: Props) => {
  const { t } = useTranslate();
  const tools = usePanelTools(chapter);
  const desktop = useGreater('lg') === true;
  const [shown, setShown] = useState<PanelTool | null>(null);
  // the sheet closes when the window grows to the rail's width
  useEffect(() => {
    if (desktop) setShown(null);
  }, [desktop]);
  const sheet = desktop ? null : shown;

  return (
    <div className="flex w-full flex-wrap gap-2 max-lg:order-first max-lg:mt-4 max-lg:mb-5 lg:hidden">
      {tools.map((tool) => (
        <button
          key={tool.id}
          type="button"
          aria-haspopup="dialog"
          onClick={() => setShown(tool)}
          className="flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-800 hover:border-orange-500 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-orange-500"
        >
          <tool.icon className="size-4 shrink-0" />
          {t(tool.label)}
        </button>
      ))}
      {sheet && (
        <Dialog open onOpenChange={(isOpen) => !isOpen && setShown(null)}>
          <DialogContent
            showCloseButton={false}
            aria-describedby={undefined}
            className="left-0 top-0 my-0 flex h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-4 overflow-y-auto overscroll-contain rounded-none bg-header px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-black"
          >
            <DialogClose className="flex w-fit items-center gap-1.5 rounded-full py-1.5 pr-3 text-sm text-neutral-600 hover:text-black focus-visible:outline-2 focus-visible:outline-orange-500">
              <TbArrowLeft className="size-5" aria-hidden />
              {t('features.sidePanel.back')}
            </DialogClose>
            <DialogTitle className="flex items-center gap-2 text-left text-xl leading-8 font-semibold tracking-[-0.2px] text-brown-700">
              <sheet.icon className="size-6 shrink-0" aria-hidden />
              {t(sheet.label)}
            </DialogTitle>
            <div>
              <ToolBody tool={sheet} chapter={chapter} chapters={chapters} />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

/**
 * Where the rail and the panel stand: from the top of the page's frame
 * (under the header) down to the footer once it shows, beside the frame,
 * which gives up that room on its right through the layout's
 * `--side-panel-room` variable (none when the panel goes).
 */
/**
 * The tabs' bar counts the tabs that fit when the window is resized only:
 * tell it each time its own width changes, as the panel opens or closes.
 */
const useTabsBarRoom = () => {
  useEffect(() => {
    let frame = 0;
    let tries = 0;
    let observer: ResizeObserver | undefined;
    const watch = () => {
      const navbar = document.getElementById('navbar-mainframe');
      if (!navbar) {
        // the bar arrives with the course: look again for a few seconds
        if (tries++ < 300) frame = requestAnimationFrame(watch);
        return;
      }
      let width = navbar.offsetWidth;
      observer = new ResizeObserver(() => {
        if (navbar.offsetWidth === width) return;
        width = navbar.offsetWidth;
        window.dispatchEvent(new Event('resize'));
      });
      observer.observe(navbar);
    };
    watch();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, []);
};

/** Whether the window has the wide grid, where the panel is wider. */
const useWideGrid = () => {
  const [wide, setWide] = useState(() => window.innerWidth >= WIDE_SCREEN);
  useEffect(() => {
    const query = window.matchMedia(`(min-width: ${WIDE_SCREEN}px)`);
    const onChange = () => setWide(query.matches);
    onChange();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return wide;
};

const useLayout = (open: boolean, wide: boolean) => {
  const [state, setState] = useState({ top: TOP_FALLBACK, bottom: 0 });

  useLayoutEffect(() => {
    const root = document.documentElement;
    const room = reservedWidth(open, wide ? WIDE_SCREEN : WIDE_SCREEN - 1);
    root.style.setProperty(ROOM_VARIABLE, `${room}px`);
  }, [open, wide]);
  useTabsBarRoom();

  // the frame gets its whole width back when the panel goes (a layout
  // effect, as the one above: a panel that takes this one's place in the
  // same commit sets its room after, not before)
  useLayoutEffect(
    () => () => {
      document.documentElement.style.removeProperty(ROOM_VARIABLE);
      window.dispatchEvent(new Event('resize'));
    },
    [],
  );

  const measure = useCallback(() => {
    const navbar = document.getElementById('navbar-mainframe');
    const top = navbar
      ? Math.round(navbar.getBoundingClientRect().top)
      : TOP_FALLBACK;
    const footer = document.querySelector('footer');
    const bottom = footer
      ? Math.max(
          0,
          Math.round(window.innerHeight - footer.getBoundingClientRect().top),
        )
      : 0;
    setState((s) =>
      s.top === top && s.bottom === bottom ? s : { top, bottom },
    );
  }, []);

  useLayoutEffect(() => {
    measure();
    let raf = 0;
    const onChange = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', onChange);
    window.addEventListener('scroll', onChange, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onChange);
      window.removeEventListener('scroll', onChange);
    };
  }, [measure]);

  return state;
};
