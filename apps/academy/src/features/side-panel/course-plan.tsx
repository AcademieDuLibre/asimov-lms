import type { JoinedCourseChapter } from '@blms/types';
import { cn } from '@blms/ui';
import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef } from 'react';
import { TbCheck } from 'react-icons/tb';
import { useTranslate } from '../use-translate.ts';

interface Props {
  courseId: string;
  chapters: JoinedCourseChapter[];
  currentChapterId: string;
  /** The chapters the reader has completed (none when logged out). */
  completed: ReadonlySet<string>;
}

/** The course's parts, in order, each with its chapters. */
const byPart = (chapters: JoinedCourseChapter[]) => {
  const parts = new Map<
    number,
    { title: string; chapters: JoinedCourseChapter[] }
  >();
  for (const chapter of chapters) {
    const part = parts.get(chapter.partIndex) ?? {
      title: chapter.partTitle,
      chapters: [],
    };
    part.chapters.push(chapter);
    parts.set(chapter.partIndex, part);
  }
  return [...parts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([index, part]) => ({
      index,
      title: part.title,
      chapters: part.chapters.sort((a, b) => a.chapterIndex - b.chapterIndex),
    }));
};

/**
 * The course plan of the side panel: every part with its chapters, each
 * chapter a link with a progress bar on its left (filled once completed,
 * pale before, ringed for the chapter being read). A completed chapter
 * also has a check after its title and says so to a screen reader: the
 * bar's shade alone tells too little. The chapter being read is scrolled
 * into view as the plan opens.
 */
export const CoursePlan = ({
  courseId,
  chapters,
  currentChapterId,
  completed,
}: Props) => {
  const { t } = useTranslate();
  const parts = useMemo(() => byPart(chapters), [chapters]);
  const currentRef = useRef<HTMLAnchorElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new chapter is read
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' });
  }, [currentChapterId]);

  return (
    <nav className="flex flex-col gap-4 pl-1">
      {parts.map((part) => (
        <section key={part.index} className="flex flex-col gap-1">
          <h3 className="text-base leading-tight font-medium text-brown-800">
            {part.title}
          </h3>
          <ul className="flex flex-col gap-2">
            {part.chapters.map((chapter) => {
              const current = chapter.chapterId === currentChapterId;
              const done = completed.has(chapter.chapterId);
              return (
                <li key={chapter.chapterId}>
                  <Link
                    ref={current ? currentRef : undefined}
                    to="/courses/$courseId/$chapterId"
                    params={{ courseId, chapterId: chapter.chapterId }}
                    aria-current={current ? 'page' : undefined}
                    className="flex min-h-10 items-center gap-2 rounded-lg pr-2 text-base leading-6 tracking-[-0.14px] text-brown-700 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-orange-500"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'min-h-10 w-1.5 shrink-0 self-stretch rounded-full',
                        done || current ? 'bg-orange-500' : 'bg-orange-100',
                        current &&
                          'shadow-[0_0_0_2px_var(--color-header),0_0_0_3px_var(--color-orange-500)]',
                      )}
                    />
                    <span className="min-w-0 flex-1 py-2.5 [overflow-wrap:anywhere]">
                      {chapter.title}
                      {done && (
                        <span className="sr-only">
                          {' '}
                          ({t('features.sidePanel.completed')})
                        </span>
                      )}
                    </span>
                    {done && (
                      <TbCheck
                        aria-hidden
                        className="size-4 shrink-0 text-orange-500"
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
};
