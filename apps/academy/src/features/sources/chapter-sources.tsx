import { Loader } from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useContext, useMemo } from 'react';
import { CourseContext } from '#src/providers/courseContext.tsx';
import type { ChapterToolProps } from '../types.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import { CitationText } from './citation-text.tsx';
import { numberReferences, shortUrl } from './references.ts';
import { bibliography, chapterCitations, sourcesText } from './sources.ts';
import { courseSourcesQuery } from './sources-query.ts';

/**
 * The chapter's references, a tool of the side panel: the works and links
 * this chapter stands on, numbered as on the sources page, each number a
 * link to its place there.
 */
const ChapterSources = ({ chapter }: ChapterToolProps) => {
  const { course } = useContext(CourseContext);
  const language = useInterfaceLanguage();
  const { t } = useTranslate(language);
  const text = useMemo(() => sourcesText(t), [t]);
  const { data, isError, isPending, fetchStatus } = useQuery(
    courseSourcesQuery(course?.id),
  );
  const loading = !course || (isPending && fetchStatus !== 'idle');

  const citations = useMemo(
    () =>
      course && !loading
        ? chapterCitations(
            numberReferences(
              bibliography(course, isError ? null : data),
              text.otherChapter,
            ),
            course,
            chapter.chapterId,
          )
        : [],
    [course, loading, data, isError, text.otherChapter, chapter.chapterId],
  );

  if (loading) return <Loader size="s" />;
  if (citations.length === 0) {
    return (
      <p className="text-base text-neutral-600">
        {t('features.sources.toolEmpty')}
      </p>
    );
  }
  const sourcesHref = `/${language}/courses/${chapter.courseId}/sources`;
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-3">
        {citations.map(({ n, citation }) => (
          <li
            key={n}
            className="grid grid-cols-[2.2em_minmax(0,1fr)] gap-x-1 text-base leading-[1.45]"
          >
            <Link
              to={sourcesHref}
              hash={`ref-${n}`}
              aria-label={t('features.sources.reference', { n })}
              className="self-start text-right tabular-nums text-orange-500 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-orange-500"
            >
              [{n}]
            </Link>
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <CitationText citation={citation} />
              {citation.url && (
                <a
                  href={citation.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-fit max-w-full text-[15px] text-neutral-600 hover:text-orange-500 hover:underline"
                >
                  {shortUrl(citation.url)}
                  <span aria-hidden> ↗</span>
                </a>
              )}
            </span>
          </li>
        ))}
      </ol>
      <Link
        to={sourcesHref}
        className="w-fit text-base font-medium text-orange-500 hover:text-orange-600 hover:underline"
      >
        {text.seeAll}
      </Link>
    </div>
  );
};

export default ChapterSources;
